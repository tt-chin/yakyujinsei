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
// UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md, user approval 2026-12-20): each record writes the progress entry, retirement
// removes it, the title confirmations say whether 続きから resumes here, and the restore replays the saved steps. Reverted
// first, since the recorder line then returns to its phase 2a form.
const UX_MOBILE_I2=[
  ["import { ChoiceReplay } from './choice-replay.js';\n",''],
  ['new ChoiceRecorder({gameVersion:VERSION,onRecord:()=>browserSave?.recordProgress(choiceRecorder.snapshot())});','new ChoiceRecorder({gameVersion:VERSION});'],
  ['gameView.careerReview?.finish();browserSave?.endProgress();}','gameView.careerReview?.finish();}'],
  ["message:browserSave?.resumesMidYear()?RESUME_HERE_MESSAGE:'タイトルに戻りますか？","message:'タイトルに戻りますか？"],
  ["// UX-MOBILE-01 I-2: when the steps are being saved, returning to the title loses nothing.\nconst RESUME_HERE_MESSAGE='タイトルに戻りますか？セーブデータは残り、「続きから」で今の場面から再開できます。';\n",''],
  ["message:browserSave?.resumesMidYear()?RESUME_HERE_MESSAGE:'このタブの","message:'このタブの"],
  [" const choiceReplay=new ChoiceReplay({getState:()=>S,choiceViews,readSequence:()=>choiceRecorder.snapshot()});\n",''],
  ['new BrowserSaveController({gameVersion:VERSION,replay:steps=>choiceReplay.play(steps),notify:show,','new BrowserSaveController({notify:show,'],
];
// QA-REPLAY-01 phase 2c (tasks/QA_REPLAY_PLAN.md §12, user approval 2026-12-23): the report context also offers the choice
// record. Reverted first, so the phase 2a import and the original getter are compared in their own form.
const QA_REPLAY_2C=[
  ["import { ChoiceRecorder, reportChoiceSequence } from './choice-recorder.js';","import { ChoiceRecorder } from './choice-recorder.js';"],
  ['S.seed:null,choices:S?reportChoiceSequence(choiceRecorder.snapshot()):null};}','S.seed:null};}'],
];
const game=[...QA_REPLAY_2C,...UX_MOBILE_I2,...QA_REPLAY_2A,...QA_REPLAY_2D].reduce((text,[from,to])=>{assert.equal(text.split(from).length,2,'approved QA-REPLAY/I-2 edit once: '+from.slice(0,40));return text.replace(from,()=>to);},read('docs/src/engine/game.js'));assert.equal(game.split(getter).length,2);assert.equal(game.replace(getter,''),old('docs/src/engine/game.js'),'only pure context getter (and the approved QA-REPLAY 2a/2c/2d and I-2 wiring) added to game');
for(const file of ['.github/workflows/publish-site.yml','docs/src/engine/initial-state.js'])assert.equal(read(file),old(file),'existing publishing and game state unchanged');
const routes=JSON.parse(read('docs/_routes.json'));assert.deepEqual(routes,{version:1,include:['/api/bug-reports','/api/bug-reports/*'],exclude:[]});
const client=read('docs/src/ui/bug-report.js');assert.doesNotMatch(client,/localStorage|sessionStorage|location\.|Math\.random|\.screenName/);assert.match(client,/reply|receipt/);
assert.match(read('docs/src/main.js'),/initializeBugReportDialog\(\{getContext:game\.bugReportContext\}\)/);
console.log('PASS fixed-baseline game/publishing source, read-only report wiring and routes');
