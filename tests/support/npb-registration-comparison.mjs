// Only for pre-2.3.4, unexercised-FA historical fixtures. Never use for replay.
// Validate the complete new schema independently from the old recorded counters
// before projecting it away; all other state, money, actions and RNG stay exact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

// True when the baseline commit predates 2.3.4 (no npb-fa-policy.js): only then may a comparison project.
export function baselinePredatesNpbRegistration(ref,root=process.cwd()){
  return !execFileSync('git',['ls-tree','--name-only',ref,'docs/src/engine/npb-fa-policy.js'],{cwd:root,encoding:'utf8'}).trim();
}

export function projectVerifiedNpbRegistration(actual,old){
  assert.ok(!Object.hasOwn(old,'npbRegistration'),'pre-registration baseline required');
  const result=structuredClone(actual),has=Object.hasOwn(actual,'npbRegistration');
  if(old.org==='NPB'&&Number.isInteger(old.serviceTimeAccruedYear))assert.ok(has,'settled NPB year must retain registration state');
  if(!has)return result;
  assert.equal(old.faUsed,false,'historical comparison stops before exercising NPB FA');
  assert.ok(Number.isSafeInteger(old.serviceTime?.NPB)&&old.serviceTime.NPB>=0,'recorded NPB lifetime required');
  assert.equal(old.npbFaSeasons,old.serviceTime.NPB,'unexercised fixture counters must agree');
  assert.ok(Number.isSafeInteger(old.npbRosterDays)&&old.npbRosterDays>=0&&old.npbRosterDays<145);
  const days=old.serviceTime.NPB*145+old.npbRosterDays;
  assert.deepEqual(actual.npbRegistration,{schemaVersion:1,lifetimeDays:days,sinceExerciseDays:days,hasExercised:false,
    lifetimeExact:true,progressExact:true,lastAccruedYear:old.serviceTimeAccruedYear??null,lastExerciseYear:null},'independent complete NPB registration expectation');
  if(old.org==='NPB'){
    assert.equal(actual.faElig,old.serviceTime.NPB>=8,'derived NPB eligibility cannot use the legacy five-year flag');
    result.faElig=old.faElig;
  }
  delete result.npbRegistration;
  return result;
}

// Same checks and result as projectVerifiedNpbRegistration for JSON-clean inputs (no undefined values, NaN or -0), without imports, so browser E2Es can
// inject it with toString() and project before an in-page digest. old needs only the legacy NPB
// fields of the baseline state at the same step. Pinned to the assert version by the unit test.
export function projectVerifiedNpbRegistrationSelfContained(actual,old){
  const fail=reason=>{throw Error('NPB_REGISTRATION_PROJECTION: '+reason);};
  const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
  if(!old||typeof old!=='object'||Object.hasOwn(old,'npbRegistration'))fail('pre-registration baseline required');
  const result=structuredClone(actual),has=Object.hasOwn(actual,'npbRegistration');
  if(old.org==='NPB'&&Number.isInteger(old.serviceTimeAccruedYear)&&!has)fail('settled NPB year must retain registration state');
  if(!has)return result;
  if(old.faUsed!==false)fail('historical comparison stops before exercising NPB FA');
  if(!(Number.isSafeInteger(old.serviceTime?.NPB)&&old.serviceTime.NPB>=0))fail('recorded NPB lifetime required');
  if(old.npbFaSeasons!==old.serviceTime.NPB)fail('unexercised fixture counters must agree');
  if(!(Number.isSafeInteger(old.npbRosterDays)&&old.npbRosterDays>=0&&old.npbRosterDays<145))fail('legacy roster days');
  const days=old.serviceTime.NPB*145+old.npbRosterDays;
  const expected={schemaVersion:1,lifetimeDays:days,sinceExerciseDays:days,hasExercised:false,lifetimeExact:true,progressExact:true,lastAccruedYear:old.serviceTimeAccruedYear??null,lastExerciseYear:null};
  if(canonical(actual.npbRegistration)!==canonical(expected))fail('independent complete NPB registration expectation '+canonical(actual.npbRegistration));
  if(old.org==='NPB'){
    if(actual.faElig!==(old.serviceTime.NPB>=8))fail('derived NPB eligibility cannot use the legacy five-year flag');
    result.faElig=old.faElig;
  }
  delete result.npbRegistration;
  return result;
}

const digest=record=>createHash('sha256').update(JSON.stringify({state:record.state,calls:record.calls})).digest('hex');
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const isGameState=v=>!!v&&typeof v==='object'&&typeof v.seed==='string'&&Number.isInteger(v.year)&&!!v.traits&&Array.isArray(v.honors);

// Whole recorded career (any nesting of arrays/objects): walks the candidate and its pre-2.3.4 baseline
// in parallel and projects every game state (seed/year/traits/honors) at the same path with
// projectVerifiedNpbRegistration. A sha256 field that hashes its recorded state (digest of {state,calls},
// before/after of beforeState/afterState) is recomputed after projection; a field recorded under another
// convention (e.g. a hash of the uncleaned state) is left as is, for callers that rehash themselves
// (historicalCareer). A state without a baseline counterpart stays unprojected, and a rejected projection
// replaces npbRegistration with {projectionRejected:reason}: either way the caller's strict comparison
// fails at that state, while states past an approved divergence the caller does not compare stay harmless.
export function projectVerifiedNpbCareer(actual,old){
  let projected=0,rejected=0;
  const walk=(a,o)=>{
    if(Array.isArray(a))return a.map((v,i)=>walk(v,Array.isArray(o)?o[i]:undefined));
    if(!a||typeof a!=='object')return a;
    if(isGameState(a)){
      if(!isGameState(o))return structuredClone(a);
      try{const result=projectVerifiedNpbRegistration(a,o);if(Object.hasOwn(a,'npbRegistration'))projected++;return result;}
      catch(error){rejected++;const result=structuredClone(a);result.npbRegistration={projectionRejected:String(error.message),actual:a.npbRegistration??null,faElig:a.faElig??null};return result;}
    }
    const result=Object.fromEntries(Object.entries(a).map(([k,v])=>[k,walk(v,o&&typeof o==='object'?o[k]:undefined)]));
    if(typeof a.digest==='string'&&a.state&&a.digest===digest(a))result.digest=digest(result);
    for(const side of ['before','after'])if(typeof a[side]==='string'&&a[side+'State']&&a[side]===sha(a[side+'State']))result[side]=sha(result[side+'State']);
    return result;
  };
  return {career:walk(actual,old),projected,rejected};
}
export function projectVerifiedNpbRecords(actual,old){
  assert.equal(actual.length,old.length,'same bounded historical prefix');
  return actual.map((record,i)=>{
    for(const row of [record,old[i]])assert.equal(row.digest,digest(row),'original full-state/calls digest integrity');
    const result={...record,state:projectVerifiedNpbRegistration(record.state,old[i].state)};
    result.digest=digest(result);return result;
  });
}
