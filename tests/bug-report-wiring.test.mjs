import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
// Fixed pre-feature dev source: no gameplay/source baseline regeneration.
const baseline='7485423f3e4e60d9c261386e7898c12cf3878b2f';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8').replaceAll('\r\n','\n');
const old=file=>execFileSync('git',['show',baseline+':'+file],{encoding:'utf8'}).replaceAll('\r\n','\n');
const getter="export function bugReportContext(){return {version:VERSION,seed:typeof S?.seed==='string'?S.seed:null};}\n\n";
const game=read('docs/src/engine/game.js');assert.equal(game.split(getter).length,2);assert.equal(game.replace(getter,''),old('docs/src/engine/game.js'),'only pure context getter added to game');
for(const file of ['.github/workflows/publish-site.yml','docs/src/engine/initial-state.js'])assert.equal(read(file),old(file),'existing publishing and game state unchanged');
const routes=JSON.parse(read('docs/_routes.json'));assert.deepEqual(routes,{version:1,include:['/api/bug-reports','/api/bug-reports/*'],exclude:[]});
const client=read('docs/src/ui/bug-report.js');assert.doesNotMatch(client,/localStorage|sessionStorage|location\.|Math\.random|\.screenName/);assert.match(client,/reply|receipt/);
assert.match(read('docs/src/main.js'),/initializeBugReportDialog\(\{getContext:game\.bugReportContext\}\)/);
console.log('PASS fixed-baseline game/publishing source, read-only report wiring and routes');
