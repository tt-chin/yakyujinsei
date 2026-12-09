import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {inventory,nodeArgsFor} from '../scripts/test-manifest.mjs';
const entries=inventory(new URL('../',import.meta.url));
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length,'no duplicate test entries');
for(const e of entries.filter(e=>e.modes.includes('quick')))assert.ok(e.modes.includes('full')&&e.modes.includes('audit'));
for(const e of entries.filter(e=>e.modes.includes('full')))assert.ok(e.modes.includes('audit'));
for(const id of ['bug-act-01-02-e2e','draft-income-e2e','kbo-renewal-e2e','ui-redesign-allocation-e2e']){
  const entry=entries.find(e=>e.id===id);
  assert.deepEqual(entry.modes,['quick','full','audit'],id+' stays in all three profiles');
  assert.deepEqual(entry.quick,['--quick-representative'],id+' uses the representative cases in Quick');
  assert.deepEqual(entry.args??[],[],id+' retains the unfiltered default cases in Full and Audit');
  for(const arg of ['--quick-representativ','--quick-representative=false']){
    const result=spawnSync(process.execPath,[entry.file,arg],{encoding:'utf8',timeout:5000});
    assert.equal(result.status,1,id+' rejects '+arg);
    assert.match(result.stderr,/Invalid or duplicate test argument/);
  }
}
assert.deepEqual(entries.find(e=>e.id==='retirement-hof-test-support').modes,[]);
const integration=entries.find(e=>e.id==='event-integration.test');
assert.deepEqual(nodeArgsFor(integration,'darwin-arm64'),['--no-sparkplug'],'macOS arm64 runs event-integration without Sparkplug');
for(const key of ['linux-x64','darwin-x64','win32-x64'])assert.deepEqual(nodeArgsFor(integration,key),[],'no node flags on '+key);
assert.deepEqual(entries.filter(e=>e.nodeArgsByPlatform).map(e=>e.id),['event-integration.test'],'only event-integration carries node flags');
const dir=mkdtempSync(path.join(os.tmpdir(),'runner-contract-'));
function run(name,args){
  const out=path.join(dir,name),r=spawnSync(process.execPath,['scripts/test.mjs','quick',...args,'--output='+out],{encoding:'utf8'});
  assert.notEqual(r.status,0,r.stdout+r.stderr);
  return JSON.parse(readFileSync(path.join(out,'summary.json'),'utf8'));
}
const failed=run('failure',['--only=choice-action.test','--self-test-failure']);
assert.equal(failed.counts.FAIL,1);assert.equal(failed.results.at(-1).exitCode,17);assert.equal(failed.results[0].status,'PASS');
const missing=run('missing',['--only=event-fix-e2e','--playwright='+path.join(dir,'does-not-exist')]);
assert.equal(missing.counts.BLOCKED,1);assert.equal(missing.counts.PASS,0);
for(const k of ['tmpOutputs','startedAtMs','endedAtMs'])assert.ok(!(k in missing.results[0]),'a BLOCKED entry has no '+k);
const cacheOut=path.join(dir,'reused');
const cached=spawnSync(process.execPath,['scripts/test.mjs','quick','--only=choice-action.test','--reuse='+path.join(dir,'failure','summary.json'),'--output='+cacheOut],{encoding:'utf8'});
assert.equal(cached.status,0,cached.stdout+cached.stderr);
const cacheReport=JSON.parse(readFileSync(path.join(cacheOut,'summary.json'),'utf8'));
assert.equal(cacheReport.executed,0);assert.equal(cacheReport.reused,1);assert.equal(cacheReport.counts.PASS,1);
assert.ok(Array.isArray(failed.results[0].tmpOutputs),'executed entries record tmpOutputs');
for(const k of ['tmpOutputs','startedAtMs','endedAtMs'])assert.ok(!(k in cacheReport.results[0]),'a reused result drops the source '+k);
assert.ok(Number.isSafeInteger(failed.results[0].startedAtMs),'the reuse source carried a time window');
const tmpOut=path.join(dir,'tmp-outputs'),tmpRun=spawnSync(process.execPath,['scripts/test.mjs','quick','--only=choice-action.test','--self-test-tmp-outputs','--output='+tmpOut],{encoding:'utf8'});
assert.equal(tmpRun.status,0,tmpRun.stdout+tmpRun.stderr);
const tmpResults=JSON.parse(readFileSync(path.join(tmpOut,'summary.json'),'utf8')).results,tmpOf=id=>tmpResults.find(r=>r.id===id);
assert.deepEqual(tmpOf('runner-tmp-new-dir').tmpOutputs,['aa','runner-self-test','zz'],'new top-level tmp names are recorded, sorted (created as runner-self-test, zz, aa)');
assert.deepEqual(tmpOf('runner-tmp-existing-dir').tmpOutputs,[],'writing into an existing tmp directory is not recorded: [] does not mean no originals');
assert.ok(existsSync(path.join(tmpOut,'tmp','runner-self-test','b.txt')),'the second entry did write into the existing directory');
for(const r of tmpResults)assert.ok(Number.isSafeInteger(r.startedAtMs)&&Number.isSafeInteger(r.endedAtMs)&&r.startedAtMs<=r.endedAtMs,'executed entries record a time window: '+r.id);
for(let i=1;i<tmpResults.length;i++)assert.ok(tmpResults[i-1].endedAtMs<=tmpResults[i].startedAtMs,'entry windows are sequential, not overlapping');
const written=statSync(path.join(tmpOut,'tmp','runner-self-test','b.txt')).mtimeMs,second=tmpOf('runner-tmp-existing-dir');
assert.ok(written<=second.endedAtMs&&written>=tmpOf('runner-tmp-new-dir').endedAtMs,'a file written by an entry has an mtime inside that entry window');
const listed=spawnSync(process.execPath,['scripts/test.mjs','list'],{encoding:'utf8'});
assert.equal(listed.status,0,listed.stderr);
assert.ok(listed.stdout.includes('\n  '+['node',...nodeArgsFor(integration),integration.file].join(' ')+' \n'),'list shows the platform node flags');
const flagged=spawnSync(process.execPath,['scripts/test.mjs','quick','--only=event-integration.test','--output='+path.join(dir,'flagged')],{encoding:'utf8'});
assert.equal(flagged.status,0,flagged.stdout+flagged.stderr);
const flaggedResult=JSON.parse(readFileSync(path.join(dir,'flagged','summary.json'),'utf8')).results.find(r=>r.id==='event-integration.test');
assert.equal(flaggedResult.status,'PASS');
assert.deepEqual(flaggedResult.command,[process.execPath,...nodeArgsFor(integration),integration.file],'the executed command carries the platform node flags before the file');
console.log('PASS runner: unique inventory, profile supersets, darwin-arm64-only --no-sparkplug in list and executed command, exit 17 propagation, missing Playwright BLOCKED/nonzero, exact-source/command/log reuse, per-entry tmpOutputs and startedAtMs/endedAtMs windows (absent on BLOCKED and reused results)');
