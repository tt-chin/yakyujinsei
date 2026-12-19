import {validateNpbRegistration} from './npb-fa-policy.js';
import {captureCompletedAwardProofs} from './award-transaction-policy.js';
import {VERSION} from '../config.js';
import {SAVE_STATE_CONTRACT} from './browser-save-state-contract.js';
import {isValidJerseyHistory} from './jersey-policy.js';
import {JP_DATA} from '../data/jp-data.js';
import {encodeChoiceSequence} from './choice-recorder.js';
// Annual-start data contract. Captured proof ownership is checked before sealing.
export const SAVE_LIMITS=Object.freeze({bytes:2*1024*1024,depth:32,arrayLength:1024,nodes:131072});
export const SAVE_COMPATIBILITY='year-start-v2-auth';
const HISTORY_COMPATIBILITY='year-start-v3-history-auth';
// QA-REPLAY-01 phase 2d (tasks/QA_REPLAY_PLAN.md §11): v4 adds the choice sequence up to this year start.
const CHOICES_COMPATIBILITY='year-start-v4-choices-auth';
const captures=new WeakMap();
const blocked=new Set(['__proto__','prototype','constructor']);
const fail=code=>{throw Object.assign(new Error(code),{code});};
// PLY-01: jersey records name professional teams only (W6).
const JERSEY_TEAM_IDS=new Set(JP_DATA.teams.filter(t=>!['CORP','IND'].includes(t.org)).map(t=>t.teamId));
// Preserve shared references, but reject cycles and executable/host objects.
export function copySaveData(value,{stateRoot=false}={}){
 const copies=new WeakMap(),active=new WeakSet();let estimated=0,nodes=0;
 const visit=(v,depth,root=false)=>{
  if(++nodes>SAVE_LIMITS.nodes)fail('SAVE_NODES');
  if(depth>SAVE_LIMITS.depth)fail('SAVE_DEPTH');
  if(v===null||typeof v==='boolean')return v;
  if(typeof v==='number'){if(!Number.isFinite(v))fail('SAVE_NONFINITE');return v;}
  if(typeof v==='string'){estimated+=v.length*2;if(estimated>SAVE_LIMITS.bytes*2)fail('SAVE_SIZE');return v;}
  if(typeof v!=='object')fail('SAVE_TYPE');
  if(active.has(v))fail('SAVE_CYCLE');
  if(copies.has(v))return copies.get(v);
  const array=Array.isArray(v),proto=Object.getPrototypeOf(v);
  if(!array&&proto!==Object.prototype&&proto!==null)fail('SAVE_PROTOTYPE');
  if(array&&v.length>SAVE_LIMITS.arrayLength)fail('SAVE_ARRAY_SIZE');
  const result=array?[]:{};copies.set(v,result);active.add(v);
  const ds=Object.getOwnPropertyDescriptors(v);
  for(const key of Reflect.ownKeys(ds)){
   if(typeof key!=='string'||blocked.has(key))fail('SAVE_KEY');
   if(array&&key==='length')continue;
   const d=ds[key];
   if(root&&stateRoot&&['salary','orgTeam','teamName'].includes(key)){
    if(key==='teamName'&&typeof d.value!=='function')fail('SAVE_RUNTIME_METHOD');
    if(key!=='teamName'&&(d.enumerable||!d.get||!d.set))fail('SAVE_RUNTIME_ACCESSOR');
    continue;
   }
   if(!d.enumerable||!Object.hasOwn(d,'value'))fail('SAVE_DESCRIPTOR');
   if(array&&(!/^(0|[1-9][0-9]*)$/.test(key)||Number(key)>=v.length))fail('SAVE_ARRAY_PROPERTY');
   result[key]=visit(d.value,depth+1);
  }
  if(array)for(let i=0;i<v.length;i++)if(!Object.hasOwn(v,i))fail('SAVE_ARRAY_HOLE');
  active.delete(v);return result;
 };
 const result=visit(value,0,true);
 let serializedNodes=0;
 const json=JSON.stringify(result,(_key,v)=>{if(++serializedNodes>SAVE_LIMITS.nodes)fail('SAVE_NODES');return v;});
 if(new TextEncoder().encode(json).length>SAVE_LIMITS.bytes)fail('SAVE_SIZE');
 return result;
}
export function validateSaveEnvelope(input){
 const e=copySaveData(input);
 const legacy=e.schemaVersion===2&&e.compatibilityId===SAVE_COMPATIBILITY&&!Object.hasOwn(e,'yearHistory')&&!Object.hasOwn(e,'choiceSequence');
 const history=e.schemaVersion===3&&e.compatibilityId===HISTORY_COMPATIBILITY&&!Object.hasOwn(e,'choiceSequence');
 const choices=e.schemaVersion===4&&e.compatibilityId===CHOICES_COMPATIBILITY;
 if(e.format!=='yakyujinsei-career-save'||(!legacy&&!history&&!choices))fail('SAVE_INCOMPATIBLE');
 if(typeof e.gameVersion!=='string'||!/^\d+\.\d+\.\d+$/.test(e.gameVersion))fail('SAVE_VERSION');
 if(typeof e.savedAt!=='string'||!Number.isFinite(Date.parse(e.savedAt))||new Date(e.savedAt).toISOString()!==e.savedAt)fail('SAVE_TIME');
 if(typeof e.careerId!=='string'||!e.careerId||e.careerId.length>128)fail('SAVE_ID');
 if(!Number.isSafeInteger(e.revision)||e.revision<0)fail('SAVE_REVISION');
 if(!Array.isArray(e.awardProofs))fail('SAVE_AWARD_PROOFS');
 const s=e.state,c=e.checkpoint;
 if(!s||Array.isArray(s)||!c||c.kind!=='YEAR_START_READY'||c.eventYearInitialized!==true)fail('SAVE_CHECKPOINT');
 if(Object.hasOwn(s,'npbRegistration'))validateNpbRegistration(s.npbRegistration);
 for(const k of SAVE_STATE_CONTRACT.required)if(!Object.hasOwn(s,k))fail('SAVE_MISSING_FIELD');
 for(const [k,allowed]of Object.entries(SAVE_STATE_CONTRACT.types)){if(!Object.hasOwn(s,k))continue;const v=s[k],type=v===null?'null':Array.isArray(v)?'array':typeof v;if(!allowed.includes(type))fail('SAVE_FIELD_TYPE');}
 for(const k of ['year','age','stageYr'])if(!Number.isSafeInteger(s[k])||s[k]<0||c[k]!==s[k])fail('SAVE_YEAR');
 if(Object.hasOwn(s,'jerseyHistory')&&!isValidJerseyHistory(s.jerseyHistory,{year:s.year,teamExists:id=>JERSEY_TEAM_IDS.has(id)}))fail('SAVE_JERSEY');
 if(s.championmakerAcquiredYear!==null&&(!Number.isSafeInteger(s.championmakerAcquiredYear)||s.championmakerAcquiredYear<1||s.championmakerAcquiredYear>s.year))fail('SAVE_CHAMPION_YEAR');
 if(s.year<1||s.year>9999||s.done!==false)fail('SAVE_STATE');
 if(history||choices)validateYearHistory(e.yearHistory,s.year);
 // The sequence content is checked where it is used (decodeChoiceSequence): the seal covers the envelope as stored,
 // and a sequence that cannot continue this career is dropped there without blocking the year-start state (§11 Q3).
 if(choices&&!Object.hasOwn(e,'choiceSequence'))fail('SAVE_MISSING_FIELD');
 if(!Number.isInteger(s.rngState)||s.rngState<0||s.rngState>0xffffffff)fail('SAVE_RNG');
 if(!['P','C','IF','OF'].includes(s.pos)||!['HS','U','CORP','IND','PRO'].includes(s.stage)||!['HS','U','CORP','IND','NPB1','NPB2','NPB_DEV','KBO1','KBO2','CPBL1','CPBL2','MLB','R','A1','A2','A3'].includes(s.lv))fail('SAVE_ROUTE');
 const amateur={HS:'AMATEUR',U:'AMATEUR',CORP:'CORP',IND:'IND'};const org=s.lv.startsWith('NPB')?'NPB':s.lv.startsWith('KBO')?'KBO':s.lv.startsWith('CPBL')?'CPBL':['R','A1','A2','A3'].includes(s.lv)?'MiLB':null;
 if(Object.hasOwn(amateur,s.lv)){if(s.stage!==s.lv||s.org!==amateur[s.lv])fail('SAVE_ROUTE_IDENTITY');}else if(s.stage!=='PRO'||(['MLB','R','A1','A2','A3'].includes(s.lv)?!['MLB','MiLB'].includes(s.org):s.org!==org))fail('SAVE_ROUTE_IDENTITY');
 if(typeof s.name!=='string'||typeof s.seed!=='string'||!s.seed||!s.ab||!s.pot||!s.traits||!Array.isArray(s.log))fail('SAVE_REQUIRED');
 const keys=s.pos==='P'?['sta','vel','ctl','brk']:['sta','con','pow','spd','eye','rng','fld','arm',...(s.pos==='C'?['cat']:[])];
 for(const field of ['ab','pot']){if(keys.some(k=>typeof s[field][k]!=='number')||Object.values(s[field]).some(v=>typeof v!=='number'||!Number.isFinite(v)))fail('SAVE_ABILITY');}
 if(s.carry&&Object.values(s.carry).some(v=>typeof v!=='number'||!Number.isFinite(v)))fail('SAVE_CARRY');
 if(Object.values(s.traits).some(v=>typeof v!=='boolean'))fail('SAVE_TRAITS');
 if(s.lastSalaryPaidYear!==null&&(!Number.isSafeInteger(s.lastSalaryPaidYear)||s.lastSalaryPaidYear>=s.year))fail('SAVE_PAYMENT_BOUNDARY');
 if(s.pendingEvent!==null||s.eventSeasonContext!==null||s.eventDrawYear!==s.year)fail('SAVE_EVENT_BOUNDARY');
 if(s.ct!==null){const ct=s.ct;if(!ct||ct.schemaVersion!==3||typeof ct.contractId!=='string'||!Array.isArray(ct.annualSchedule))fail('SAVE_CONTRACT');const seen=new Set();for(const row of ct.annualSchedule){if(!Number.isSafeInteger(row.year)||seen.has(row.year)||!Number.isFinite(row.amount)||row.amount<0||typeof row.paid!=='boolean'||(row.year===s.year&&row.paid))fail('SAVE_CONTRACT');seen.add(row.year);}}
 return e;
}
function validateYearHistory(records,checkpointYear){
 if(!Array.isArray(records))fail('SAVE_YEAR_HISTORY');
 let previous=0;
 for(const record of records){
  if(!record||!Number.isSafeInteger(record.year)||record.year<=previous||record.year>=checkpointYear||
     typeof record.title!=='string'||!record.title.startsWith(record.year+'年・')||typeof record.html!=='string'||
     !Array.isArray(record.salaries))fail('SAVE_YEAR_HISTORY');
  previous=record.year;
  for(const snapshot of record.salaries){
   if(snapshot===null)continue;
   if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot)||
      !Number.isFinite(snapshot.currentSalary)||snapshot.currentSalary<0||
      (snapshot.salaryYear!==null&&(!Number.isSafeInteger(snapshot.salaryYear)||snapshot.salaryYear<1))||
      typeof snapshot.isProfessional!=='boolean'||
      !['decision','contract','income'].every(key=>snapshot[key]===null||
        (snapshot[key]&&typeof snapshot[key]==='object'&&!Array.isArray(snapshot[key]))))fail('SAVE_YEAR_HISTORY_SALARY');
  }
 }
}

export function createSaveEnvelope(state,{careerId,revision,savedAt=new Date().toISOString(),checkpointReady=false,yearHistory,choiceSequence}={}){
 if(!checkpointReady)fail('SAVE_NOT_READY');
 const data=copySaveData(state,{stateRoot:true});
 const schemaVersion=choiceSequence!==undefined?4:yearHistory===undefined?2:3;
 const compatibilityId={2:SAVE_COMPATIBILITY,3:HISTORY_COMPATIBILITY,4:CHOICES_COMPATIBILITY}[schemaVersion];
 const envelope=validateSaveEnvelope({format:'yakyujinsei-career-save',schemaVersion,compatibilityId,gameVersion:VERSION,savedAt,careerId,revision,checkpoint:{kind:'YEAR_START_READY',year:data.year,age:data.age,stageYr:data.stageYr,eventYearInitialized:true},state:data,awardProofs:captureCompletedAwardProofs(state),...(yearHistory===undefined?{}:{yearHistory}),...(choiceSequence===undefined?{}:{choiceSequence:encodeChoiceSequence(choiceSequence)})});
 captures.set(envelope,JSON.stringify(envelope));return envelope;
}

export function cloneCapturedSaveEnvelope(envelope){
 if(!captures.has(envelope))fail('SAVE_UNTRUSTED_CAPTURE');
 const snapshot=validateSaveEnvelope(envelope);
 if(captures.get(envelope)!==JSON.stringify(snapshot))fail('SAVE_CAPTURE_CHANGED');
 captures.set(snapshot,JSON.stringify(snapshot));return snapshot;
}
