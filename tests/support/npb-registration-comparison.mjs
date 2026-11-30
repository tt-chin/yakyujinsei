// Only for pre-2.3.4, unexercised-FA historical fixtures. Never use for replay.
// Validate the complete new schema independently from the old recorded counters
// before projecting it away; all other state, money, actions and RNG stay exact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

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

const digest=record=>createHash('sha256').update(JSON.stringify({state:record.state,calls:record.calls})).digest('hex');
export function projectVerifiedNpbRecords(actual,old){
  assert.equal(actual.length,old.length,'same bounded historical prefix');
  return actual.map((record,i)=>{
    for(const row of [record,old[i]])assert.equal(row.digest,digest(row),'original full-state/calls digest integrity');
    const result={...record,state:projectVerifiedNpbRegistration(record.state,old[i].state)};
    result.digest=digest(result);return result;
  });
}
