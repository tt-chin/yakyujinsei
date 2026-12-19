import {createSaveEnvelope} from './browser-save-codec.js';
import {BrowserSaveStore} from './browser-save-store.js';
export class BrowserSaveController {
 #store;#notify;#restore;#lock;#generation=0;#queue=Promise.resolve();#restoring=false;#captured=new WeakMap();
 constructor({store=new BrowserSaveStore(),notify=()=>{},restore,lock=()=>{}}){this.#store=store;this.#notify=notify;this.#restore=restore;this.#lock=lock;this.state={phase:'loading',slot:null,revision:0,writable:false,careerId:null,message:'セーブデータを確認しています…'};}
 #saveFailureMessage(){if(!this.state.slot)return 'セーブできませんでした。この生涯の保存済みデータはありません。';if(this.state.slot.careerId!==this.state.careerId)return 'セーブできませんでした。今回の新しい生涯は保存されていません。以前の生涯のセーブデータは変更していません。';return 'セーブできませんでした。前回のセーブデータは変更していません。';}
 #show(message){this.state.message=message;this.#notify({...this.state});}
 async initialize(){try{const slot=await this.#store.read();this.state={...this.state,phase:'ready',slot:slot.save,revision:slot.revision,writable:false};this.#show(slot.save?'続きから再開できます。':'セーブデータはありません。');}catch(error){this.state.phase='unavailable';this.state.writable=false;this.#show(error.code==='SAVE_INCOMPATIBLE'?'このバージョンでは読み込めないセーブデータです。保存バージョン：'+(error.savedVersion||'不明')+'。元のデータは保持されています。セーブせずに始める場合、今回の進行状況は保存されません。':'セーブデータを確認できません。セーブせずに始める場合、今回の進行状況は保存されません。');}return this.state;}
 newCareer({allowUnsaved=false}={}){
  if(!['ready','unavailable'].includes(this.state.phase))return false;
  if(this.state.phase==='unavailable'&&!allowUnsaved)return false;
  if(this.state.phase==='ready'&&this.state.slot)return false;
  return this.#beginCareer();
 }
 #beginCareer(){++this.#generation;this.#store.cancelPendingWrites();this.state.careerId=globalThis.crypto.randomUUID();this.state.writable=this.state.phase==='ready';this.#show(this.state.writable?'年度開始時にセーブします。':'今回の進行状況は保存されません。');return true;}
 async replaceCareer({confirmed=false,expectedRevision,start}={}){
  if(!confirmed||typeof start!=='function'||this.state.phase!=='ready'||!this.state.slot||this.state.revision!==expectedRevision)return false;
  const previous={...this.state},generation=++this.#generation;
  this.state.phase='replacing';this.#show('セーブデータを確認しています…');
  try{
   const row=await this.#store.read();
   if(generation!==this.#generation)return false;
   if(row.revision!==expectedRevision||row.save?.careerId!==previous.slot.careerId)throw Object.assign(Error('SAVE_CONFLICT'),{code:'SAVE_CONFLICT'});
   this.state.phase='ready';this.#beginCareer();
   // The old slot remains until the first valid annual capture commits by revision CAS.
   // A synchronous start failure cancels queued captures before they can write.
   start();return true;
  }catch(error){
   ++this.#generation;this.#store.cancelPendingWrites();this.state={...previous,phase:'replace-error',writable:false};
   this.#show(error.code==='SAVE_CONFLICT'?'別のタブでセーブデータが更新されました。上書きせずに停止しました。もう一度読み込んでください。':'新しい人生を始められませんでした。セーブデータは削除していません。もう一度読み込んでください。');return false;
  }
 }
 // QA-REPLAY-01 phase 2d (tasks/QA_REPLAY_PLAN.md §11): the choice sequence is read with the year history, at the year
 // start, before the first step can record. With both readers the save is v4; with the year-history reader alone it is v3,
 // with neither v2 (codec). game.js always passes both.
 capture(state,readYearHistory,readChoiceSequence){
  if(this.#restoring){this.#captured.set(state,state.year);return;}
  if(!this.state.writable||this.#captured.get(state)===state.year)return;
  const generation=this.#generation,careerId=this.state.careerId;
  this.#captured.set(state,state.year);
  let snapshot;try{snapshot=createSaveEnvelope(state,{careerId,revision:this.state.revision,checkpointReady:true,yearHistory:readYearHistory?.(),choiceSequence:readChoiceSequence?.()});}catch(error){console.warn('SAVE_CAPTURE_REJECTED',error.code||error.message);this.#show(this.#saveFailureMessage());return;}
  const current=()=>generation===this.#generation&&this.state.writable&&careerId===this.state.careerId;
  this.#queue=this.#queue.then(async()=>{if(!current())return;try{const row=await this.#store.save(snapshot,this.state.revision,{isCurrent:current});if(!current())return;this.state.revision=row.revision;this.state.slot=row.save;this.#show(snapshot.checkpoint.year+'年の開始時点をセーブしました');}catch(error){if(!current())return;if(error.code==='SAVE_CONFLICT'){this.state.writable=false;++this.#generation;this.#store.cancelPendingWrites();this.#show('別のタブで進行状況が更新されました。このタブでは以後セーブされません。');}else{const quota=error.name==='QuotaExceededError'||error.code==='QuotaExceededError';if(!quota){this.state.writable=false;++this.#generation;this.#store.cancelPendingWrites();}this.#show(this.#saveFailureMessage()+(quota?'':'このタブでは以後セーブされません。'));}}});
 }
 async restore(){
  if(this.#restoring||!['ready','restore-error'].includes(this.state.phase))return;
  ++this.#generation;this.#store.cancelPendingWrites();this.state.writable=false;this.#restoring=true;this.state.phase='restoring';this.#lock(true);this.#show('再開しています…');
  try{const row=await this.#store.read();if(!row.save)throw Error('SAVE_MISSING');await this.#restore(row.save,{authorization:row.authorization});this.state.slot=row.save;this.state.revision=row.revision;this.state.careerId=row.save.careerId;this.state.writable=true;this.state.phase='ready';this.#lock(false);this.#show(row.save.checkpoint.year+'年の最初から再開しました。');}
  catch(error){this.state.phase='restore-error';this.state.writable=false;this.#lock(true);this.#show('再開処理に失敗しました。セーブデータは上書きしていません。タイトルに戻るか、もう一度読み込んでください。');}
  finally{this.#restoring=false;}
 }
 async remove({confirmed=false}={}){
  if(!confirmed||this.state.phase!=='ready'||!this.state.slot)return false;
  const generation=++this.#generation;this.#store.cancelPendingWrites();this.state.writable=false;this.state.phase='deleting';this.#show('セーブデータを削除しています…');
  const current=()=>generation===this.#generation&&this.state.phase==='deleting';let row;
  try{row=await this.#store.remove(this.state.revision,{isCurrent:current});}
  catch(error){if(!current())return false;this.state.phase='delete-error';this.#show(error.code==='SAVE_CONFLICT'?'別のタブでセーブデータが更新されました。削除せずに停止しました。もう一度読み込んでください。':'削除できませんでした。新しい人生は始めていません。もう一度読み込んでください。');return false;}
  if(!current())return false;
  this.state.slot=null;this.state.phase='ready';this.state.revision=row.revision;this.state.careerId=null;this.#show('セーブデータを削除しました。');return true;
 }
 hasReadySlot(){return this.state.phase==='ready'&&!!this.state.slot;}
 isUnavailable(){return this.state.phase==='unavailable';}
 // Confirmation flows: the caller supplies the dialog; the controller owns the checks made before and after it.
 async replaceAfterConfirm(confirm,start){
  const expectedRevision=this.state.revision;
  if(!await confirm())return false;
  return this.replaceCareer({confirmed:true,expectedRevision,start});
 }
 async removeAfterConfirm(confirm){
  if(!this.hasReadySlot())return false;
  const state=this.state,revision=state.revision;
  if(!await confirm())return false;
  if(this.state!==state||state.phase!=='ready'||state.revision!==revision)return false;
  return this.remove({confirmed:true});
 }
 startUnsavedAfterConfirm(confirm){
  const state=this.state;
  return confirm().then(ok=>!!ok&&this.state===state&&state.phase==='unavailable'&&this.newCareer({allowUnsaved:true}));
 }
 retry(){return ['delete-error','replace-error'].includes(this.state.phase)?this.initialize():this.restore();}
 async settled(){await this.#queue;}
}
