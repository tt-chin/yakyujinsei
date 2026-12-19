import {updateChampionmaker} from '../docs/src/engine/championship-policy.js';
import {hydrateSavedState} from '../docs/src/engine/browser-save-runtime.js';
import {npbFaStatus} from '../docs/src/engine/npb-fa-policy.js';
import assert from 'node:assert/strict';
import {createInitialState} from '../docs/src/engine/initial-state.js';
import {JP_DATA} from '../docs/src/data/jp-data.js';
import fs from 'node:fs';import path from 'node:path';
import {copySaveData,createSaveEnvelope,validateSaveEnvelope,SAVE_LIMITS} from '../docs/src/engine/browser-save-codec.js';
let passed=0;const check=(name,f)=>{f();passed++;console.log('PASS '+name);};
const initial=createInitialState('保存検証','P',{getState:()=>({rngState:1}),getSeed:()=>'codec-fixture',R:()=>.5,ri:(a)=>a,pickRecord:a=>a[0],DATA:JP_DATA,POS_AB:{P:['sta','vel','ctl','brk']},teamRec:()=>null,teamDisplay:()=>'',traitPresentation:new WeakMap()});
let sample=createSaveEnvelope(initial,{careerId:'unit',revision:0,checkpointReady:true}),total=0;
check('old NPB FA state restores overlapping counters conservatively and persists once',()=>{
 const e=structuredClone(sample);delete e.state.npbRegistration;e.gameVersion='2.3.3';
 Object.assign(e.state,{faUsed:true,npbFaSeasons:3,npbRosterDays:40,serviceTime:{NPB:8,MLB:2,KBO:3,CPBL:4}});
 const before=structuredClone(e),options={DATA:JP_DATA,teamRec:id=>JP_DATA.teams.find(t=>t.teamId===id),teamDisplay:(id,lv)=>id+'/'+lv,traitPresentation:new WeakMap()};
 const restored=hydrateSavedState(e,options);
 assert.equal(npbFaStatus(restored).domestic,false);assert.equal(restored.npbRegistration.lifetimeDays,8*145+40);
 assert.equal(restored.npbRegistration.sinceExerciseDays,3*145+40-144);assert.equal(restored.npbRegistration.lifetimeExact,false);
 assert.deepEqual(e,before);assert.equal(restored.rngState,e.state.rngState);
 const next=createSaveEnvelope(restored,{careerId:'unit',revision:1,checkpointReady:true});
 assert.deepEqual(copySaveData(hydrateSavedState(next,options),{stateRoot:true}),copySaveData(restored,{stateRoot:true}));
 for(const bad of [null,{...restored.npbRegistration,lifetimeDays:-1},{...restored.npbRegistration,sinceExerciseDays:99999},{...restored.npbRegistration,progressExact:'yes'}]){
  const invalid=structuredClone(next);invalid.state.npbRegistration=bad;assert.throws(()=>validateSaveEnvelope(invalid),/SAVE_NPB_REGISTRATION/);
 }
 const never=structuredClone(e);never.state.faUsed=false;never.state.serviceTime.NPB=9;never.state.npbFaSeasons=9;
 assert.equal(npbFaStatus(hydrateSavedState(never,options)).overseas,true,'unexercised legacy rights are retained');
});
check('2.3.4+ saves keep live npbRegistration timing on load',()=>{
 const options={DATA:JP_DATA,teamRec:id=>JP_DATA.teams.find(t=>t.teamId===id),teamDisplay:(id,lv)=>id+'/'+lv,traitPresentation:new WeakMap()};
 const e=structuredClone(sample);delete e.state.npbRegistration;
 Object.assign(e.state,{stage:'PRO',org:'NPB',lv:'NPB2',faUsed:false,faElig:false,npbFaSeasons:3,npbRosterDays:40,serviceTime:{NPB:3,MLB:0,KBO:0,CPBL:0}});
 const counters=s=>JSON.stringify([s.serviceTime,s.npbFaSeasons,s.npbRosterDays,s.faElig,s.rngState]);
 for(const [gameVersion,migrates] of [['2.3.3',true],['2.2.10',true],['1.99.0',true],['2.3.4',false],['2.3.6',false],['2.10.0',false],['10.0.0',false]]){
  const save=structuredClone(e);save.gameVersion=gameVersion;
  const restored=hydrateSavedState(save,options);
  assert.equal(Object.hasOwn(restored,'npbRegistration'),migrates,gameVersion+' initializes registration only when migrating');
  if(!migrates)assert.equal(counters(restored),counters(save.state),gameVersion+' leaves counters untouched');
  assert.equal(npbFaStatus(restored).lifetimeDays,3*145+40,gameVersion+' derived registration is the same');
 }
 const kept=structuredClone(e);kept.state.npbRegistration={schemaVersion:1,lifetimeDays:3*145+40,sinceExerciseDays:3*145+40,hasExercised:false,lifetimeExact:true,progressExact:true,lastAccruedYear:null,lastExerciseYear:null};
 kept.state.faElig=true;
 const restored=hydrateSavedState(kept,options);
 assert.deepEqual(restored.npbRegistration,kept.state.npbRegistration);assert.equal(counters(restored),counters(kept.state),'saved registration is not re-reconciled on load');
 const keptOld=structuredClone(kept);keptOld.gameVersion='2.3.3';const restoredOld=hydrateSavedState(keptOld,options);
 assert.deepEqual(restoredOld.npbRegistration,keptOld.state.npbRegistration);assert.equal(counters(restoredOld),counters(keptOld.state),'an old-version save that already has the field is not re-reconciled');
});
check('real initial-state methods excluded without losing data',()=>{assert.equal(sample.state.teamName,undefined);assert.equal(Object.hasOwn(sample.state,'salary'),false);assert.equal(typeof initial.teamName,'function');});
if(process.argv.includes('--samples'))for(const d of ['test-results/browser-save-phase1-inventory-v2','test-results/browser-save-phase1-controlled-r1']){const s=JSON.parse(fs.readFileSync(path.join(d,'summary.json')));for(const row of s.samples){const data=JSON.parse(fs.readFileSync(path.join(d,row.file)));for(const cp of data.checkpoints){const before=structuredClone(cp.state);const e=createSaveEnvelope(cp.state,{careerId:'test',revision:0,checkpointReady:true});assert.deepEqual(e.state,before);const state=hydrateSavedState(e,{DATA:JP_DATA,teamRec:id=>JP_DATA.teams.find(t=>t.teamId===id),teamDisplay:(id,lv)=>id+'/'+lv,traitPresentation:new WeakMap()});assert.deepEqual(copySaveData(state,{stateRoot:true}),before);assert.equal(state.salary,state.careerEarnings);assert.equal(Object.getOwnPropertyDescriptor(state,'birthHighSchool').writable,false);assert.ok(Object.isFrozen(state.birthHighSchool));assert.deepEqual(cp.state,before);sample??=e;total++;}}}if(process.argv.includes('--samples')){console.log('PASS '+total+' observed state round-trips (not checkpoint safety acceptance)');passed++;}
check('hydration accessors and trait presentation',()=>{const traits=new WeakMap(),state=hydrateSavedState(sample,{DATA:JP_DATA,teamRec:id=>JP_DATA.teams.find(t=>t.teamId===id),teamDisplay:(id,lv)=>id+'/'+lv,traitPresentation:traits});state.salary=123;assert.equal(state.careerEarnings,123);const team=JP_DATA.teams[0];state.orgTeam=team.name;assert.equal(state.orgTeam,team.teamId);assert.equal(state.teamName(),team.teamId+'/'+state.lv);assert.ok(traits.get(state) instanceof Set);assert.equal(sample.state.careerEarnings,0);});
check('old US org/level pairs hydrate canonically without guessing service',()=>{
 for(const [org,lv,expected] of [['MiLB','MLB','MLB'],['MLB','A3','MiLB'],['MLB','MLB','MLB'],['MiLB','R','MiLB']]){
  const e=structuredClone(sample);delete e.state.npbRegistration;Object.assign(e.state,{stage:'PRO',org,lv,serviceTime:{NPB:2,MLB:1,KBO:3,CPBL:4},stats:{MLB:{yr:99}},serviceTimeAccruedYear:2025,log:[{y:2024,level:'MLB',seasonFactor:1},{y:2025,level:'MLB',seasonFactor:.5}]});
  const before=structuredClone(e),options={DATA:JP_DATA,teamRec:id=>JP_DATA.teams.find(t=>t.teamId===id),teamDisplay:(id,lv)=>id+'/'+lv,traitPresentation:new WeakMap()};
  const restored=hydrateSavedState(e,options);assert.equal(restored.org,expected);assert.equal(restored.serviceTime.MLB,2);assert.deepEqual([restored.serviceTime.NPB,restored.serviceTime.KBO,restored.serviceTime.CPBL],[2,3,4]);assert.equal(restored.rngState,e.state.rngState);assert.deepEqual(e,before,'hydration never mutates the old envelope');
  assert.deepEqual(copySaveData(hydrateSavedState(e,options),{stateRoot:true}),copySaveData(restored,{stateRoot:true}),'repeated load is idempotent');
  e.state.log=[{y:2025,st:{G:162,IP:200}}];assert.equal(hydrateSavedState(e,options).serviceTime.MLB,1,'unknown level/workload does not repair service from totals');
 }
 const e=structuredClone(sample);Object.assign(e.state,{stage:'PRO',lv:'MLB',org:'NPB'});assert.throws(()=>validateSaveEnvelope(e),/SAVE_ROUTE_IDENTITY/);
});
check('new championmaker acquisition preserves legal integer year',()=>{const state=initial;const team=JP_DATA.teams.find(t=>t.org==='NPB');state.year=2032;state.age=22;state.eventDrawYear=2032;state.championshipResults=Object.fromEntries([2027,2028,2029,2030,2031].map(year=>[String(year),{year,won:true,eligible:true,league:'NPB',level:'NPB1',teamId:team.teamId,title:'日本一'}]));updateChampionmaker(state,id=>JP_DATA.teams.find(t=>t.teamId===id));assert.equal(state.championmakerAcquiredYear,2031);const saved=createSaveEnvelope(state,{careerId:'champion',revision:0,checkpointReady:true});assert.equal(saved.state.championmakerAcquiredYear,2031);for(const bad of [0,2033,2031.5,'2031']){saved.state.championmakerAcquiredYear=bad;assert.throws(()=>validateSaveEnvelope(saved));}});
check('same data alias preserved',()=>{const shared={amount:12};const result=copySaveData({a:shared,b:shared});assert.equal(result.a,result.b);assert.notEqual(result.a,shared);});
for(const [name,value] of [['undefined',undefined],['function',()=>{}],['bigint',1n],['NaN',NaN],['Infinity',Infinity],['Date',new Date()],['Map',new Map()],['Set',new Set()],['symbol',Symbol('x')]])check('reject '+name,()=>assert.throws(()=>copySaveData({bad:value})));
check('reject dangerous keys',()=>assert.throws(()=>copySaveData(JSON.parse('{"__proto__":{}}'))));
check('reject cycle',()=>{const o={};o.o=o;assert.throws(()=>copySaveData(o));});
check('reject getter without invoking it',()=>{let called=0;const o={get x(){called++;return 1;}};assert.throws(()=>copySaveData(o));assert.equal(called,0);});
check('reject array holes',()=>assert.throws(()=>copySaveData(new Array(2))));
check('reject overlong array',()=>assert.throws(()=>copySaveData(Array(SAVE_LIMITS.arrayLength+1).fill(0))));
check('reject oversized UTF8',()=>assert.throws(()=>copySaveData('字'.repeat(SAVE_LIMITS.bytes))));
check('reject deep object',()=>{let o={};for(let i=0;i<40;i++)o={o};assert.throws(()=>copySaveData(o));});
check('reject expanding aliased graph',()=>{let o={};for(let i=0;i<20;i++)o={a:o,b:o};assert.throws(()=>copySaveData(o));});
for(const [name,mutate]of [['missing required data',e=>delete e.state.careerEarnings],['noncanonical date',e=>e.savedAt='2026/11/08'],['stage/league mismatch',e=>e.state.org='NPB'],['missing position ability',e=>delete e.state.ab.sta],['ability string',e=>e.state.pot.sta='80'],['trait type',e=>e.state.traits.genius=1],['already-paid current year',e=>e.state.lastSalaryPaidYear=e.state.year],['rng',e=>e.state.rngState=-1],['schema',e=>e.schemaVersion=99],['compatibility',e=>e.compatibilityId='unknown'],['year mismatch',e=>e.checkpoint.year++],['pending event',e=>e.state.pendingEvent={}],['done',e=>e.state.done=true],['revision',e=>e.revision=-1],['contract',e=>e.state.ct={}],['type',e=>e.state.ab.x=NaN]])check('reject '+name,()=>{const e=structuredClone(sample);mutate(e);assert.throws(()=>validateSaveEnvelope(e));});
check('explicit checkpoint gate required',()=>assert.throws(()=>createSaveEnvelope(sample.state,{careerId:'test',revision:0})));
check('v3 year history round-trips outside S and legacy v2 carries no history',()=>{
 const records=[{year:initial.year-1,title:(initial.year-1)+'年・年度記録',html:'<p>結果</p>',salaries:[]}];
 const e=createSaveEnvelope(initial,{careerId:'history',revision:0,checkpointReady:true,yearHistory:records});
 assert.equal(e.schemaVersion,3);
 assert.deepEqual(validateSaveEnvelope(e).yearHistory,records);
 assert.deepEqual(e.state,copySaveData(initial,{stateRoot:true}));
 assert.equal(validateSaveEnvelope(sample).schemaVersion,2);
 assert.equal(Object.hasOwn(sample,'yearHistory'),false);
 const reject=(mutate,code=/SAVE_YEAR_HISTORY/)=>{const changed=structuredClone(e);mutate(changed);assert.throws(()=>validateSaveEnvelope(changed),code);};
 reject(x=>delete x.yearHistory);
 reject(x=>x.yearHistory.push(x.yearHistory[0]));
 reject(x=>{x.yearHistory[0].year=x.state.year;});
 reject(x=>{x.yearHistory[0].salaries=[{currentSalary:'invalid'}];});
 reject(x=>{x.yearHistory[0].html='字'.repeat(SAVE_LIMITS.bytes);},/SAVE_SIZE/);
});
// QA-REPLAY-01 phase 2d (tasks/QA_REPLAY_PLAN.md §11): v4 stores the choice sequence beside S with its steps as one
// string; the codec only requires the field, the content is judged where it is used (decodeChoiceSequence, Q3).
check('v4 carries the choice sequence as one string and older envelopes cannot carry one',()=>{
 const records=[{year:initial.year-1,title:(initial.year-1)+'年・年度記録',html:'<p>結果</p>',salaries:[]}];
 const steps=Array.from({length:SAVE_LIMITS.arrayLength+500},(_,i)=>['c0','r:pow','u','x','a','j12','j-','n7'][i%8]);
 const sequence={format:'yakyujinsei-choice-sequence',schemaVersion:2,gameVersion:'2.17.0',start:{seed:initial.seed,pos:initial.pos,name:initial.name},from:{kind:'START'},steps};
 const before=structuredClone(sequence);
 const e=createSaveEnvelope(initial,{careerId:'choices',revision:0,checkpointReady:true,yearHistory:records,choiceSequence:sequence});
 assert.deepEqual(sequence,before,'the recorder snapshot is not changed');
 assert.equal(e.schemaVersion,4);assert.equal(e.compatibilityId,'year-start-v4-choices-auth');
 assert.equal(e.choiceSequence.steps,steps.join(' '),'more steps than the array limit fit as one string');
 assert.deepEqual({...e.choiceSequence,steps:undefined},{...sequence,steps:undefined});
 assert.deepEqual(validateSaveEnvelope(e),e);assert.deepEqual(e.yearHistory,records);
 assert.deepEqual(e.state,copySaveData(initial,{stateRoot:true}));
 const none=createSaveEnvelope(initial,{careerId:'choices',revision:0,checkpointReady:true,yearHistory:records,choiceSequence:null});
 assert.equal(none.schemaVersion,4);assert.equal(none.choiceSequence,null);
 const kept=structuredClone(e);kept.choiceSequence={steps:'bogus'};
 assert.deepEqual(validateSaveEnvelope(kept).choiceSequence,{steps:'bogus'},'content is not judged or rewritten by the codec');
 const reject=(base,mutate,code)=>{const changed=structuredClone(base);mutate(changed);assert.throws(()=>validateSaveEnvelope(changed),code);};
 reject(e,x=>delete x.choiceSequence,/SAVE_MISSING_FIELD/);
 reject(e,x=>delete x.yearHistory,/SAVE_YEAR_HISTORY/);
 reject(e,x=>x.compatibilityId='year-start-v3-history-auth',/SAVE_INCOMPATIBLE/);
 reject(e,x=>x.schemaVersion=5,/SAVE_INCOMPATIBLE/);
 const v3=createSaveEnvelope(initial,{careerId:'history',revision:0,checkpointReady:true,yearHistory:records});
 assert.equal(v3.schemaVersion,3);assert.equal(Object.hasOwn(v3,'choiceSequence'),false);
 reject(v3,x=>x.choiceSequence=null,/SAVE_INCOMPATIBLE/);
 reject(sample,x=>x.choiceSequence=null,/SAVE_INCOMPATIBLE/);
 assert.throws(()=>createSaveEnvelope(initial,{careerId:'choices',revision:0,checkpointReady:true,yearHistory:records,choiceSequence:{...sequence,steps:Array(SAVE_LIMITS.bytes/4).fill('r:pow')}}),/SAVE_SIZE/);
 const options={DATA:JP_DATA,teamRec:id=>JP_DATA.teams.find(t=>t.teamId===id),teamDisplay:(id,lv)=>id+'/'+lv,traitPresentation:new WeakMap()};
 assert.deepEqual(copySaveData(hydrateSavedState(e,options),{stateRoot:true}),copySaveData(hydrateSavedState(v3,options),{stateRoot:true}),'the sequence does not change the restored state');
});
console.log('PASS '+passed+' codec checks');
