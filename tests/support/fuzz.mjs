// QA-FUZZ-01 (tasks/QA_FUZZ_PLAN.md): random-strategy chooser and invariant checks, appended to game.js after
// instrumentRng() and the QA-REPLAY page hook (it uses window.__qr.screen/blocked/cp/steps). Test-only.
// The strategy PRNG (mulberry32 seeded by the fuzz seed) is separate from careerRng: no product draw is added.
import {firstDifference} from './replay.mjs';

// Every voluntary-retirement choice label (t:/s: text of career-movement.js:146,150,285, amateur-career.js:33,
// season-phases.js:90 on dev a7a7bc8); Q3 applies to all of them.
export const RETIRE = /現役引退|現役を引退|引退を選択|現役を退く|野球をやめる|引退記者会見/;
export const EXCLUDED = /元に戻す|すべてリセット/;
// Q2: Undo / reset are not chosen. Q6 (phase 1) also excluded 背番号を選ぶ because the v1 format had no dialog steps.
// QA-REPLAY 2a (format v2) records the jersey dialog, so 背番号を選ぶ is chosen again and the entry jersey dialog is
// answered at random (cancel with JERSEY_CANCEL, else a uniformly drawn number) and recorded as a JERSEY step.
// Any other dialog still fails the case as FUZZ_UNSUPPORTED_DIALOG.
export const JERSEY_CANCEL = 1 / 3;
// V5 / Q5 (80-career survey 2026-12-13, user decision): career* money totals must be non-negative safe integers (yen).
// Checked by name so a missing or non-number total fails; careerOutsideIncome is absent until ensureEventState sets it.
export const MONEY_KEYS = ['careerEarnings', 'careerBaseSalary', 'careerIncentive', 'careerSigningBonus', 'careerDevelopmentStipend', 'careerBuyout', 'careerOutsideIncome'];
export const RETIRE_MIN_AGE = 30, RETIRE_CHANCE = 0.05; // Q3
export const YEAR_STEP_LIMIT = 300; // Q4: livelock when one year takes more steps
export const SAVE_BYTES = 2 * 1024 * 1024; // CURRENT_SPEC 年度保存の技術契約

export class FuzzError extends Error {
  constructor(code, detail) {
    super(`${code}: ${JSON.stringify(detail).slice(0, 2000)}`);
    this.code = code;
    this.detail = detail;
  }
}

// Seed for case n of a run: stable 32-bit mix of the run's fuzz seed and the case index.
export function caseSeed(fuzzSeed, n) {
  let h = 0x811C9DC5;
  for (const ch of `${fuzzSeed}:${n}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export const fuzzHook = `
${firstDifference.toString()}
window.__qf={rand:null,years:[],perYear:0,lastYear:null,saves:[],savedYears:new Set(),violation:null,codec:null,
 init(seed){let a=seed>>>0;this.rand=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};},
 fail(code,detail){if(!this.violation)this.violation={code,detail:{...detail,step:window.__qr.steps.length,year:S?.year}};return 'violation';},
 guard(fn){const calls=window.__rngCalls||0,rs=S?.rngState;fn();
  if((window.__rngCalls||0)!==calls||S?.rngState!==rs)this.fail('FUZZ_CHECK_DREW_RNG',{calls,afterCalls:window.__rngCalls||0,rngState:rs,afterRngState:S?.rngState});},
 checkYear(){if(S.year===this.lastYear)return;
  const cur={year:S.year,age:S.age,stageYr:S.stageYr,stage:S.stage},prev=this.years[this.years.length-1];
  this.years.push(cur);this.lastYear=S.year;this.perYear=0;
  if(prev&&(cur.year!==prev.year+1||cur.age!==prev.age+1||(cur.stageYr!==prev.stageYr+1&&cur.stageYr!==1)))this.fail('FUZZ_YEAR_PROGRESS',{prev,cur});},
 checkState(){
  const ab=Object.entries(S.ab||{});if(!ab.length)return this.fail('FUZZ_ABILITY_RANGE',{reason:'no abilities'});
  for(const [k,v]of ab)if(typeof v!=='number'||!Number.isFinite(v)||v<1||v>80)return this.fail('FUZZ_ABILITY_RANGE',{key:k,value:v});
  for(const k of Object.keys(S))if(/^career[A-Z]/.test(k)&&typeof S[k]==='number'&&!Number.isFinite(S[k]))return this.fail('FUZZ_MONEY_NONFINITE',{key:k,value:S[k]});
  if(!Number.isFinite(S.careerEarnings))return this.fail('FUZZ_MONEY_NONFINITE',{key:'careerEarnings',value:S.careerEarnings});
  for(const k of ${JSON.stringify(MONEY_KEYS)}){if(S[k]===undefined&&k==='careerOutsideIncome')continue;if(!Number.isSafeInteger(S[k])||S[k]<0)return this.fail('FUZZ_MONEY_RANGE',{key:k,value:S[k]===undefined?'undefined':S[k]});}},
 onCapture(state,readHistory){
  if(this.savedYears.has(state.year))return;this.savedYears.add(state.year);
  this.guard(()=>{
   if(!this.codec)return this.fail('FUZZ_SAVE_CODEC_MISSING',{});
   let live,envelope;
   try{live=JSON.stringify(state);envelope=this.codec.createSaveEnvelope(state,{careerId:'qa-fuzz',revision:0,checkpointReady:true,yearHistory:readHistory?.()});}
   catch(e){return this.fail('FUZZ_SAVE_REJECTED',{error:e.code||e.message});}
   const bytes=new TextEncoder().encode(JSON.stringify(envelope)).length;
   if(bytes>${SAVE_BYTES})return this.fail('FUZZ_SAVE_SIZE',{bytes});
   const copy=JSON.parse(JSON.stringify(envelope));copy.awardProofs=[];
   let restored;try{restored=hydrateSavedState(copy,{DATA,teamRec,teamDisplay,traitPresentation:new WeakMap(),authorization:null});}
   catch(e){return this.fail('FUZZ_SAVE_RESTORE',{error:e.code||e.message});}
   const expected=JSON.parse(live);delete expected.salary;delete expected.orgTeam;
   if(JSON.stringify(state)!==live)return this.fail('FUZZ_SAVE_MUTATED',{});
   const at=firstDifference(expected,JSON.parse(JSON.stringify(restored)));
   if(at)return this.fail('FUZZ_SAVE_ROUNDTRIP',{at});
   this.saves.push({year:state.year,bytes,awardProofs:envelope.awardProofs.length});
  });},
 step(){
  if(this.violation)return 'violation';
  const dlg=document.querySelector('dialog[open]');
  if(dlg?.id==='jersey-dialog'&&!S.done){
   if(++this.perYear>${YEAR_STEP_LIMIT})return this.fail('FUZZ_LIVELOCK',{steps:this.perYear});
   const select=dlg.querySelector('#jersey-select'),values=[...select.options].map(o=>o.value);
   const v=!values.length||this.rand()<${JERSEY_CANCEL}?'-':values[Math.floor(this.rand()*values.length)];
   window.__qr.steps.push({n:window.__qr.steps.length,year:S.year,kind:'JERSEY',value:v});
   if(v==='-')dlg.querySelector('#jersey-cancel').click();else{select.value=v;dlg.querySelector('#jersey-ok').click();}
   return 'waiting';
  }
  const b0=window.__qr.blocked();if(b0)return b0;
  this.guard(()=>{this.checkYear();this.checkState();});if(this.violation)return 'violation';
  const {rows,buttons}=window.__qr.screen(),usable=buttons.filter(e=>!e.disabled&&!/${EXCLUDED.source}/.test(e.innerText));
  const retire=usable.filter(e=>/${RETIRE.source}/.test(e.innerText)),others=[...rows,...usable.filter(e=>!/${RETIRE.source}/.test(e.innerText))];
  let pick=null;
  if(retire.length&&(!others.length||(S.age>=${RETIRE_MIN_AGE}&&this.rand()<${RETIRE_CHANCE})))pick=retire[Math.floor(this.rand()*retire.length)];
  else if(others.length)pick=others[Math.floor(this.rand()*others.length)];
  if(!pick)return 'waiting';
  if(++this.perYear>${YEAR_STEP_LIMIT})return this.fail('FUZZ_LIVELOCK',{steps:this.perYear});
  window.__qr.cp();
  const n=window.__qr.steps.length;
  window.__qr.steps.push(pick.classList.contains('abrow')?{n,year:S.year,kind:'ROW',key:pick.dataset.abilityKey}:{n,year:S.year,kind:'BUTTON',index:buttons.indexOf(pick),option:window.__qr.option(pick),label:pick.innerText.trim(),...(pick.hasAttribute('data-fa-sort')?{sort:true}:{})});
  pick.click();return S.done?'done':'action';
 },
 final(){this.guard(()=>this.checkState());return {violation:this.violation,years:this.years,saves:this.saves};}
};
import('./browser-save-codec.js').then(m=>{window.__qf.codec=m;});
{const P=BrowserSaveController.prototype,capture=P.capture;P.capture=function(state,readHistory){window.__qf.onCapture(state,readHistory);return capture.call(this,state,readHistory);};}
`;
