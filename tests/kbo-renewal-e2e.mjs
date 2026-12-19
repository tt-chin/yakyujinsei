import {useRepresentativeCases} from './support/representative-test-args.mjs';
import {projectVerifiedNpbRecords,projectVerifiedNpbRegistration} from './support/npb-registration-comparison.mjs';
import assert from 'node:assert/strict';
import {assertChampionmakerCareer} from '../tools/development-b/championmaker-comparison.mjs';
import {assertSameCareer} from './support/first-difference.mjs';
import {withoutTelegraph} from './support/telegraph-projection.mjs';
// NPB-OFFER-WINDOW-01 / MLB-POSTING-DESIGN-01 (approved A1/A3): a natural career may reach a new NPB1 season-end choice
// (e.g. an overseas returnee's control year); its team draw shifts every later RNG value. The first such step that the
// baseline does not share bounds the strict prefix comparison; a baseline season-end choice of the same year at that step
// (even with another label or team) is shared.
import {seasonEndOpening} from './support/first-difference.mjs';
// seasonEndOpening (support/first-difference.mjs) reads rows shaped {action,beforeState:{year,lv}}.
const seasonEndRows=records=>records.map(r=>({action:r.action,beforeState:{year:r.year,lv:r.level}}));
const seasonEndChoiceStep=(current,old)=>{const t=seasonEndOpening(seasonEndRows(old),seasonEndRows(current));return t===null?-1:t+1;};
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
const representative=useRepresentativeCases({flags:['--quick'],values:['--baseline','--preview','--channel']});
const root=fileURLToPath(new URL('../',import.meta.url));
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const baseline=arg('baseline')||'f3efb0ad80984422b5a42d9f86c04127f9404952';
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const hook=`
function applyKboForeignPackageCap(input){
 const record={input:{signingBonus:0,postingFee:0,incentiveRate:.07,...input},candidate:window.__kboCandidate,year:S.year,level:S.lv,currentSalary:S.currentSalary,contract:JSON.parse(JSON.stringify(S.ct)),calls:window.__rngCalls||0,rngState:S.rngState};
 record.packageCap=input.isRenewal?Math.min(300000000,Math.max(150000000,input.previousPackage*1.2)):150000000;
 try{const result=originalApplyKboForeignPackageCap(input);window.__kboCaps.push({...record,result});return result;}catch(error){window.__kboFailure??={...record,code:error.message};throw error;}
}
window.__kboCaps=[];
window.__kboTest={get:()=>({state:JSON.parse(JSON.stringify(S)),calls:window.__rngCalls||0,failure:window.__kboFailure||null,caps:window.__kboCaps}),
 fixture:()=>{actClear();S=newState('契約検証','IF');Object.assign(S,{year:2049,age:39,stage:'PRO',org:'KBO',lv:'KBO1',orgTeamId:'KBO_GWANGJU_TIGERS',currentSalary:168210000,contractSequence:9,marketInjury:'HEALTHY',lastD:-5.75,serviceTime:{KBO:8},ab:{sta:45,con:45,pow:45,spd:45,eye:45,rng:45,fld:45,arm:45},dpos:'DH',seasonFactor:1});S.ct=createContract({contractId:'KBO-FIXTURE',org:'KBO',teamId:S.orgTeamId,signedYear:2048,startYear:2049,years:1,annualSalary:S.currentSalary,incentive:createIncentiveTerms({org:'KBO',annualSalary:S.currentSalary})});S.ct=markSalaryPaid(S.ct,2049).contract;__cs.pendingOffseasonSalary=null;window.__fixtureAdv=0;const fixtureAdvance=()=>{finalizePendingOffseasonSalary();window.__fixtureAdv++;};if(typeof flowHooks!=='undefined')flowHooks.advance=fixtureAdvance;else advance=fixtureAdvance;choose('満了年度の降格',[{t:'KBO二軍へ降格',f:()=>{const from=S.lv;S.lv='KBO2';applyDemotionSalary(from,S.lv);fixtureAdvance();}}]);},
 cap:input=>originalApplyKboForeignPackageCap(input),
 noBid:()=>{S.faType='OVERSEAS';S.lastFaMarket={marketKey:'FA:'+S.year+':OVERSEAS',offers:[],marketRating:0,injuryStatus:'HEALTHY'};faMarket(50,0);},
 pay:()=>{S.year=2050;S.pool=0;movement=()=>{window.__fixtureMoves=(window.__fixtureMoves||0)+1;};phaseEnd();},adv:()=>window.__fixtureAdv};`;
const candidateAnchor="if(targetOrg==='KBO'){const cap=",candidateObserver="if(targetOrg==='KBO'){window.__kboCandidate={sourceLevel,targetLevel,rating,convertedRating,baseSalary,raw,contractMult,positionMult,transferType,previousSalary,cross,injury};const cap=";
function instrumentContract(source){assert.equal(source.split(candidateAnchor).length,2,'candidate observer anchor');return source.replace(candidateAnchor,candidateObserver);}
function instrument(source){
 source=instrumentRng(source.replace('applyKboForeignPackageCap }','applyKboForeignPackageCap as originalApplyKboForeignPackageCap }'),'__rngCalls')
  .replace(candidateAnchor,candidateObserver);
 source=withCareerSessionAccess(source);
 return injectOverlayHook(source,hook);
}
const cache=new Map(),server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),old=u.pathname.startsWith('/baseline/'),rel=decodeURIComponent(u.pathname).replace(/^\/(baseline\/)?/,'')||'index.html';if(rel.includes('..'))throw Error('path');if(old&&!cache.has(rel))cache.set(rel,execFileSync('git',['show',`${baseline}:docs/${rel}`],{cwd:root,maxBuffer:20e6}));let body=old?cache.get(rel):await readFile(path.join(root,'docs',rel));if(rel==='src/engine/game.js')body=instrument(body.toString());if(rel==='src/engine/career-contract.js')body=instrumentContract(body.toString());res.setHeader('Content-Type',rel.endsWith('.js')?'text/javascript; charset=utf-8':rel.endsWith('.css')?'text/css; charset=utf-8':rel.endsWith('.png')?'image/png':'text/html; charset=utf-8');res.end(body);}catch(error){res.statusCode=404;res.end(String(error));}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const local=`http://127.0.0.1:${server.address().port}`,target=arg('preview')||local,output=path.join(os.tmpdir(),'yakyujinsei-kbo-renewal');await mkdir(output,{recursive:true});
const channel=arg('browser')||arg('channel')||'chrome';
const browser=await chromium.launch({channel,headless:true}),started=Date.now(),errors=[];
console.log('Browser '+channel+' '+browser.version());
// Network-independent fonts on both the frozen and current pages; repository assets/errors stay checked.
async function localPage(options){const p=await browser.newPage(options);await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));return p;}
const wire=(p,list=errors)=>{p.on('pageerror',e=>list.push(e.message));p.on('console',m=>{if(m.type()==='error')list.push(m.text());});p.on('response',r=>{if(r.status()>=400&&/\.(js|css)(\?|$)/.test(r.url()))list.push(r.status()+' '+r.url());});};
async function start(p,url,pos){await p.goto(url);await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);await p.locator('#seg-pos [data-v="'+pos+'"]').click();
 // Fix the test input on historical/current/repeat runs; blank product names intentionally vary.
 await p.locator('#in-name').fill({P:'投山翔太',C:'強肩剛',IF:'守田巧',OF:'走川隼人'}[pos]);
 await p.locator('#btn-start').click();}
// Balanced IF negative route remains unchanged. Positive P historical controls
// select the real normal-pitching UI option; full-power differences have a dedicated suite.
function action(balanced){const act=document.querySelector('#act'),rows=[...act.querySelectorAll('.abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons=[...act.querySelectorAll('button:not([data-fa-sort])')].filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.innerText));if(balanced)rows.sort((a,b)=>{const priority=x=>['vel','ctl','brk','con','pow','eye','spd'].includes(x.dataset.abilityKey)?0:1;return priority(a)-priority(b)||parseInt(a.querySelector('.val').textContent)-parseInt(b.querySelector('.val').textContent);});return buttons.find(e=>e.innerText.trim().startsWith('通常投球'))||rows[0]||buttons.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.innerText))||buttons.find(e=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(e.innerText))||buttons[0];}
async function career(old,seed,pos,balanced){
 const p=await localPage(),runErrors=[];wire(p,runErrors);
 // Leave the balanced old-bug negative source untouched. Only unaffected
 // positive historical careers receive the approved birth-field oracle.
 if(old&&!balanced)await p.route('**/src/engine/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:withApprovedBirthSnapshot(await response.text())});});
 if(!old&&arg('preview'))await p.route('**/src/engine/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:instrument(await response.text())});});
 if(!old&&arg('preview'))await p.route('**/src/engine/career-contract.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:instrumentContract(await response.text())});});
 await start(p,(old?local+'/baseline/':target+'/')+'?seed='+seed,pos);
 const result=await p.evaluate(async({source,telegraph,balanced})=>{const choose=eval('('+source+')'),strip=eval('('+telegraph+')'),records=[],jersey=/^背番号 \S+ (で入団する|にする)$/;let jerseySkips=0,jerseyFinal=null;for(let i=0;i<2500;i++){const before=window.__kboTest.get();delete before.state.version;/* PLY-01: jerseyHistory is the only approved new state; its content is covered by jersey-policy.test and jersey-e2e. */jerseyFinal=before.state.jerseyHistory;delete before.state.jerseyHistory;delete before.state.potSum0;delete before.state.birthHighSchool;/* New birth metadata is independently validated by school-policy and smallschool-c-e2e; the historical KBO negative source remains untouched. *//* Only the approved 1.11.8 display snapshot is excluded; ranks/rewards/totals stay compared. */for(const r of Object.values(before.state.intlTraitResults||{}))delete r.personalStats;const bytes=new TextEncoder().encode(JSON.stringify({state:before.state,calls:before.calls}));const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');if(before.state.done)return{records,final:before,jerseySkips,jerseyFinal};const b=choose(balanced);if(!b)throw Error('NO_ACTION '+before.state.year+' '+before.state.lv);/* PLY-01 W8: the year-start number step is the only approved new action; skip it unrecorded so later steps align with the baseline. */if(jersey.test(b.innerText)){jerseySkips++;b.click();continue;}records.push({year:before.state.year,level:before.state.lv,action:strip(b,b.matches('.abrow')?b.querySelector('.abrow-info').innerText:b.innerText),calls:before.calls,rng:before.state.rngState,digest,state:before.state});b.click();if(window.__kboFailure)return{records,final:window.__kboTest.get(),jerseySkips,jerseyFinal};}throw Error('Career did not complete');},{source:action.toString(),telegraph:withoutTelegraph.toString(),balanced});
 result.errors=runErrors;assert.equal(new URL(p.url()).search,'?seed='+seed);await p.close();return result;
}
let failure;
try{
 if(arg('preview')){const p=await localPage();await p.goto(target);const files=execFileSync('git',['ls-files','docs'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).filter(f=>/\.(html|js|css)$/.test(f));for(const file of files){const text=await p.evaluate(async rel=>{const r=await fetch('./'+rel,{cache:'no-store'});if(!r.ok)throw Error(rel+' '+r.status);return r.text();},file.slice(5));assert.equal(text.replace(/\r\n/g,'\n'),(await readFile(path.join(root,file),'utf8')).replace(/\r\n/g,'\n'),file+' not latest');}console.log('Preview '+files.length+' assets match '+execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());await p.close();}
 let old;
 if(!representative){
  old=await career(true,'jp3-infielder-01','IF',true);assert.equal(old.final.failure.code,'KBO_PACKAGE_FLOOR_CAP_CONFLICT');assert.equal(old.final.failure.year,2049);assert.equal(old.final.failure.input.annualSalary,7_360_000);assert.equal(old.final.failure.input.levelMinimum,8_000_000);assert.equal(old.final.failure.packageCap,215_976_000);await writeFile(path.join(output,'first-failure.json'),JSON.stringify(old,null,2));console.log('Baseline first failure: '+JSON.stringify(old.final.failure));
  const current=await career(false,'jp3-infielder-01','IF',true),repeat=await career(false,'jp3-infielder-01','IF',true);assert.equal(current.final.failure,null);assert.equal(current.final.state.done,true);assertSameCareer(current,repeat,'same seed/strategy replay');assert.equal(old.jerseySkips,0,'baseline has no number step');assert.ok(current.jerseySkips>0,'current career reached a professional entry');const windowStep=seasonEndChoiceStep(current.records,old.records);assert.ok(windowStep>0&&windowStep<old.records.length,'balanced IF reaches an approved NPB1 season-end choice before the 2049 failure: '+windowStep);assertChampionmakerCareer(projectVerifiedNpbRecords(current.records.slice(0,windowStep),old.records.slice(0,windowStep)),old.records.slice(0,windowStep),'all state/actions/RNG before the approved season-end choice must match except independently verified championmaker fields');assert.deepEqual(current.errors,[]);await writeFile(path.join(output,'fixed-career.json'),JSON.stringify(current,null,2));console.log('Balanced IF: '+current.records.length+' actions, RNG '+current.final.calls+', retirement '+current.final.state.year+', '+windowStep+' prefix states/actions/RNG exact up to the approved season-end choice (baseline fails at step '+old.records.length+'); repeat exact');
  if(!process.argv.includes('--quick'))for(const [seed,pos]of [['yakyo-test-001','P'],['jp3-infielder-01','IF']]){const a=await career(true,seed,pos,false),b=await career(false,seed,pos,false);delete a.final.state.version;delete b.final.state.version;assert.equal(a.jerseySkips,0,seed+' baseline has no number step');const proReached=b.records.some(r=>r.state.stage==='PRO');assert.equal(b.jerseySkips>0,proReached,seed+' number step appears exactly when the career reaches a professional team');if(proReached)assert.ok(Array.isArray(b.jerseyFinal)&&b.jerseyFinal.length>0&&b.jerseyFinal.every(j=>typeof j.teamId==='string'&&Number.isInteger(j.year)&&typeof j.number==='string'),seed+' jerseyHistory shape');for(const o of [a,b]){delete o.jerseySkips;delete o.jerseyFinal;}assert.equal(a.final.failure,null);const step=seasonEndChoiceStep(b.records,a.records);if(step<0)assertChampionmakerCareer({...b,records:projectVerifiedNpbRecords(b.records,a.records),final:{...b.final,state:projectVerifiedNpbRegistration(b.final.state,a.final.state)}},a,seed+' unrelated state/actions/RNG');else assertChampionmakerCareer(projectVerifiedNpbRecords(b.records.slice(0,step),a.records.slice(0,step)),a.records.slice(0,step),seed+' unrelated state/actions/RNG before the approved season-end choice');assert.equal(b.final.state.done,true);assert.deepEqual(b.errors,[]);console.log(seed+'/'+pos+': '+(step<0?'full state/actions/RNG exact ':'state/actions/RNG exact up to the approved season-end choice at step '+step+', RNG ')+b.final.calls);}
 }
 for(const width of representative?[390]:[1280,320,390]){
  const p=await localPage({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});wire(p);
  if(arg('preview'))await p.route('**/src/engine/game.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:instrument(await r.text())});});
  if(arg('preview'))await p.route('**/src/engine/career-contract.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:instrumentContract(await r.text())});});
  await start(p,target+'/?seed=kbo-renewal-fixture','IF');if(old&&width===1280){const replay=await p.evaluate(input=>{const calls=window.__rngCalls||0,result=window.__kboTest.cap(input);return {result,draws:(window.__rngCalls||0)-calls};},old.final.failure.input);assert.equal(replay.result.annualSalary,8_000_000,'the exact 2049 baseline failure input now renews at the KBO2 minimum');assert.equal(replay.draws,0);}await p.evaluate(()=>window.__kboTest.fixture());
  // showFaMarket's no-bid branch calls the cap inside career-movement.js; a direct import there would silently skip the hook above.
  {const capsBefore=await p.evaluate(()=>window.__kboTest.get());await p.evaluate(()=>window.__kboTest.noBid());const capsAfter=await p.evaluate(()=>window.__kboTest.get());
   assert.equal(capsAfter.caps.length-capsBefore.caps.length,1,'FA no-bid cap reaches the hook');assert.equal(capsAfter.caps.at(-1).input.isRenewal,true);assert.equal(capsAfter.calls,capsBefore.calls);assert.equal(capsAfter.failure,null);
   assert.match(await p.locator('#act').innerText(),/FA市場・獲得オファーなし/);await p.evaluate(()=>window.__kboTest.fixture());}
  const before=await p.evaluate(()=>window.__kboTest.get());
  await p.locator('#act button').evaluate(b=>{b.click();b.click();});
  const after=await p.evaluate(()=>window.__kboTest.get());
  assert.equal(after.state.currentSalary,126_160_000);assert.equal(after.state.ct.startYear,2050);
  assert.equal(after.state.contractSequence,10);assert.equal(after.state.salaryDecisionHistory.length,1);
  assert.equal(await p.evaluate(()=>window.__kboTest.adv()),1);assert.equal(after.calls,before.calls);
  assert.equal(after.state.careerEarnings,before.state.careerEarnings);
  await p.evaluate(()=>window.__kboTest.pay());const paid=await p.evaluate(()=>window.__kboTest.get());
  assert.equal(paid.state.careerBaseSalary-after.state.careerBaseSalary,126_160_000);
  assert.equal(paid.state.careerEarnings-after.state.careerEarnings,126_160_000);
  assert.equal(paid.state.ct.annualSchedule.find(row=>row.year===2050).paid,true);
  await p.evaluate(()=>window.__kboTest.pay());
  assert.deepEqual(await p.evaluate(()=>window.__kboTest.get()),paid,'native season payment/progression/RNG once');
  assert.equal(await p.evaluate(()=>window.__fixtureMoves),1);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.screenshot({path:path.join(output,(arg('preview')?'preview-':'local-')+width+'.png'),animations:'disabled'});
  await p.close();console.log(width+'px expiry/demotion/renewal/double-click/native-payment-once/RNG PASS');
 }
 assert.deepEqual(errors,[]);console.log('Console/JS-CSS404 0; seconds '+(Date.now()-started)/1000+'; evidence '+output);
}catch(error){failure=error;console.error(error.message);}finally{
 server.closeAllConnections();server.close();
 let timer;
 try{await Promise.race([browser.close(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('BROWSER_CLOSE_TIMEOUT')),15_000);})]);}
 catch(error){
  // Browser.close also awaits profile cleanup. A disconnected browser is already
  // closed; report slow Windows temporary-file cleanup separately from game checks.
  if(error.message==='BROWSER_CLOSE_TIMEOUT'&&!browser.isConnected())console.warn('BROWSER_CLEANUP_WARNING: browser disconnected; temporary-profile cleanup timed out');
  else{failure??=error;console.error(error.message);}
 }
 finally{clearTimeout(timer);}
 process.exit(failure?1:0);
}
import {withApprovedBirthSnapshot} from './support/baseline-initial-potential.mjs';
import {instrumentRng} from './support/rng-instrument.mjs';
import {withCareerSessionAccess} from './support/career-session-access.mjs';
import {injectOverlayHook} from './support/overlay-hook.mjs';
