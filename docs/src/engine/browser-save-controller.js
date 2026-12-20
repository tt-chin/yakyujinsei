import {createSaveEnvelope} from './browser-save-codec.js';
import {BrowserSaveStore} from './browser-save-store.js';
import {createProgressRecord,readProgressRecord} from './browser-save-progress.js';
export class BrowserSaveController {
 #store;#notify;#restore;#lock;#generation=0;#queue=Promise.resolve();#restoring=false;#captured=new WeakMap();
 // UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md): the steps after the last year start are kept in the store's "progress"
 // entry; on restore, replay(steps) plays them through the product and resolves with the recorder's sequence.
 #gameVersion;#replay;#replaying=false;#replayCrossed=false;#progress={base:null,year:null,writer:null,claimed:false,stopped:false,failed:false,held:false,pending:null,scheduled:false,chain:Promise.resolve()};
 constructor({store=new BrowserSaveStore(),notify=()=>{},restore,lock=()=>{},gameVersion=null,replay=async()=>{throw Error('REPLAY_UNAVAILABLE');}}){this.#store=store;this.#notify=notify;this.#restore=restore;this.#lock=lock;this.#gameVersion=gameVersion;this.#replay=replay;this.state={phase:'loading',slot:null,revision:0,writable:false,careerId:null,message:'セーブデータを確認しています…'};}
 #saveFailureMessage(){if(!this.state.slot)return 'セーブできませんでした。この生涯の保存済みデータはありません。';if(this.state.slot.careerId!==this.state.careerId)return 'セーブできませんでした。今回の新しい生涯は保存されていません。以前の生涯のセーブデータは変更していません。';return 'セーブできませんでした。前回のセーブデータは変更していません。';}
 #show(message){this.state.message=message;this.#notify({...this.state});}
 async initialize(){try{const slot=await this.#store.read();this.state={...this.state,phase:'ready',slot:slot.save,revision:slot.revision,writable:false};this.#show(slot.save?'続きから再開できます。':'セーブデータはありません。');}catch(error){this.state.phase='unavailable';this.state.writable=false;this.#show(error.code==='SAVE_INCOMPATIBLE'?'このバージョンでは読み込めないセーブデータです。保存バージョン：'+(error.savedVersion||'不明')+'。元のデータは保持されています。セーブせずに始める場合、今回の進行状況は保存されません。':'セーブデータを確認できません。セーブせずに始める場合、今回の進行状況は保存されません。');}return this.state;}
 newCareer({allowUnsaved=false}={}){
  if(!['ready','unavailable'].includes(this.state.phase))return false;
  if(this.state.phase==='unavailable'&&!allowUnsaved)return false;
  if(this.state.phase==='ready'&&this.state.slot)return false;
  return this.#beginCareer();
 }
 #beginCareer(){++this.#generation;this.#store.cancelPendingWrites();this.#resetProgress();this.state.careerId=globalThis.crypto.randomUUID();this.state.writable=this.state.phase==='ready';this.#show(this.state.writable?'選択するたびにセーブします。':'今回の進行状況は保存されません。');return true;}
 #resetProgress(){this.#progress={base:null,year:null,writer:globalThis.crypto.randomUUID(),claimed:false,stopped:false,failed:false,held:false,pending:null,scheduled:false,chain:Promise.resolve()};}
 // The year start a capture (or the restore's own year start) belongs to: later progress counts steps from here.
 #progressAt(year,sequence){this.#progress.base=sequence&&!sequence.invalid?sequence.steps.length:null;this.#progress.year=year;this.#progress.pending=null;}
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
  if(this.#restoring){this.#captured.set(state,state.year);this.#progressAt(state.year,readChoiceSequence?.()??null);return;}
  // The saved steps never include the step that starts a year, so a replay reaching a year start has gone astray: nothing
  // is saved and the restore falls back (reviewer finding 6).
  if(this.#replaying){this.#replayCrossed=true;return;}
  if(!this.state.writable||this.#captured.get(state)===state.year)return;
  const generation=this.#generation,careerId=this.state.careerId;
  this.#captured.set(state,state.year);
  // The new year's steps wait in memory until its year start is stored, so the stored entry of the year that was saved
  // is not replaced before then (reviewer follow-up B).
  const sequence=readChoiceSequence?.();this.#progressAt(state.year,sequence??null);this.#progress.held=true;
  let snapshot;try{snapshot=createSaveEnvelope(state,{careerId,revision:this.state.revision,checkpointReady:true,yearHistory:readYearHistory?.(),choiceSequence:sequence});}catch(error){console.warn('SAVE_CAPTURE_REJECTED',error.code||error.message);this.#stopYearProgress();this.#show(this.#saveFailureMessage());return;}
  const current=()=>generation===this.#generation&&this.state.writable&&careerId===this.state.careerId;
  this.#queue=this.#queue.then(async()=>{if(!current())return;try{const row=await this.#store.save(snapshot,this.state.revision,{isCurrent:current});if(!current())return;this.state.revision=row.revision;this.state.slot=row.save;this.#releaseProgress();this.#show(snapshot.checkpoint.year+'年の開始時点をセーブしました');}catch(error){if(!current())return;if(error.code==='SAVE_CONFLICT'){this.state.writable=false;++this.#generation;this.#store.cancelPendingWrites();this.#show('別のタブで進行状況が更新されました。このタブでは以後セーブされません。');}else{const quota=error.name==='QuotaExceededError'||error.code==='QuotaExceededError';this.#stopYearProgress();if(!quota){this.state.writable=false;++this.#generation;this.#store.cancelPendingWrites();}this.#show(this.#saveFailureMessage()+(quota?'':'このタブでは以後セーブされません。'));}}});
 }
 async restore(){
  if(this.#restoring||!['ready','restore-error'].includes(this.state.phase))return;
  ++this.#generation;this.#store.cancelPendingWrites();this.state.writable=false;this.#restoring=true;this.state.phase='restoring';this.#lock(true);this.#show('再開しています…');
  try{
   const row=await this.#store.read();if(!row.save)throw Error('SAVE_MISSING');
   let stored;try{stored=await this.#store.readProgress();}catch(error){console.warn('PROGRESS_READ_FAILED',error?.code||error?.message);}
   await this.#yearStart(row);
   const {steps,reason}=this.#progress.base===null?{steps:null,reason:stored===undefined?null:'PROGRESS_UNBOUND'}:readProgressRecord(stored,{gameVersion:this.#gameVersion,careerId:row.save.careerId,year:this.#progress.year,base:this.#progress.base});
   if(reason)console.warn('PROGRESS_DROPPED',reason);
   // §3-3: replay runs with progress writes off and the app still locked; a year start reached by the replay is not saved
   // and fails the replay (§3-3 item 7).
   let mode='START';
   if(steps?.length){
    this.#replaying=true;this.#replayCrossed=false;this.#show('途中から再開しています…');let sequence;
    try{sequence=await this.#replay(steps);if(this.#replayCrossed)throw Object.assign(Error('REPLAY_YEAR_CROSSED'),{code:'REPLAY_YEAR_CROSSED'});mode='MIDDLE';}catch(error){console.warn('MID_YEAR_RESUME_FAILED',error?.code||error?.message);mode='FALLBACK';}
    finally{this.#replaying=false;}
    if(mode==='MIDDLE')await this.#writeProgress(sequence);
    else{await this.settled();this.state.writable=false;this.#restoring=true;const again=await this.#store.read();if(!again.save)throw Error('SAVE_MISSING');await this.#yearStart(again);}
   }
   if(mode!=='MIDDLE'&&stored!==undefined)await this.#dropProgress();
   const year=mode==='MIDDLE'?this.#progress.year:this.state.slot.checkpoint.year;
   this.state.phase='ready';this.#lock(false);
   this.#show(mode==='MIDDLE'?year+'年の途中から再開しました。':mode==='FALLBACK'?'途中から再開できなかったため、'+year+'年の最初から再開しました。':year+'年の最初から再開しました。');
  }
  catch(error){this.state.phase='restore-error';this.state.writable=false;this.#lock(true);this.#show('再開処理に失敗しました。セーブデータは上書きしていません。タイトルに戻るか、もう一度読み込んでください。');}
  finally{this.#restoring=false;this.#replaying=false;}
 }
 // Restores row's year start (the restore callback captures it while #restoring, which sets the progress base).
 async #yearStart(row){this.#restoring=true;this.#resetProgress();await this.#restore(row.save,{authorization:row.authorization});this.state.slot=row.save;this.state.revision=row.revision;this.state.careerId=row.save.careerId;this.#restoring=false;this.state.writable=true;}
 // Called after each recorded step with the recorder's sequence; steps of one task are written once (§3-2).
 recordProgress(sequence){
  const p=this.#progress;if(p.stopped||this.#replaying||this.#restoring||!this.state.writable||p.base===null)return;
  p.pending=sequence;if(p.scheduled||p.held)return;p.scheduled=true;
  queueMicrotask(()=>{if(this.#progress!==p)return;p.scheduled=false;if(p.held)return;const pending=p.pending;p.pending=null;if(pending)this.#writeProgress(pending);});
 }
 // The year start is stored: write the steps taken meanwhile.
 #releaseProgress(){const p=this.#progress;if(!p.held)return;p.held=false;const pending=p.pending;p.pending=null;if(pending)this.#writeProgress(pending);}
 // The year start was not stored: that year's steps are not saved, and 続きから goes back to the last stored year start.
 #stopYearProgress(){const p=this.#progress;p.base=null;p.held=false;p.pending=null;}
 // The career has ended (retired): resuming goes back to the last year start, as before I-2 (§3-5, Q6).
 endProgress(){this.#progress.stopped=true;this.#progress.pending=null;if(this.state.writable)this.#dropProgress();}
 // The first write after a start or restore claims the entry; later ones stop if another tab has claimed it since.
 #writeProgress(sequence){
  const p=this.#progress;if(p.stopped||!this.state.writable||p.base===null)return Promise.resolve();
  if(!sequence||sequence.invalid||sequence.steps.length<p.base){p.base=null;return this.#dropProgress();}
  const record=createProgressRecord({gameVersion:this.#gameVersion,careerId:this.state.careerId,year:p.year,base:p.base,writer:p.writer,steps:sequence.steps.slice(p.base)});
  if(!record){p.base=null;return this.#dropProgress();}
  // Writes run one after another, so whether a write claims the entry is decided when it runs: a claim that was not
  // stored is made again by the next write (reviewer follow-up A). A write overtaken by a new career, a restore, a
  // deletion, retirement or a dropped entry does not run.
  const generation=this.#generation,stale=()=>generation!==this.#generation||this.#progress!==p;
  return p.chain=p.chain.then(()=>{
   if(stale()||p.stopped||p.base===null)return;
   const first=!p.claimed;
   return this.#store.writeProgress(record,{claim:first}).then(()=>{p.claimed=true;p.failed=false;},error=>{
    if(stale())return;
    if(error.code==='PROGRESS_CONFLICT'){p.stopped=true;this.state.writable=false;++this.#generation;this.#store.cancelPendingWrites();this.#show('別のタブで進行状況が更新されました。このタブでは以後セーブされません。');}
    // Until a write succeeds, leaving may lose steps (resumesMidYear).
    else{p.failed=true;console.warn('PROGRESS_WRITE_FAILED',error?.code||error?.message);}
   });
  });
 }
 async #dropProgress(){try{await this.#store.removeProgress();}catch(error){console.warn('PROGRESS_REMOVE_FAILED',error?.code||error?.message);}}
 async remove({confirmed=false}={}){
  if(!confirmed||this.state.phase!=='ready'||!this.state.slot)return false;
  const generation=++this.#generation;this.#store.cancelPendingWrites();this.state.writable=false;this.state.phase='deleting';this.#show('セーブデータを削除しています…');
  const current=()=>generation===this.#generation&&this.state.phase==='deleting';let row;
  try{row=await this.#store.remove(this.state.revision,{isCurrent:current});}
  catch(error){if(!current())return false;this.state.phase='delete-error';this.#show(error.code==='SAVE_CONFLICT'?'別のタブでセーブデータが更新されました。削除せずに停止しました。もう一度読み込んでください。':'削除できませんでした。新しい人生は始めていません。もう一度読み込んでください。');return false;}
  if(!current())return false;
  await this.#dropProgress();
  this.state.slot=null;this.state.phase='ready';this.state.revision=row.revision;this.state.careerId=null;this.#show('セーブデータを削除しました。');return true;
 }
 // True while the steps after the year start are being saved, so leaving now loses nothing (I-2 §3-6).
 resumesMidYear(){const p=this.#progress;return this.state.phase==='ready'&&this.state.writable&&!p.stopped&&!p.failed&&!p.held&&p.base!==null;}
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
