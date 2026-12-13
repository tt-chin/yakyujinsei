// QA-REPLAY-01 phase 1 (tasks/QA_REPLAY_PLAN.md): choice-sequence format, validation, the in-page hook
// shared by recording and replay, and state comparison. Test-only; the product engine is not modified.
export const SEQUENCE_FORMAT = 'yakyujinsei-choice-sequence';
export const POSITIONS = ['P', 'C', 'IF', 'OF'];

export class ReplayError extends Error {
  constructor(code, detail) {
    super(`${code}: ${JSON.stringify(detail)}`);
    this.code = code;
    this.detail = detail;
  }
}

const isInt = v => Number.isSafeInteger(v);

export function validateSequence(seq) {
  const bad = reason => { throw new ReplayError('REPLAY_SEQUENCE_INVALID', {reason}); };
  if (!seq || seq.format !== SEQUENCE_FORMAT) bad('format');
  if (seq.schemaVersion !== 1) bad('schemaVersion');
  if (typeof seq.gameVersion !== 'string' || !seq.gameVersion) bad('gameVersion');
  const start = seq.start || {};
  if (typeof start.seed !== 'string' || !start.seed) bad('start.seed');
  if (!POSITIONS.includes(start.pos)) bad('start.pos');
  if (typeof start.name !== 'string' || !start.name) bad('start.name');
  if (!Array.isArray(seq.steps) || !seq.steps.length) bad('steps');
  seq.steps.forEach((step, n) => {
    if (step.n !== n) bad(`steps[${n}].n`);
    if (!isInt(step.year)) bad(`steps[${n}].year`);
    if (step.kind === 'ROW') { if (typeof step.key !== 'string' || !step.key) bad(`steps[${n}].key`); }
    else if (step.kind === 'BUTTON') { if (!isInt(step.index) || step.index < 0 || typeof step.label !== 'string') bad(`steps[${n}].button`); }
    // Phase 2a jersey case only (replayed as v2, not v1): the jersey dialog result and the board-number change.
    else if (step.kind === 'JERSEY' || step.kind === 'BOARD') { if (typeof step.value !== 'string' || !/^(\d+|-)$/.test(step.value) || (step.kind === 'BOARD' && step.value === '-')) bad(`steps[${n}].value`); }
    else bad(`steps[${n}].kind`);
  });
  return seq;
}

// Phase 2a: the product's own record (docs/src/engine/choice-recorder.js), schema 2, compact step strings.
export function validateProductSequence(seq, {stepPattern}) {
  const bad = reason => { throw new ReplayError('REPLAY_SEQUENCE_INVALID', {reason}); };
  if (!seq || seq.format !== SEQUENCE_FORMAT) bad('format');
  if (seq.schemaVersion !== 2) bad('schemaVersion');
  if (seq.invalid) bad('recorder marked the sequence invalid');
  if (typeof seq.gameVersion !== 'string' || !seq.gameVersion) bad('gameVersion');
  const start = seq.start || {};
  if (typeof start.seed !== 'string' || !start.seed) bad('start.seed');
  if (!POSITIONS.includes(start.pos)) bad('start.pos');
  if (typeof start.name !== 'string' || !start.name) bad('start.name');
  if (seq.from?.kind !== 'START') bad('from');
  if (!Array.isArray(seq.steps) || !seq.steps.length) bad('steps');
  seq.steps.forEach((step, n) => { if (typeof step !== 'string' || !stepPattern.test(step)) bad(`steps[${n}]`); });
  return seq;
}

// First differing JSON path between two plain-data values, or null when equal.
export function firstDifference(a, b, at = '$') {
  if (Object.is(a, b)) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return at;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (!(k in a) || !(k in b)) return `${at}.${k}`;
    const d = firstDifference(a[k], b[k], `${at}.${k}`);
    if (d) return d;
  }
  return null;
}

// Appended to game.js after instrumentRng(). Reads module-private S/careerRng/flowHooks like retirement-hof-pilot.mjs.
// record(): balanced-stay choices (same chain as the pilot), logging ROW {key} or BUTTON {index,label} per action.
// replay(step): performs exactly the recorded action; never chooses by strategy.
export const pageHook = `
window.__qr={steps:[],checkpoints:[],draws:[],lastYear:null,before:null,probe:0,jersey:false,jx:0,entryYear:null,
 cp(){if(S&&S.year!==this.lastYear){this.lastYear=S.year;this.checkpoints.push({year:S.year,rngState:S.rngState,draws:window.__rngCalls||0});}},
 screen(){const act=document.querySelector('#act');return {rows:[...act.querySelectorAll('.abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons:[...act.querySelectorAll('button')]};},
 blocked(){if(S.done)return 'done';if(document.querySelector('dialog[open]'))return 'dialog';return null;},
 // Jersey case (phase 2a): entry prompt -> 背番号を選ぶ -> cancel -> 背番号を選ぶ -> another number; a later year -> board number
 // -> another number. Returns 'waiting' after a dialog result so the next batch starts after the product's .then().
 jerseyStep(){
  const d=document.querySelector('dialog[open]'),push=(kind,value)=>{this.steps.push({n:this.steps.length,year:S.year,kind,value});};
  if(d?.id==='jersey-dialog'){
   const select=d.querySelector('#jersey-select');
   if(this.jx===1){push('JERSEY','-');d.querySelector('#jersey-cancel').click();this.jx=2;return 'waiting';}
   if(this.jx===3||this.jx===5){const v=[...select.options].map(o=>o.value).find(v=>v!==select.value);select.value=v;push(this.jx===3?'JERSEY':'BOARD',v);d.querySelector('#jersey-ok').click();this.jx++;return 'waiting';}
   return null;
  }
  if(d)return null;
  if(this.jx===4&&S.year>this.entryYear){const opener=document.querySelector('#board-number');if(opener&&!opener.disabled){this.cp();opener.click();this.jx=5;return 'action';}}
  const pick=(this.jx===0||this.jx===2)&&[...document.querySelectorAll('#act button')].find(e=>!e.disabled&&e.innerText.trim()==='背番号を選ぶ');
  if(pick){const buttons=this.screen().buttons;this.cp();this.steps.push({n:this.steps.length,year:S.year,kind:'BUTTON',index:buttons.indexOf(pick),option:this.option(pick),label:pick.innerText.trim()});if(this.jx===2)this.entryYear=S.year;this.jx++;pick.click();return 'action';}
  return null;
 },
 // Index of the button among the current choice view's options (the product's c<index>); -1 outside a choice view.
 option(button){const view=choiceViews.get(S);return view?.kind==='CHOICE'?view.buttons.indexOf(button):-1;},
 record(){
  if(this.jersey&&!S.done){const j=this.jerseyStep();if(j)return j;}
  const b0=this.blocked();if(b0)return b0;
  const {rows,buttons}=this.screen(),usable=buttons.filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.innerText));
  rows.sort((a,b)=>parseInt(a.querySelector('.val').textContent)-parseInt(b.querySelector('.val').textContent));
  const undo=buttons.find(e=>!e.disabled&&/元に戻す/.test(e.innerText)),reset=buttons.find(e=>!e.disabled&&/すべてリセット/.test(e.innerText));
  // Reset first, then undo: an undo before a reset in the same panel would be erased by it (equivalent when unrecorded).
  const probe=this.probe===1&&reset?(this.probe=2,reset):this.probe===3&&undo?(this.probe=4,undo):null;
  const pick=probe||rows[0]||usable.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.innerText))||usable.find(e=>/現在の球団に残留|権利を行使せず残留|宣言残留/.test(e.innerText))
   ||usable.find(e=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(e.innerText))||usable.find(e=>!/現役引退|引退を選択|現役を退く/.test(e.innerText))||usable[0];
  if(!pick)return 'waiting';
  if(pick.classList.contains('abrow')&&(this.probe===0||this.probe===2))this.probe++;
  this.cp();
  const n=this.steps.length;
  this.steps.push(pick.classList.contains('abrow')?{n,year:S.year,kind:'ROW',key:pick.dataset.abilityKey}:{n,year:S.year,kind:'BUTTON',index:buttons.indexOf(pick),option:this.option(pick),label:pick.innerText.trim()});
  pick.click();return S.done?'done':'action';
 },
 replay(step){
  const b0=this.blocked();if(b0)return {status:b0};
  const {rows,buttons}=this.screen();
  if(!rows.length&&!buttons.some(e=>!e.disabled))return {status:'waiting',actual:{year:S.year}};
  const target=step.kind==='ROW'?rows.find(e=>e.dataset.abilityKey===step.key):buttons[step.index];
  const ok=S.year===step.year&&target&&!target.disabled&&(step.kind==='ROW'||target.innerText.trim()===step.label);
  if(!ok)return {status:'mismatch',actual:{year:S.year,rows:rows.map(e=>e.dataset.abilityKey),buttons:buttons.map(e=>(e.disabled?'[disabled] ':'')+e.innerText.trim())}};
  this.cp();target.click();return {status:S.done?'done':'action'};
 },
 replay2(step){
  if(S.done)return {status:'done'};
  const dlg=document.querySelector('dialog[open]'),act=document.querySelector('#act'),kind=step[0];
  const miss=()=>({status:'mismatch',actual:{year:S.year,dialog:dlg?.id||null,view:choiceViews.get(S)?.kind||null,buttons:[...act.querySelectorAll('button')].map(e=>(e.disabled?'[disabled] ':'')+e.innerText.trim())}});
  if(kind==='j'||kind==='n'){
   let d=dlg;
   if(kind==='n'){if(d)return miss();const opener=document.querySelector('#board-number');if(!opener||opener.disabled)return miss();this.cp();opener.click();d=document.querySelector('dialog[open]');}
   if(d?.id!=='jersey-dialog')return kind==='j'?{status:'waiting'}:miss();
   const v=step.slice(1),select=d.querySelector('#jersey-select');
   if(v==='-'){d.querySelector('#jersey-cancel').click();return {status:'action'};}
   if(![...select.options].some(o=>o.value===v))return miss();
   select.value=v;d.querySelector('#jersey-ok').click();return {status:'action'};
  }
  if(dlg)return {status:'dialog'};
  let target=null;
  if(kind==='c'){const view=choiceViews.get(S);if(view?.kind==='CHOICE'&&view.year===S.year&&view.rendered&&!view.accepted)target=view.buttons[Number(step.slice(1))];}
  else if(kind==='r')target=act.querySelector('.abrow[data-ability-key="'+step.slice(2)+'"][aria-disabled="false"]');
  else{const label={u:/元に戻す/,x:/すべてリセット/}[kind],btm=[...act.querySelectorAll('#al-btm button')];target=kind==='a'?act.querySelector('#al-btm .btn.main'):btm.find(e=>label.test(e.innerText));}
  if(!target||target.disabled||!target.isConnected)return {...miss(),status:'waiting'};
  this.cp();target.click();return {status:S.done?'done':'action'};
 },
 get(){return {state:JSON.parse(JSON.stringify(S)),before:this.before,rngState:S.rngState,calls:window.__rngCalls||0,checkpoints:this.checkpoints,draws:this.draws,steps:this.steps,product:choiceRecorder.snapshot()};}
};
{const observe=careerRng.onDraw;careerRng.onDraw=v=>{if(observe)observe(v);window.__qr.draws.push(v);};}
flowHooks.endGame=function(outcome){window.__qr.before=JSON.parse(JSON.stringify(S));return endGame(outcome.reason);};
`;
