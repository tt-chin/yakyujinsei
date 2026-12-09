import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectVerifiedNpbRegistration,projectVerifiedNpbRecords,projectVerifiedNpbRegistrationSelfContained,projectVerifiedNpbCareer} from './support/npb-registration-comparison.mjs';
const old={org:'NPB',year:2032,faUsed:false,faElig:true,npbFaSeasons:5,npbRosterDays:73,serviceTime:{NPB:5,MLB:2},serviceTimeAccruedYear:2032,salary:100,ab:{con:50},rngState:123};
const current={...structuredClone(old),faElig:false,npbRegistration:{schemaVersion:1,lifetimeDays:798,sinceExerciseDays:798,hasExercised:false,lifetimeExact:true,progressExact:true,lastAccruedYear:2032,lastExerciseYear:null}};
const before=structuredClone(current);assert.deepEqual(projectVerifiedNpbRegistration(current,old),old);assert.deepEqual(current,before);
for(const key of Object.keys(current.npbRegistration)){
 const bad=structuredClone(current);bad.npbRegistration[key]=typeof bad.npbRegistration[key]==='boolean'?!bad.npbRegistration[key]:999;
 assert.throws(()=>projectVerifiedNpbRegistration(bad,old),'reject changed '+key);
}
for(const mutate of [s=>delete s.npbRegistration,s=>s.npbRegistration.extra=1,s=>s.faElig=true,s=>s.salary++,s=>s.ab.con++,s=>s.rngState++,s=>s.serviceTime.NPB++,s=>s.npbFaSeasons++,s=>s.faUsed=true]){
 const bad=structuredClone(current);mutate(bad);assert.throws(()=>assert.deepEqual(projectVerifiedNpbRegistration(bad,old),old));
}
assert.throws(()=>projectVerifiedNpbRegistration(current,{...old,faUsed:true}));
assert.throws(()=>projectVerifiedNpbRegistration(current,{...old,npbFaSeasons:0}),'do not hide inconsistent fixtures');
const record=state=>{const row={action:'stay',calls:7,rng:state.rngState,state};row.digest=createHash('sha256').update(JSON.stringify({state,calls:7})).digest('hex');return row;};
const original=record(old),actual=record(current);assert.deepEqual(projectVerifiedNpbRecords([actual],[original]),[original]);
for(const key of ['digest','calls']){const bad=structuredClone(actual);bad[key]=key==='digest'?'corrupt':8;assert.throws(()=>projectVerifiedNpbRecords([bad],[original]));}
for(const key of ['action','rng']){const bad=structuredClone(actual);bad[key]=key==='action'?'sign':999;assert.throws(()=>assert.deepEqual(projectVerifiedNpbRecords([bad],[original]),[original]));}
const changedCalls=structuredClone(actual);changedCalls.calls=8;changedCalls.digest=createHash('sha256').update(JSON.stringify({state:changedCalls.state,calls:8})).digest('hex');assert.throws(()=>assert.deepEqual(projectVerifiedNpbRecords([changedCalls],[original]),[original]),'validly hashed extra RNG calls cannot be hidden');
// The self-contained twin (browser injection) must accept and reject exactly the same pairs with the same result.
const outcome=(fn,a,o)=>{try{return {ok:fn(a,o)};}catch{return 'threw';}};
const pairs=[[current,old],[current,{...old,faUsed:true}],[current,{...old,npbFaSeasons:0}],[current,{...old,org:'KBO'}],[current,{...old,npbRosterDays:145}],[current,{...old,serviceTime:{NPB:-1}}],[current,{...old,npbRegistration:{}}],
 [(({npbRegistration,...rest})=>rest)(current),old],[(({npbRegistration,...rest})=>rest)(current),{...old,serviceTimeAccruedYear:null}],[{...current,faElig:true},old],[{...current,faElig:true},{...old,org:'KBO'}]];
for(const key of Object.keys(current.npbRegistration)){const bad=structuredClone(current);bad.npbRegistration[key]=typeof bad.npbRegistration[key]==='boolean'?!bad.npbRegistration[key]:999;pairs.push([bad,old]);}
{const extra=structuredClone(current);extra.npbRegistration.extra=1;pairs.push([extra,old]);}
let accepted=0;
for(const [a,o] of pairs){const x=outcome(projectVerifiedNpbRegistration,a,o),y=outcome(projectVerifiedNpbRegistrationSelfContained,a,o);assert.deepEqual(y,x,'self-contained twin matches '+JSON.stringify(o).slice(0,60));if(x!=='threw')accepted++;}
assert.ok(accepted>=3&&accepted<pairs.length,'twin comparison covers both accepted and rejected pairs');
// Career walker: game states (seed/year/traits/honors) are projected at matching paths; self-hashed fields are rehashed,
// foreign-convention hashes stay, and a rejected or unmatched state stays visible to the strict comparison.
{
 const gs=x=>({seed:'s',year:2032,traits:{},honors:[],...x});
 const oldState=gs(old),newState=gs(current),sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
 const step=(st,raw)=>({action:'a',before:sha(st),beforeState:structuredClone(st),after:raw?'raw':sha(st),afterState:structuredClone(st)});
 const oldCareer={steps:[step(oldState),step(oldState,true)],final:{state:structuredClone(oldState),calls:3,digest:digest({state:oldState,calls:3})}};
 const newCareer={steps:[step(newState),step(newState,true)],final:{state:structuredClone(newState),calls:3,digest:digest({state:newState,calls:3})}};
 const {career,projected,rejected}=projectVerifiedNpbCareer(newCareer,oldCareer);
 assert.deepEqual(career,oldCareer);assert.equal(projected,5);assert.equal(rejected,0);assert.equal(newCareer.steps[0].beforeState.npbRegistration.lifetimeDays,798,'input unchanged');
 const bad=structuredClone(newCareer);bad.steps[1].afterState.npbRegistration.lifetimeDays++;
 const r=projectVerifiedNpbCareer(bad,oldCareer);assert.equal(r.rejected,1);assert.match(r.career.steps[1].afterState.npbRegistration.projectionRejected,/independent complete NPB registration/);assert.notDeepEqual(r.career,oldCareer);
 const extra=structuredClone(newCareer);extra.steps.push(step(newState));const x=projectVerifiedNpbCareer(extra,oldCareer);assert.ok(Object.hasOwn(x.career.steps[2].beforeState,'npbRegistration'),'unmatched state stays unprojected');
 const money=structuredClone(newCareer);money.final.state.salary++;money.final.digest=digest(money.final);assert.notDeepEqual(projectVerifiedNpbCareer(money,oldCareer).career,oldCareer,'other fields remain strict');
}
function digest(r){return createHash('sha256').update(JSON.stringify({state:r.state,calls:r.calls})).digest('hex');}
console.log('PASS independent NPB schema/eligibility projection; missing fields, money, abilities, actions, RNG, raw digests and inconsistent fixtures remain rejected');
