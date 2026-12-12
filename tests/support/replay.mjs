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
    else bad(`steps[${n}].kind`);
  });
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
window.__qr={steps:[],checkpoints:[],draws:[],lastYear:null,before:null,
 cp(){if(S&&S.year!==this.lastYear){this.lastYear=S.year;this.checkpoints.push({year:S.year,rngState:S.rngState,draws:window.__rngCalls||0});}},
 screen(){const act=document.querySelector('#act');return {rows:[...act.querySelectorAll('.abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons:[...act.querySelectorAll('button')]};},
 blocked(){if(S.done)return 'done';if(document.querySelector('dialog[open]'))return 'dialog';return null;},
 record(){
  const b0=this.blocked();if(b0)return b0;
  const {rows,buttons}=this.screen(),usable=buttons.filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.innerText));
  rows.sort((a,b)=>parseInt(a.querySelector('.val').textContent)-parseInt(b.querySelector('.val').textContent));
  const pick=rows[0]||usable.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.innerText))||usable.find(e=>/現在の球団に残留|権利を行使せず残留|宣言残留/.test(e.innerText))
   ||usable.find(e=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(e.innerText))||usable.find(e=>!/現役引退|引退を選択|現役を退く/.test(e.innerText))||usable[0];
  if(!pick)return 'waiting';
  this.cp();
  const n=this.steps.length;
  this.steps.push(pick.classList.contains('abrow')?{n,year:S.year,kind:'ROW',key:pick.dataset.abilityKey}:{n,year:S.year,kind:'BUTTON',index:buttons.indexOf(pick),label:pick.innerText.trim()});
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
 get(){return {state:JSON.parse(JSON.stringify(S)),before:this.before,rngState:S.rngState,calls:window.__rngCalls||0,checkpoints:this.checkpoints,draws:this.draws,steps:this.steps};}
};
{const observe=careerRng.onDraw;careerRng.onDraw=v=>{if(observe)observe(v);window.__qr.draws.push(v);};}
flowHooks.endGame=function(outcome){window.__qr.before=JSON.parse(JSON.stringify(S));return endGame(outcome.reason);};
`;
