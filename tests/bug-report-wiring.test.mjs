import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
// Fixed pre-feature dev source: no gameplay/source baseline regeneration.
const baseline='7485423f3e4e60d9c261386e7898c12cf3878b2f';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8').replaceAll('\r\n','\n');
const old=file=>execFileSync('git',['show',baseline+':'+file],{encoding:'utf8'}).replaceAll('\r\n','\n');
const getter="export function bugReportContext(){return {version:VERSION,seed:typeof S?.seed==='string'?S.seed:null};}\n\n";
// QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9, user decision 2026-12-13): the approved choice-recorder wiring in
// game.js, each reverted by exact text exactly once before the strict compare (no other game.js change is allowed).
const QA_REPLAY_2A=[
  ["import { ChoiceRecorder } from './choice-recorder.js';\n",''],
  ['const choiceRecorder=new ChoiceRecorder({gameVersion:VERSION});\n',''],
  ['new ChoicePrompt({getState:()=>S,recordInput:step=>choiceRecorder.record(step),','new ChoicePrompt({getState:()=>S,'],
  ['new PlayerAbility({getState:()=>S,recordInput:step=>choiceRecorder.record(step),','new PlayerAbility({getState:()=>S,'],
  ['new JerseyFlow({getState:()=>S,recordInput:step=>choiceRecorder.record(step),quietInput:action=>choiceRecorder.quiet(action),','new JerseyFlow({getState:()=>S,'],
  ['new CareerEntry({getState:()=>S,startRecording:start=>choiceRecorder.start(start),resumeRecording:from=>choiceRecorder.resume(from),','new CareerEntry({getState:()=>S,'],
];
// QA-REPLAY-01 phase 2d (tasks/QA_REPLAY_PLAN.md §11, user approval 2026-12-19): the year-start save reads the choice
// sequence, and the restore hands the saved one to careerEntry.resume.
const QA_REPLAY_2D=[
  ['gameView.captureYearHistory(state.year),()=>choiceRecorder.snapshot())','gameView.captureYearHistory(state.year))'],
  ['careerEntry.resume(candidate,envelope.yearHistory??[],envelope.choiceSequence??null);','careerEntry.resume(candidate,envelope.yearHistory??[]);'],
];
const game=[...QA_REPLAY_2A,...QA_REPLAY_2D].reduce((text,[from,to])=>{assert.equal(text.split(from).length,2,'approved QA-REPLAY edit once: '+from.slice(0,40));return text.replace(from,()=>to);},read('docs/src/engine/game.js'));assert.equal(game.split(getter).length,2);assert.equal(game.replace(getter,''),old('docs/src/engine/game.js'),'only pure context getter (and the approved QA-REPLAY 2a/2d wiring) added to game');
for(const file of ['.github/workflows/publish-site.yml','docs/src/engine/initial-state.js'])assert.equal(read(file),old(file),'existing publishing and game state unchanged');
const routes=JSON.parse(read('docs/_routes.json'));assert.deepEqual(routes,{version:1,include:['/api/bug-reports','/api/bug-reports/*'],exclude:[]});
const client=read('docs/src/ui/bug-report.js');assert.doesNotMatch(client,/localStorage|sessionStorage|location\.|Math\.random|\.screenName/);assert.match(client,/reply|receipt/);
assert.match(read('docs/src/main.js'),/initializeBugReportDialog\(\{getContext:game\.bugReportContext\}\)/);
console.log('PASS fixed-baseline game/publishing source, read-only report wiring and routes');
