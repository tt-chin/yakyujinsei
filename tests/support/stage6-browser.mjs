import {allocationComparisonHook} from './allocation-comparison.mjs';
import {observeBrowserOperation,configureBrowserProgress,browserProgress} from '../../tools/test-support/browser-progress.mjs';
import assert from 'node:assert/strict';
import {withCareerSessionAccess} from './career-session-access.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {injectOverlayHook} from './overlay-hook.mjs';

export const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
export const root=fileURLToPath(new URL('../../',import.meta.url));
export const clone=x=>JSON.parse(JSON.stringify(x));
// Test-only response instrumentation. No served game file is edited on disk.
const hook=`
const s6clone=x=>JSON.parse(JSON.stringify(x));
let s6rng=[],s6steps=[],s6done=0,s6moves=0;
const s6R=R;R=()=>{const before=S.rngState,value=s6R();s6rng.push({before,after:S.rngState,value});return value;};
const s6allocDone=allocDone;allocDone=(t,d)=>{s6steps.push({kind:'confirm',touched:s6clone(t),isDice:d,state:s6clone(S)});return s6allocDone(t,d);};
window.__stage6={
 get:()=>({state:s6clone(S),rng:s6clone(s6rng),allocation:window.__s6allocation?.(),steps:s6clone(s6steps),done:s6done,moves:s6moves,generation:__cs.choiceGeneration,token:__cs.activeChoiceToken&&{generation:__cs.activeChoiceToken.generation,running:__cs.activeChoiceToken.running},queue:__cs.stepQ.map(f=>f.name),dom:$('act').outerHTML,listeners:[...$('act').querySelectorAll('.abrow,button')].map(e=>({key:e.dataset.abilityKey,label:e.textContent,onclick:typeof e.onclick==='function',onkeydown:typeof e.onkeydown==='function',connected:e.isConnected,disabled:e.disabled??e.getAttribute('aria-disabled'),tabIndex:e.tabIndex}))}),
 fixture:v=>{actClear();S={rngState:0};seedInit(SEED);S=newState('第六階段検証',v.pos||'P');if(v.stage==='HS'){S.stage='HS';setSchool('HS');}else setAmateur(v.stage||'CORP');Object.assign(S,{age:v.age??25,year:2032,stageYr:1,lastD:0,rehab:0,pool:0,seasonFactor:1,skipMid:false,lastOverflow:0,dpos:v.pos==='IF'?'SS':null});for(const k of POS_AB[S.pos]){S.ab[k]=v.ability??40;S.pot[k]=v.potential??80;}S.carry=v.carry??{sta:0};if(v.key&&v.value!==undefined)S.ab[v.key]=v.value;S.traits={...(v.traits||{})};S.samePick=0;S.samePickKey=null;S.comboKey=null;S.samePickBonus=false;__cs.stepQ=[];__cs.seasonEndContext=null;__cs.pendingOffseasonSalary=null;window.__s6allocation=null;s6rng=[];s6steps=[];s6done=0;s6moves=0;board(0);},
 alloc:mode=>allocUI(mode,'第六階段・能力配分',()=>{s6done++;choose('次の操作',[{t:'次へ',f:()=>{s6steps.push({kind:'next'});}}]);}),
 cost:k=>abCost(k),pre:()=>phasePre(),end:()=>phaseEnd(),corpSeason:()=>amateurSeason(),fixtureYear:y=>{S.year=y;},
 corpChoice:()=>choose('年度決算検証',[{t:'年度決算',f:()=>phaseEnd()}]),
 corpEvent:()=>{const ev=EVENT_CATALOG.events.find(e=>eventEligible(e,S)&&e.category==='endorsement');const pending=beginEvent(S,ev);return applyEvent(S,ev,'bold',{chance:()=>true,pick:a=>a[0],abilityKeys:POS_AB[S.pos],occurrenceID:pending.eventOccurrenceID});},
 corpFault:point=>{const originalSalary=salaryFor,originalCard=card;try{if(point==='before-payment')salaryFor=(...args)=>{if(args[0]==='CORP')throw Error('STAGE7_CORP_FAULT');return originalSalary(...args);};else card=(...args)=>{if(args[1]==='社会人給与')throw Error('STAGE7_CORP_FAULT');return originalCard(...args);};try{phaseEnd();return null;}catch(e){return e.message;}}finally{salaryFor=originalSalary;card=originalCard;}},
 payNext:()=>{const saved=movement;movement=()=>s6moves++;try{S.pool=0;phaseEnd();}finally{movement=saved;}},
 quietEnd:()=>{const move=movement;movement=()=>s6moves++;try{phaseEnd();}finally{movement=move;}},
 offer:(fault)=>{const candidate=salaryCandidate({sourceLevel:S.lv,targetLevel:'NPB2',rating:0,contractMult:1});const team=listByOrg('NPB')[0].teamId;const fixed=fixedContract,originalCard=card;let injected=false;choose('契約検証',[{t:'契約を受諾',f:()=>{if(fault&&!injected){if(fault==='post-payment')card=(...args)=>{if(args[1]==='契約'){injected=true;throw Error('STAGE6_FAULT_INJECTION');}return originalCard(...args);};else if(fault==='validation')fixedContract=input=>{injected=true;try{return fixed({...input,incentive:{notCloneable:()=>{}}});}catch(error){throw Error('STAGE6_FAULT_INJECTION',{cause:error});}};else fixedContract=()=>{injected=true;throw Error('STAGE6_FAULT_INJECTION');};}try{signTo('NPB','NPB2',team,1,1,'NEW_CONTRACT',{candidate,annualSalary:6000000,contractType:'ROOKIE',signingBonus:50000000,signingTerms:{signingBonus:50000000,signingBonusType:'NPB_DRAFT',developmentStipend:0}});choose('契約後',[{t:'次年度へ',f:()=>advance()}]);}finally{fixedContract=fixed;card=originalCard;}}}]);},
 normalizedCarry:()=>{const normalized={};for(const k of POS_AB[S.pos])normalized[k]=S.carry?.[k]||0;return normalized;},
 serialize:()=>JSON.stringify(S)
};`;
// Phase 17 moved allocUI into player-ability.js; older game.js sources still carry the panel.
const allocationProbe=indent=>`\n${indent}window.__s6allocation=()=>({pool,idx,dice:dice&&dice.slice(),hist:JSON.parse(JSON.stringify(hist)),touchedKeys:{...touchedKeys},remaining:remaining(),start:JSON.parse(JSON.stringify(sessionStart))});`;
export function instrument(source){
  const marker='  const touchedKeys={};';assert.ok(source.split(marker).length<=2);
  source=source.replace(marker,marker+allocationProbe('  '));
  source=withCareerSessionAccess(source);
  return injectOverlayHook(source,hook+allocationComparisonHook);
}
export function instrumentAbility(source){
  const marker='    const touchedKeys={};';assert.equal(source.split(marker).length,2);
  return source.replace(marker,marker+allocationProbe('    '));
}
// Historical game-only controls must load their matching removed palette API.
// This is page-local routing, never a production shim or a baseline replacement.
export async function routeHistoricalShareTheme(page,ref){
  assert.match(ref,/^[0-9a-f]{40}$/,'historical share theme requires the exact baseline SHA');
  const body=execFileSync('git',['show',ref+':docs/src/ui/share-theme.js'],{cwd:root,encoding:'utf8',maxBuffer:20e6,stdio:['ignore','pipe','pipe']});
  await page.route('**/src/ui/share-theme.js',route=>route.fulfill({body,contentType:'text/javascript; charset=utf-8'}));
}

export async function harness(name){
  const output=path.resolve(arg('output')||path.join(os.tmpdir(),name));await mkdir(output,{recursive:true});configureBrowserProgress(output);
  const preview=arg('preview'),canonical=x=>x.replace(/\r\n/g,'\n');let verifiedAssets=0;
  if(preview){for(const file of execFileSync('git',['ls-files','docs'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(f=>/\.(html|js|css)$/.test(f))){const response=await fetch(new URL(file.slice(5),preview.endsWith('/')?preview:preview+'/'),{cache:'no-store'});assert.equal(response.status,200,file);assert.equal(canonical(await response.text()),canonical(await readFile(path.join(root,file),'utf8')),'Preview asset mismatch: '+file);verifiedAssets++;}console.log('Preview verified assets: '+verifiedAssets);}
  const server=createServer(async(req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';assert.ok(!rel.split('/').includes('..'));let body=await readFile(path.join(root,'docs',rel));if(rel==='src/engine/game.js')body=instrument(body.toString());if(rel==='src/engine/player-ability.js')body=instrumentAbility(body.toString());res.setHeader('Content-Type',rel.endsWith('.js')?'text/javascript':rel.endsWith('.css')?'text/css':'text/html');res.end(body);}catch(e){res.statusCode=404;res.end(String(e));}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  try{const {chromium}=createRequire(import.meta.url)(arg('playwright')||process.env.PLAYWRIGHT_MODULE||'playwright');browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});}catch(e){server.close();throw e;}
  const records=[],errors=[];
  const get=p=>p.evaluate(()=>window.__stage6.get());
  const save=async(id,data)=>writeFile(path.join(output,id+'.json'),JSON.stringify(data,null,2));
  async function page(width=1280,pos='P',seed='stage6-'+pos,{beforeLoad,historical=false}={}){const p=await observeBrowserOperation('page.create '+seed,()=>browser.newPage({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500}));if(preview)await p.route('**/src/engine/game.js',async route=>{const response=await route.fetch(),body=await response.text();assert.equal(canonical(body),canonical(await readFile(path.join(root,'docs/src/engine/game.js'),'utf8')),'Preview game changed during test');await route.fulfill({response,body:instrument(body)});});if(preview)await p.route('**/src/engine/player-ability.js',async route=>{const response=await route.fetch(),body=await response.text();assert.equal(canonical(body),canonical(await readFile(path.join(root,'docs/src/engine/player-ability.js'),'utf8')),'Preview ability changed during test');await route.fulfill({response,body:instrumentAbility(body)});});p.on('pageerror',e=>errors.push({type:'pageerror',message:e.message}));p.on('console',m=>{if(m.type()==='error')errors.push({type:'console',message:m.text()});});p.on('response',r=>{if(r.status()>=400&&/\.(js|css)(\?|$)/.test(r.url()))errors.push({type:'asset',message:r.status()+' '+r.url()});});// Historical game-only fixtures retain the exact pre-save bootstrap they used before this feature.
    if(historical){const bootstrap=execFileSync('git',['show','1a74e71954c4a0f1fbf311f3a6796e3ca7e0329b:docs/src/main.js'],{cwd:root,encoding:'utf8'});await p.route('**/src/main.js',route=>route.fulfill({body:bootstrap,contentType:'text/javascript'}));}
    if(beforeLoad)await beforeLoad(p);
    await observeBrowserOperation('page.goto '+seed,()=>p.goto((preview||'http://127.0.0.1:'+server.address().port)+'/?seed='+seed));await observeBrowserOperation('page.ready '+seed,()=>p.waitForFunction(()=>!document.querySelector('#btn-start').disabled));await p.locator('#seg-pos [data-v="'+pos+'"]').click();
      // Fixed regression input: preserve the former role-specific name on both historical/current paths.
      if(!(await p.locator('#in-name').inputValue()).trim())await p.locator('#in-name').fill({P:'投山翔太',C:'強肩剛',IF:'守田巧',OF:'走川隼人'}[pos]);
      await observeBrowserOperation('page.start '+seed,()=>p.locator('#btn-start').click());return p;}
  async function test(id,input,action){const entry={id,input,status:'PASS',snapshots:[]};const start=Date.now();try{await observeBrowserOperation(name+'/'+id,()=>action(entry));}catch(e){entry.status='FAIL';entry.error=e.stack;}entry.seconds=(Date.now()-start)/1000;records.push(entry);await save(id,entry);console.log(entry.status+' '+id+(entry.error?' '+entry.error.split('\n')[0]:''));}
  async function finish(){const summary={browserProgress:browserProgress(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),version:(await readFile(path.join(root,'docs/src/config.js'),'utf8')).match(/VERSION\s*=\s*['"]([^'"]+)/)[1],browser:browser.version(),node:process.version,platform:process.platform,pass:records.filter(r=>r.status==='PASS').length,fail:records.filter(r=>r.status==='FAIL').length,errors,records:records.map(({id,input,status,error,classification,seconds})=>({id,input,status,error,classification,seconds}))};await save('summary',summary);console.log(JSON.stringify({...summary,records:undefined,output}));server.closeAllConnections();server.close();let timer;try{await Promise.race([browser.close(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('BROWSER_CLOSE_TIMEOUT')),15000))]);}catch(e){if(e.message==='BROWSER_CLOSE_TIMEOUT'&&!browser.isConnected()){summary.cleanupWarning='Disconnected browser profile cleanup timed out';console.warn(summary.cleanupWarning);}else throw e;}finally{clearTimeout(timer);}await save('summary',summary);return summary;}
  // QA-REPLAY-01 2b: the first uncaught error of a page load asks before opening the bug report. Fault tests press
  // キャンセル and go on; a later fault on the same page must show no prompt.
  const errorPrompted=new WeakSet();
  async function dismissErrorPrompt(p){
    if(errorPrompted.has(p)){await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,50)))));assert.equal(await p.locator('#confirmation-dialog[open]').count(),0,'one error prompt per page load');return;}
    await p.locator('#confirmation-dialog[open]').waitFor({timeout:5000});assert.equal(await p.locator('#confirmation-title').textContent(),'不具合報告','error prompt');
    await p.locator('#confirmation-cancel').click();await p.waitForFunction(()=>!document.querySelector('dialog[open]'));errorPrompted.add(p);
  }
  return{page,get,test,save,finish,errors,output,dismissErrorPrompt};
}
