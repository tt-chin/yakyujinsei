import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectVerifiedNpbRegistration,projectVerifiedNpbRecords} from './support/npb-registration-comparison.mjs';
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
console.log('PASS independent NPB schema/eligibility projection; missing fields, money, abilities, actions, RNG, raw digests and inconsistent fixtures remain rejected');
