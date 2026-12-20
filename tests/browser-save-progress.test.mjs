// UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md): the "progress" entry (steps after the last year start) and the
// controller's writing, binding, replay, fallback, conflict and retirement handling. Store and replay are fakes.
import assert from 'node:assert/strict';
import {BrowserSaveController} from '../docs/src/engine/browser-save-controller.js';
import {createProgressRecord,readProgressRecord,PROGRESS_STEP_LIMIT} from '../docs/src/engine/browser-save-progress.js';
import {createInitialState} from '../docs/src/engine/initial-state.js';
import {createSaveEnvelope} from '../docs/src/engine/browser-save-codec.js';
import {JP_DATA} from '../docs/src/data/jp-data.js';

const initial=()=>createInitialState('途中再開','P',{getState:()=>({rngState:1}),getSeed:()=>'progress-fixture',R:()=>.5,ri:a=>a,pickRecord:a=>a[0],DATA:JP_DATA,POS_AB:{P:['sta','vel','ctl','brk']},teamRec:()=>null,teamDisplay:()=>'',traitPresentation:new WeakMap()});
// The next year's state as the year hand-off leaves it (the codec checks the event-year boundary).
const nextYear=s=>{const n=initial();n.year=s.year+1;n.age=s.age+1;n.stageYr=s.stageYr+1;n.eventDrawYear=n.year;return n;};
const seq=steps=>({format:'yakyujinsei-choice-sequence',schemaVersion:2,gameVersion:'9.9.9',start:{seed:'progress-fixture',pos:'P',name:'途中再開'},from:{kind:'START'},steps:[...steps]});
const bind={gameVersion:'9.9.9',careerId:'career',year:2026,base:3};
const record=(over={})=>({...createProgressRecord({...bind,writer:'w',steps:['c0','r:sta','a']}),...over});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));

// A store with the real store's progress semantics: a write without claim fails when another writer holds the entry.
function store(){return {row:{revision:0,save:null},progress:undefined,writes:0,progressWrites:[],removed:0,failProgress:null,failSave:null,saveGate:null,progressGate:null,failProgressOnce:null,
 async read(){return structuredClone(this.row);},
 async save(e,revision){if(this.saveGate)await this.saveGate;if(this.failSave)throw Object.assign(Error(this.failSave),{name:this.failSave,code:this.failSave});this.writes++;return this.row={revision:revision+1,save:{...e,revision:revision+1}};},
 cancelPendingWrites(){},
 async remove(revision){return this.row={revision:revision+1,save:null};},
 async readProgress(){return structuredClone(this.progress);},
 async writeProgress(r,{claim=false}={}){if(this.progressGate)await this.progressGate;if(this.failProgressOnce){const f=this.failProgressOnce;this.failProgressOnce=null;throw Object.assign(Error(f),{code:f});}if(this.failProgress)throw Object.assign(Error(this.failProgress),{code:this.failProgress});if(!claim&&this.progress!==undefined&&this.progress.writer!==r.writer)throw Object.assign(Error('PROGRESS_CONFLICT'),{code:'PROGRESS_CONFLICT'});this.progress=structuredClone(r);this.progressWrites.push({steps:r.steps,claim});},
 async removeProgress(){this.removed++;this.progress=undefined;}};}

// A saved career at a year start whose save holds `base` recorded steps; restoring it captures that year start the way
// career-entry.resume -> startYear does.
function saved({base=['c0','c1'],year=2026}={}){const s=initial();s.year=year;const st=store();st.row={revision:1,save:createSaveEnvelope(s,{careerId:'career',revision:1,checkpointReady:true,yearHistory:[],choiceSequence:seq(base)})};return {st,state:s,base};}
function controller(st,{state,base,replay,gameVersion='9.9.9'}){const locks=[],messages=[];let restores=0;
 const c=new BrowserSaveController({store:st,gameVersion,lock:l=>locks.push(l),notify:x=>messages.push(x.message),replay,restore:()=>{restores++;c.capture(state,()=>[],()=>seq(base));}});
 return {c,locks,messages,restores:()=>restores};}

let passed=0;const test=async(name,f)=>{await f();passed++;console.log('PASS '+name);};
const warnings=[];const warn=console.warn;console.warn=(...a)=>warnings.push(a.join(' '));
try{
await test('record round trip and every binding mismatch',async()=>{
 assert.deepEqual(readProgressRecord(record(),bind),{steps:['c0','r:sta','a'],reason:null});
 assert.deepEqual(readProgressRecord({...record(),steps:''},bind),{steps:[],reason:null});
 assert.deepEqual(readProgressRecord(undefined,bind),{steps:null,reason:null});
 const reasons={PROGRESS_SHAPE:[{...record(),extra:1},(({writer,...r})=>r)(record()),{...record(),format:'x'},{...record(),base:-1},{...record(),steps:['c0']},[]],
  PROGRESS_VERSION:[{...record(),gameVersion:'9.9.8'}],PROGRESS_CAREER:[{...record(),careerId:'other'}],PROGRESS_YEAR:[{...record(),year:2027}],
  PROGRESS_BASE:[{...record(),base:2}],PROGRESS_STEP:[{...record(),steps:'c0 zz'},{...record(),steps:'c0  a'}],
  PROGRESS_SIZE:[{...record(),steps:Array(PROGRESS_STEP_LIMIT+1).fill('a').join(' ')}]};
 for(const [reason,list] of Object.entries(reasons))for(const r of list)assert.deepEqual(readProgressRecord(r,bind),{steps:null,reason},reason+' '+JSON.stringify(r).slice(0,60));
 assert.equal(createProgressRecord({...bind,writer:'w',steps:Array(PROGRESS_STEP_LIMIT+1).fill('a')}),null);
 assert.notEqual(createProgressRecord({...bind,writer:'w',steps:Array(PROGRESS_STEP_LIMIT).fill('a')}),null);
});
await test('steps after the year start are written once per task and restart at the next year start',async()=>{
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();const s=initial();
 c.recordProgress(seq(['c0']));await tick();assert.equal(st.progressWrites.length,0,'no year start yet');
 c.capture(s,()=>[],()=>seq(['c0','c1']));c.recordProgress(seq(['c0','c1','c2']));c.recordProgress(seq(['c0','c1','c2','r:sta']));await tick();
 assert.deepEqual(st.progressWrites,[{steps:'c2 r:sta',claim:true}]);assert.equal(st.progress.year,s.year);assert.equal(st.progress.base,2);assert.equal(st.progress.careerId,c.state.careerId);
 c.recordProgress(seq(['c0','c1','c2','r:sta','a']));await tick();assert.deepEqual(st.progressWrites.at(-1),{steps:'c2 r:sta a',claim:false});
 const next=nextYear(s);c.capture(next,()=>[],()=>seq(['c0','c1','c2','r:sta','a','c3']));c.recordProgress(seq(['c0','c1','c2','r:sta','a','c3','c0']));await tick();
 assert.equal(st.progress.year,next.year);assert.equal(st.progress.base,6);assert.equal(st.progress.steps,'c0');await c.settled();assert.equal(st.writes,2);
});
await test('a step recorded before the year start it triggers is not written for the old year',async()=>{
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();const s=initial();c.capture(s,()=>[],()=>seq([]));
 c.recordProgress(seq(['c0']));const next=nextYear(s);c.capture(next,()=>[],()=>seq(['c0']));await tick();assert.equal(st.progressWrites.length,0);
});
await test('unsaved play, an invalid sequence and too many steps write nothing usable',async()=>{
 const unsaved=store(),u=new BrowserSaveController({store:unsaved,gameVersion:'9.9.9'});unsaved.read=async()=>{throw Error('READ');};await u.initialize();u.newCareer({allowUnsaved:true});u.capture(initial(),()=>[],()=>seq([]));u.recordProgress(seq(['c0']));await tick();assert.equal(unsaved.progressWrites.length,0);
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();c.capture(initial(),()=>[],()=>seq([]));
 c.recordProgress(seq(['c0']));await tick();assert.equal(st.progress.steps,'c0');
 c.recordProgress({...seq(['c0','c1']),invalid:true});await tick();assert.equal(st.progress,undefined);
 c.recordProgress(seq(['c0','c1','c2']));await tick();assert.equal(st.progress,undefined,'stays off for the rest of the year');
 const big=store(),b=new BrowserSaveController({store:big,gameVersion:'9.9.9'});await b.initialize();b.newCareer();b.capture(initial(),()=>[],()=>seq([]));
 b.recordProgress(seq(['c0']));await tick();b.recordProgress(seq(Array(PROGRESS_STEP_LIMIT+1).fill('a')));await tick();assert.equal(big.progress,undefined);
});
await test('restore replays the bound steps while locked, then claims the entry and reports the mid-year point',async()=>{
 const {st,state,base}=saved();st.progress=createProgressRecord({...bind,base:2,writer:'old-tab',steps:['c2','r:sta']});const calls=[];
 const {c,locks,messages}=controller(st,{state,base,replay:async steps=>{calls.push({steps,locked:locks.at(-1),writable:c.state.writable});c.recordProgress(seq([...base,...steps]));return seq([...base,...steps]);}});
 await c.initialize();await c.restore();
 assert.deepEqual(calls,[{steps:['c2','r:sta'],locked:true,writable:true}]);assert.deepEqual(locks,[true,false]);
 assert.ok(messages.includes('途中から再開しています…'));assert.equal(messages.at(-1),'2026年の途中から再開しました。');
 assert.deepEqual(st.progressWrites,[{steps:'c2 r:sta',claim:true}],'steps replayed are not written one by one');assert.notEqual(st.progress.writer,'old-tab');
 c.recordProgress(seq([...base,'c2','r:sta','a']));await tick();assert.deepEqual(st.progressWrites.at(-1),{steps:'c2 r:sta a',claim:false});
});
await test('an unbound or empty entry is removed and the year start is used without replay',async()=>{
 for(const over of [{gameVersion:'9.9.8'},{careerId:'other'},{year:2025},{base:1},{steps:''}]){
  const {st,state,base}=saved();st.progress={...createProgressRecord({...bind,base:2,writer:'w',steps:['c2']}),...over};let replays=0;
  const {c,messages}=controller(st,{state,base,replay:async()=>{replays++;}});await c.initialize();await c.restore();
  assert.equal(replays,0,JSON.stringify(over));assert.equal(st.progress,undefined);assert.equal(messages.at(-1),'2026年の最初から再開しました。');
 }
 const {st,state,base}=saved();const {c,messages}=controller(st,{state,base});await c.initialize();await c.restore();assert.equal(st.removed,0,'nothing to remove');assert.equal(messages.at(-1),'2026年の最初から再開しました。');
});
await test('a failed replay restores the year start again, removes the entry and says so',async()=>{
 const {st,state,base}=saved();st.progress=createProgressRecord({...bind,base:2,writer:'w',steps:['c2','c9']});
 const {c,locks,messages,restores}=controller(st,{state,base,replay:async()=>{throw Object.assign(Error('REPLAY_MISMATCH'),{code:'REPLAY_MISMATCH'});}});
 await c.initialize();await c.restore();
 assert.equal(restores(),2);assert.equal(st.progress,undefined);assert.deepEqual(locks,[true,false]);assert.equal(c.state.phase,'ready');assert.equal(c.state.writable,true);
 assert.equal(messages.at(-1),'途中から再開できなかったため、2026年の最初から再開しました。');assert.ok(warnings.some(w=>w.includes('MID_YEAR_RESUME_FAILED REPLAY_MISMATCH')));
});
// Reviewer finding 6 (user approval 2026-12-20, replacing plan §3-3's "a year it crosses is captured as usual"): the saved
// steps never include the step that starts a year, so a replay reaching a year start has diverged and saves nothing.
await test('a replay that crosses into the next year saves nothing and falls back to the year start',async()=>{
 const {st,state,base}=saved();st.progress=createProgressRecord({...bind,base:2,writer:'w',steps:['c2','c3']});
 const {c,messages}=controller(st,{state,base,replay:async()=>{const next=nextYear(state);c.capture(next,()=>[],()=>seq([...base,'c2']));return seq([...base,'c2','c3']);}});
 await c.initialize();await c.restore();await c.settled();
 assert.equal(st.writes,0,'no year-start save from the replay');assert.equal(st.row.save.checkpoint.year,2026);assert.equal(st.progress,undefined,'entry dropped');
 assert.equal(messages.at(-1),'途中から再開できなかったため、2026年の最初から再開しました。');assert.ok(warnings.some(w=>w.includes('MID_YEAR_RESUME_FAILED REPLAY_YEAR_CROSSED')));
 assert.equal(c.resumesMidYear(),true,'the year start is saving again');c.recordProgress(seq([...base,'c9']));await tick();await tick();assert.equal(st.progress.steps,'c9');
});
await test('another tab taking the entry over stops this tab\'s saving',async()=>{
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});const messages=[];await c.initialize();c.newCareer();c.capture(initial(),()=>[],()=>seq([]));
 c.recordProgress(seq(['c0']));await tick();st.progress={...st.progress,writer:'other-tab'};
 c.recordProgress(seq(['c0','c1']));await tick();await tick();
 assert.equal(c.state.writable,false);assert.ok(c.state.message.includes('以後セーブされません'));assert.equal(st.progress.writer,'other-tab');
 c.recordProgress(seq(['c0','c1','c2']));await tick();assert.equal(st.progressWrites.length,1);
});
await test('retirement and deletion remove the entry; a later step does not bring it back',async()=>{
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();c.capture(initial(),()=>[],()=>seq([]));
 c.recordProgress(seq(['c0']));await tick();assert.equal(st.progress.steps,'c0');c.recordProgress(seq(['c0','c1']));c.endProgress();await tick();assert.equal(st.progress,undefined);c.recordProgress(seq(['c0','c1']));await tick();assert.equal(st.progress,undefined);
 const {st:s2,state,base}=saved();s2.progress=createProgressRecord({...bind,base:2,writer:'w',steps:['c2']});const {c:c2}=controller(s2,{state,base});await c2.initialize();
 assert.equal(await c2.remove({confirmed:true}),true);assert.equal(s2.progress,undefined);
});
// Reviewer findings 2 and 4: a claim that was not stored is made again, and until a write succeeds leaving is not
// promised to resume here.
await test('a failed claiming write is claimed again by the next write',async()=>{
 const st=store();st.progress=createProgressRecord({...bind,writer:'previous page',steps:['c0']});
 const c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();c.capture(initial(),()=>[],()=>seq([]));
 assert.equal(c.resumesMidYear(),false,'not promised before the year start is stored');await c.settled();
 assert.equal(c.resumesMidYear(),true);st.failProgress='QuotaExceededError';
 c.recordProgress(seq(['c0']));await tick();await tick();assert.equal(c.resumesMidYear(),false,'not promised after a failed write');
 st.failProgress=null;c.recordProgress(seq(['c0','c1']));await tick();await tick();
 assert.equal(c.state.writable,true,'no false conflict');assert.deepEqual(st.progressWrites.at(-1),{steps:'c0 c1',claim:true});assert.equal(c.resumesMidYear(),true,'promised again after a write');
 c.recordProgress(seq(['c0','c1','c2']));await tick();await tick();assert.deepEqual(st.progressWrites.at(-1),{steps:'c0 c1 c2',claim:false});
});
// Reviewer finding 3: progress stays bound to the year start that was actually saved.
await test('a year-start save that fails stops the progress of that year',async()=>{
 for(const fail of ['QuotaExceededError','AbortError']){
  const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();
  const first=initial();c.capture(first,()=>[],()=>seq([]));await c.settled();c.recordProgress(seq(['c0']));await tick();await tick();
  st.failSave=fail;c.capture(nextYear(first),()=>[],()=>seq(['c0','c1']));await c.settled();
  assert.equal(c.resumesMidYear(),false,fail+': not promised');c.recordProgress(seq(['c0','c1','c2']));await tick();await tick();
  assert.equal(st.progress.year,2026,fail+': the saved year keeps its entry');assert.equal(st.progress.steps,'c0');
 }
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();
 const first=initial();c.capture(first,()=>[],()=>seq([]));await c.settled();st.failSave='QuotaExceededError';
 const second=nextYear(first);c.capture(second,()=>[],()=>seq(['c0']));await c.settled();st.failSave=null;
 c.capture(nextYear(second),()=>[],()=>seq(['c0','c1']));await c.settled();assert.equal(c.resumesMidYear(),true,'the next saved year start resumes progress');
 c.recordProgress(seq(['c0','c1','c2']));await tick();await tick();assert.equal(st.progress.year,2028);assert.equal(st.progress.steps,'c2');
 const bad=store(),d=new BrowserSaveController({store:bad,gameVersion:'9.9.9'});await d.initialize();d.newCareer();
 const rejected=initial();rejected.notData=()=>1;d.capture(rejected,()=>[],()=>seq([]));await d.settled();
 assert.ok(warnings.some(w=>w.startsWith('SAVE_CAPTURE_REJECTED')));assert.equal(d.resumesMidYear(),false,'a rejected capture binds no progress');
 d.recordProgress(seq(['c0']));await tick();await tick();assert.equal(bad.progress,undefined);
});
// Reviewer follow-up A: a step taken while the failing claim is still being written must not be refused as a conflict.
await test('a step taken while a failing claim is in flight claims the entry when it runs',async()=>{
 const st=store();st.progress=createProgressRecord({...bind,writer:'previous page',steps:['c0']});
 const c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();c.capture(initial(),()=>[],()=>seq([]));await c.settled();
 let open;st.progressGate=new Promise(resolve=>{open=resolve;});st.failProgressOnce='QuotaExceededError';
 c.recordProgress(seq(['c0']));await Promise.resolve();c.recordProgress(seq(['c0','c1']));await tick();
 st.progressGate=null;open();await tick();await tick();
 assert.equal(c.state.writable,true,'no false conflict');assert.deepEqual(st.progressWrites.at(-1),{steps:'c0 c1',claim:true});assert.equal(c.resumesMidYear(),true);
 // A claim that is stored is made once: a step taken while it is in flight writes after it without claiming, so another
 // tab taking the entry over in between is still found.
 const s2=store(),d=new BrowserSaveController({store:s2,gameVersion:'9.9.9'});await d.initialize();d.newCareer();d.capture(initial(),()=>[],()=>seq([]));await d.settled();
 let go;s2.progressGate=new Promise(resolve=>{go=resolve;});
 d.recordProgress(seq(['c0']));await Promise.resolve();d.recordProgress(seq(['c0','c1']));await tick();
 s2.progressGate=null;go();await tick();await tick();
 assert.deepEqual(s2.progressWrites.map(w=>w.claim),[true,false]);
});
// Reviewer follow-up B: steps of the new year wait until its year start is stored.
await test('the new year writes nothing until its year start is stored',async()=>{
 for(const fail of [null,'QuotaExceededError']){
  const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();
  const first=initial();c.capture(first,()=>[],()=>seq([]));await c.settled();c.recordProgress(seq(['c0']));await tick();await tick();
  let open;st.saveGate=new Promise(resolve=>{open=resolve;});st.failSave=fail;
  c.capture(nextYear(first),()=>[],()=>seq(['c0','c1']));c.recordProgress(seq(['c0','c1','c2']));await tick();await tick();
  assert.equal(st.progress.year,2026,'the saved year keeps its entry meanwhile');assert.equal(st.progress.steps,'c0');assert.equal(c.resumesMidYear(),false,'not promised meanwhile');
  st.saveGate=null;open();await c.settled();await tick();await tick();
  if(fail){assert.equal(st.progress.year,2026,'a failed year start leaves the saved year');assert.equal(st.progress.steps,'c0');assert.equal(c.resumesMidYear(),false);}
  else{assert.equal(st.progress.year,2027,'stored year start: its steps are written');assert.equal(st.progress.steps,'c2');assert.equal(c.resumesMidYear(),true);}
 }
});
await test('a progress write failure only warns',async()=>{
 const st=store(),c=new BrowserSaveController({store:st,gameVersion:'9.9.9'});await c.initialize();c.newCareer();c.capture(initial(),()=>[],()=>seq([]));st.failProgress='QuotaExceededError';
 c.recordProgress(seq(['c0']));await tick();await tick();assert.equal(c.state.writable,true);assert.ok(warnings.some(w=>w.includes('PROGRESS_WRITE_FAILED QuotaExceededError')));
});
console.log(`browser-save-progress.test PASS (${passed})`);
}finally{console.warn=warn;}
