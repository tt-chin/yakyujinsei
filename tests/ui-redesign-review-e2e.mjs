import {baselinePredatesNpbRegistration,projectVerifiedNpbRegistration} from './support/npb-registration-comparison.mjs';
import {assertUi20VersionStamps,currentUiBaselineVersion} from './support/ui-version-comparison.mjs';
import {openReaderDetails} from './support/reader-disclosure.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {removeJerseyDisplay} from './support/dom-snapshot.mjs';
import path from 'node:path';
import os from 'node:os';
import {projectDecisionPresentation} from './support/decision-dom-comparison.mjs';
import {revertCopy02Batch1Source,projectCopy02Batch1,revertCopy02Batch2Source,projectCopy02Batch2,revertCopy02Batch4E1Source,projectCopy02Batch4E1,revertCopy02Batch4E2Source,projectCopy02Batch4E2,revertCopy02Batch4E3Source,projectCopy02Batch4E3} from './support/copy-02-comparison.mjs';
import {revertStatLayoutBatch2Source,projectRetirementStatTables} from './support/stat-layout-comparison.mjs';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
const root=fileURLToPath(new URL('../',import.meta.url)),arg=n=>process.argv.find(v=>v.startsWith('--'+n+'='))?.slice(n.length+3);
const baseline='ce5f73257fd4b0be6d3770fa943bb633baaad8c5',npb234=baselinePredatesNpbRegistration(baseline),out=path.resolve(arg('output')||path.join(os.tmpdir(),'ui-redesign-review'));await mkdir(out,{recursive:true});
const hook=`\nwindow.__reviewDraws=[];careerRng.onDraw=value=>window.__reviewDraws.push({state:S.rngState,value});window.__phase3Pending=()=>choiceViews.get(S);window.__reviewTest={get:()=>({state:JSON.parse(JSON.stringify(S)),rng:window.__reviewDraws.slice()}),set:v=>Object.assign(S,v),season:()=>{board(2);},refresh:()=>gameView.careerReview?.render(S.done),retire:()=>endGame('規定の年齢に達し、現役生活を終えた。'),postResult:()=>card('info','季末後の結果','結果を読めます。'),results:()=>['シーズン成績','シーズン成績（シーズン途中の移籍）','シーズン終了','独立リーグ年間報酬','社会人給与'].forEach((title,i)=>{card('info',title,'既存結果の検証');[...document.querySelectorAll('#log .card')].at(-1).dataset.disclosureFixture=i;}),nextChoice:()=>choose('次の選択',[{t:'次のゲーム選択',f:()=>card('info','次の結果','結果')}]),farewell:()=>card('gold','引退の日','本拠地最終戦。最後の打席を前に観客は3分間の総立ち拍手。打席後に交代すると、全員がダッグアウトから出た。'),settle:()=>browserSave.settled()};window.__projectReview=${projectDecisionPresentation.toString()};`;
const cache=new Map();const server=createServer(async(req,res)=>{try{let rel=new URL(req.url,'http://local').pathname.slice(1)||'index.html',old=rel.startsWith('baseline/');if(old)rel=rel.slice(9)||'index.html';if(rel==='favicon.ico'){res.statusCode=204;return res.end();}if(rel.split('/').includes('..'))throw Error('path');let body;if(old){if(!cache.has(rel))cache.set(rel,execFileSync('git',['show',baseline+':docs/'+rel],{cwd:root,maxBuffer:30e6}));body=cache.get(rel);}else body=await readFile(path.join(root,'docs',rel));if(old&&rel==='src/config.js')body=currentUiBaselineVersion(body);if(rel==='src/engine/game.js')body=body.toString()+hook;res.setHeader('Content-Type',rel.endsWith('.js')?'text/javascript; charset=utf-8':rel.endsWith('.css')?'text/css; charset=utf-8':rel.endsWith('.webp')?'image/webp':rel.endsWith('.png')?'image/png':'text/html; charset=utf-8');res.end(body);}catch(e){res.statusCode=404;res.end(String(e));}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const {chromium}=createRequire(import.meta.url)(arg('playwright')||process.env.PLAYWRIGHT_MODULE||'playwright'),browser=await chromium.launch({headless:true,channel:arg('browser')||'chromium'}),errors=[],checks=[],cases=[];
const snapshot=p=>p.evaluate(()=>window.__reviewTest.get()),frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function open(pos,old=false){const p=await browser.newPage({viewport:{width:1440,height:900}});await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});await p.goto(base+(old?'/baseline/':'/')+'?seed='+(pos==='P'?'jp3-pitcher-02':'jp3-infielder-01'));await p.waitForFunction(()=>!document.getElementById('btn-start').disabled);await p.locator('#in-name').fill('年度検証');await p.locator(`#seg-pos [data-v="${pos}"]`).click();await p.locator('#btn-start').click();await p.evaluate(()=>window.__reviewTest.settle());return p;}
const stat={yr:1,G:30,IP:123+2/3,W:12,L:5,SO:150,H:100,BB:30,ER:40,SV:0,HLD:0,PA:500,AB:400,HR:20,RBI:70,SB:10,DEF:0,AS:0,avg:.25,era:2.91};
// PLY-01 (jersey numbers) approved insertions in two frozen core files; each is removed by exact text, once, before the strict compare.
const PLY01_CORE={"src/engine/career-retirement.js":["jerseyPeriods,jerseyRetired,","  /* PLY-01 W2c: number history above the league tables; J3 periods come from professional log rows. */\n  function jerseyTable(periods){if(!periods.length)return '';\n    const rows=periods.map(p=>`<tr><td class=\"cell-left\">${p.team}</td><td class=\"cell-nowrap\">${p.from===p.to?p.from:p.from+'–'+p.to}</td><td class=\"cell-nowrap\">${p.number===null?'不明':'#'+p.number}</td></tr>`).join('');\n    return `<h4 class=\"jersey-heading\">背番号</h4><table class=\"fin jersey-table\">${rows}</table>`;}\n"," jerseyRetired?.(); /* PLY-01 J1: no number or menu change after retirement. */","jerseyTable(jerseyPeriods?.()||[])+"],"src/engine/professional-season.js":["jerseyLabel,","${jerseyLabel?.()||''}"]};
// INT-01: optional intlHistory dep and the 国際大会出場履歴 block after the 国際大会通算 table (INT_01_INTL_HISTORY_PLAN §3.2).
const INT01_CORE={"src/engine/career-retirement.js":["intlHistory,","+(intlHistory?.()||'')"]};
const YEAR_HISTORY_CORE={"src/engine/career-retirement.js":["isReadingHistory=()=>false,","      if(isReadingHistory())return;\n"]};
// UI-DICE-ALLOC-01: one read-only output of the existing hist for the per-ability dice markers.
// QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9, user decision Q3 2026-12-13): the choice-recorder calls in allocUI
// (parameter default plus row/undo/reset/confirm), pure insertions that change no state, RNG or DOM. Each is reverted with
// its guard context, so a call moved before its guard no longer matches.
const QA_REPLAY_2A_CORE={"src/engine/player-ability.js":[[',runWithResultView,recordInput=()=>{}}){',',runWithResultView}){'],["if(spend<=0)return;recordInput('r:'+k);archiveTraitResults();",'if(spend<=0)return;archiveTraitResults();'],["if(!live(u)||!hist.length)return;recordInput('u');const entry=hist.pop();",'if(!live(u)||!hist.length)return;const entry=hist.pop();'],["if(!live(reset)||!hist.length)return;recordInput('x');Object.assign(",'if(!live(reset)||!hist.length)return;Object.assign('],["return;completed=true;recordInput('a');return runWithResultView(",'return;completed=true;return runWithResultView(']]};
const DICE_ALLOC_CORE={"src/engine/player-ability.js":["        if(dice)r.dataset.allocatedDice=hist.filter(h=>h.abilityKey===k).map(h=>h.spent).join(',');\n"]};
const withoutPly01=(file,text)=>{
 if(file==='src/engine/career-retirement.js'){
  const imported="import {formatAmateurResultLine} from '../ui/amateur-result-format.js';\n";
  assert.equal(text.split(imported).length,2,'one review-only formatter import');
  assert.equal(text.split('formatAmateurResultLine(r.line)').length,2,'one amateur retirement-cell projection');
  text=text.replace(imported,'').replace('formatAmateurResultLine(r.line)','r.line');
 }
 return [...(PLY01_CORE[file]||[]),...(INT01_CORE[file]||[]),...(YEAR_HISTORY_CORE[file]||[]),...(DICE_ALLOC_CORE[file]||[])].reduce((t,x)=>{assert.equal(t.split(x).length,2,file+' approved presentation insertion once');return t.replace(x,'');},
  (QA_REPLAY_2A_CORE[file]||[]).reduce((t,[from,to])=>{assert.equal(t.split(from).length,2,file+' approved QA-REPLAY 2a insertion in its context once');return t.replace(from,()=>to);},text));};
let failure;
try{
 for(const file of ['src/engine/career-retirement.js','src/engine/season-settlement.js','src/engine/professional-season.js','src/engine/season-payment-policy.js','src/engine/player-ability.js'])assert.equal(withoutPly01(file,revertCopy02Batch1Source(file,revertCopy02Batch2Source(file,revertCopy02Batch4E1Source(file,revertCopy02Batch4E2Source(file,revertCopy02Batch4E3Source(file,revertStatLayoutBatch2Source(file,(await readFile(path.join(root,'docs',file),'utf8')).replace(/\r\n/g,'\n')))))))),execFileSync('git',['show',baseline+':docs/'+file],{maxBuffer:30e6}).toString().replace(/\r\n/g,'\n'),file+' core unchanged');
 for(const stage of ['PRO','IND','CORP']){
  const p=await open('P');await p.evaluate(stage=>{window.__reviewTest.set({stage});window.__reviewTest.results();},stage);
  const cards=p.locator('[data-disclosure-fixture]'),details=cards.locator(':scope > details[data-reader-details]');
  assert.equal(await details.count(),5);assert.deepEqual(await details.evaluateAll(ds=>ds.map(d=>d.open)),Array(5).fill(true),'new results open');
  await details.nth(0).locator(':scope > summary').click();await details.nth(3).locator(':scope > summary').click();
  const mixed=await details.evaluateAll(ds=>ds.map(d=>d.open)),before=await snapshot(p);
  await p.evaluate(()=>window.__reviewTest.season());for(let i=0;i<3;i++)await p.evaluate(()=>window.__reviewTest.refresh());
  assert.deepEqual(await details.evaluateAll(ds=>ds.map(d=>d.open)),mixed,stage+' review creation/redraw preserves mixed manual states');
  assert.deepEqual(await snapshot(p),before,'read-only result review');
  const summary=p.locator('[data-season-summary]');if(stage==='PRO'){assert.equal(await summary.locator('details[open]').count(),0,'three summary sections default closed');await summary.locator('[data-season-disclosure="income"]>summary').click();await p.evaluate(()=>window.__reviewTest.refresh());assert.equal(await summary.locator('[data-season-disclosure="income"]').getAttribute('open'),'');assert.equal(await summary.locator('details[open]').count(),1,'summary redraw preserves each disclosure');}
  await p.evaluate(()=>window.__reviewTest.nextChoice());await p.locator('#act button').click();await frames(p);
  assert.deepEqual(await details.evaluateAll(ds=>ds.map(d=>d.open)),Array(5).fill(false),'next native game choice still closes old results');
  assert.equal(await p.locator('.card').filter({has:p.locator('h4',{hasText:/^次の結果$/})}).locator('details').getAttribute('open'),'','new result after selection opens');
  assert.deepEqual(await snapshot(p),before,'next presentation-only fixture leaves S/RNG unchanged');
  await p.evaluate(()=>window.__reviewTest.set({done:true}));const retired=await snapshot(p);await p.evaluate(()=>window.__reviewTest.postResult());
  const post=p.locator('.card').filter({has:p.locator('h4',{hasText:'季末後の結果'})});assert.equal(await post.locator('details').getAttribute('open'),'','new card with done=true opens');
  for(let i=0;i<2;i++)await p.evaluate(()=>window.__reviewTest.refresh());assert.equal(await post.locator('details').getAttribute('open'),'','retired redraw keeps open result');
  await post.locator('summary').click();await p.evaluate(()=>window.__reviewTest.refresh());assert.equal(await post.locator('details').getAttribute('open'),null,'retired redraw keeps manual close');
  assert.deepEqual(await snapshot(p),retired,'retired review does not touch state/RNG');checks.push({stage,resultDisclosure:'PASS',manualStates:'PASS',nextChoiceCollapse:'PASS'});await p.close();
 }
 for(const pos of ['P','IF']){
  const p=await open(pos),old=await open(pos,true);
  const fixture={name:'長い選手名'.repeat(4),year:2050,age:40,stage:'PRO',lv:'NPB1',team:'長い球団名'.repeat(8),log:[{y:2026,age:16,tm:'高校',line:'地区予選'},{y:2029,age:19,tm:'東京',st:stat,line:'プロ初年度'},{y:2031,age:21,tm:'海外',st:{...stat,form:1}},{y:2049,age:39,tm:'東京',inj:true,line:'全休'},{y:2050,age:40,tm:'東京',st:stat}],stats:{NPB:{...stat,yr:15}},statsByLevel:Object.fromEntries(['NPB1','NPB2','NPB_DEV','KBO1','KBO2','CPBL1','CPBL2','MLB','A3','A2','A1','R','IND','CORP'].map(key=>[key,{...stat,W:0,H:0}])),honors:['2029 新人王','2031 MVP','2050 最多勝'],teamTally:{NPB:{tokyo:15}},ct:{annualSchedule:[{year:2050,amount:100000000,paid:true}]},salaryDecisionHistory:[]};
  for(const q of [p,old])await q.evaluate(f=>{window.__reviewTest.set(f);window.__reviewTest.season();},fixture);
  assert.deepEqual(assertUi20VersionStamps(await snapshot(p)),assertUi20VersionStamps(await snapshot(old)),'season fixture complete S/RNG');
  const season=p.locator('[data-career-review="season"]');assert.match(await season.textContent(),/今季受取総額：記録なし/);assert.match(await season.textContent(),/来季年俸：手続き中/);assert.match(await season.textContent(),pos==='P'?/123\.2/:/本塁打 20/);assert.match(await season.textContent(),/2050 最多勝/);assert.doesNotMatch(await season.textContent(),/2031 MVP/);
  const before=await snapshot(p);await p.evaluate(()=>window.__reviewTest.refresh());assert.deepEqual(await snapshot(p),before);assert.equal(await season.count(),1,'redraw never duplicates summary');
  for(const q of [p,old])await q.evaluate(()=>window.__reviewTest.postResult());assert.equal(await p.locator('.card').filter({has:p.locator('h4',{hasText:'季末後の結果'})}).locator('details').evaluate(e=>e.open),true,'later event results keep phase-3 reading/focus behavior');assert.deepEqual(await snapshot(p),before,'later result display preserves complete state/RNG');
  for(const q of [p,old])await q.evaluate(()=>window.__reviewTest.retire());await frames(p);await frames(old);
  assert.deepEqual(assertUi20VersionStamps(await snapshot(p)),assertUi20VersionStamps(await snapshot(old)),'native retirement complete S/RNG including HOF and fan draws');
  // PLY-01: the candidate retirement card carries the approved 背番号 table; after the phase-5 projection, remove it with its contract check (exactly one table).
  const original=(q,jersey)=>q.evaluate(source=>{const state=window.__reviewTest.get().state,markup=window.__projectReview(document.getElementById('log').outerHTML,'log',state);if(!source)return markup;const t=document.createElement('template');t.innerHTML=markup;const log=t.content.firstElementChild;if(eval('('+source+')')(log,state).table!==1)throw Error('JERSEY_REVIEW_TABLE');
    // Original result DOM is exact after projecting the birth card back to its pre-history position.
    const firstYear=log.querySelector(':scope > .yr-block > .yr-body');
    const birth=[...(firstYear?.children??[])].filter(node=>node.querySelector('h4')?.textContent==='選手誕生');
    if(birth.length!==1)throw Error('YEAR_HISTORY_BIRTH_CARD');
    log.prepend(birth[0]);
    return log.outerHTML;},jersey?removeJerseyDisplay.toString():null);const current=projectRetirementStatTables(projectCopy02Batch1(projectCopy02Batch2(projectCopy02Batch4E1(projectCopy02Batch4E2(projectCopy02Batch4E3(await original(p,true)))))),'current'),originalDom=projectRetirementStatTables(await original(old,false),'baseline');
  assert.deepEqual(current.counts,{yearly:1,totals:1,intl:0},'UI-STAT-LAYOUT-01 batch 2: approved retirement tables found');assert.deepEqual(originalDom.counts,current.counts,'one approved table per original retirement stat table');
  assert.equal(current.html,originalDom.html,'every original retirement node/text preserved (COPY-02 batch 1/2/4 E1/E2 wording mapped back, batch-2 retirement stat tables tokenized)');
  const review=p.locator('[data-career-review="retirement"]');assert.equal(await review.count(),1);assert.match(await review.textContent(),/2026年｜野球人生の始まり/);assert.match(await review.textContent(),/2029年｜プロでの最初の記録/);assert.match(await review.textContent(),/2031年｜キャリアハイ/);assert.match(await review.textContent(),/2050年/);
  const totalLines=await review.locator('h3').filter({hasText:'主な通算成績'}).evaluate(h=>[...h.nextElementSibling.children].map(n=>n.textContent));
  assert.equal(totalLines.length,14);for(const label of ['NPB一軍','NPB二軍','NPB育成','KBO一軍','KBOフューチャーズ','台湾プロ野球一軍','台湾プロ野球二軍','MLB','MiLB｜3A','MiLB｜2A','MiLB｜1A','MiLB｜ルーキーリーグ','独立リーグ','社会人野球'])assert.equal(totalLines.filter(line=>line.startsWith(label+'｜')).length,1,label);
  assert.ok(totalLines.every(line=>line.includes(pos==='P'?'0勝':'打率 .000')),'zero-valued results with recorded appearances remain visible');assert.doesNotMatch(totalLines.join('\n'),/マイナー／二軍/);
  assert.ok(await p.locator('.yr-block').last().locator('.card > details[open]').count()>0,'retirement leaves new result cards open');
  const unchanged=await snapshot(p);const sizes=[[320,568],[375,667],[390,844],[844,390],[1024,600],[768,1024],[1280,720],[1440,900]];
  for(const [width,height] of sizes)for(const theme of THEME_IDS)for(const font of ['medium','large']){
   await p.setViewportSize({width,height});await p.evaluate(({theme,font})=>{document.documentElement.dataset.theme=theme;document.documentElement.dataset.fontSize=font;},{theme,font});await frames(p);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'page overflow '+JSON.stringify({pos,width,height,theme,font}));assert.equal(await review.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true,'summary overflow');cases.push({pos,width,height,theme,font});
  }
  await p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'通算成績'})}).locator('summary').click();assert.equal(await p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'通算成績'})}).locator('details').getAttribute('open'),null,'manual close retained');await p.evaluate(()=>window.__reviewTest.refresh());assert.equal(await p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'通算成績'})}).locator('details').getAttribute('open'),null,'retirement redraw never reopens manual close');await p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'通算成績'})}).locator('summary').click();assert.equal(await p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'通算成績'})}).locator('details').getAttribute('open'),'');
  await p.locator('[data-main-view="career"]').click();await p.locator('[data-main-view="home"]').click();assert.deepEqual(await snapshot(p),unchanged,'view/theme/font/collapse controls preserve S/RNG');
  await p.setViewportSize({width:390,height:844});await review.scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'retired-'+pos+'-mobile.png'),fullPage:true});await p.setViewportSize({width:1440,height:900});await review.scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'retired-'+pos+'-desktop.png'),fullPage:true});
  const fallback=await p.addStyleTag({content:'body::before,#start::before{background-image:none!important}*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'});await frames(p);assert.equal(await p.evaluate(()=>getComputedStyle(document.body,'::before').backgroundImage),'none');assert.equal(await review.evaluate(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'),false,'opaque readable surface without photo/blur');await fallback.evaluate(e=>e.remove());
  await p.setViewportSize({width:720,height:450});await frames(p);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'200% equivalent reflow viewport, not physical browser zoom');assert.equal(await p.locator('#act-toggle').evaluate(e=>getComputedStyle(e).position),'static','retired actions stay after records');
  const profile=p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'キャリアプロフィール'})});await openReaderDetails(profile,{snapshot:()=>snapshot(p)});assert.match(await profile.innerText(),/(^|\n)スポンサー収入\n/);assert.deepEqual(await snapshot(p),unchanged,'expanding income preserves S/RNG');
  assert.equal(await p.locator('#sh-img').isEnabled(),true);assert.equal(await p.locator('#sh-url').isEnabled(),true);
  await p.evaluate(()=>window.__reviewTest.farewell());const text=await p.locator('.yr-block').last().locator('.card').filter({has:p.locator('h4',{hasText:'引退の日'})}).last().textContent();assert.match(text,pos==='P'?/最後の登板/:/最後の打席/);assert.deepEqual(await snapshot(p),unchanged,'pitcher-only farewell copy preserves state/RNG');
  await p.evaluate(()=>{window.__reviewTest.set({log:[],stats:{},statsByLevel:{},honors:[],teamTally:null,ct:null,salaryDecisionHistory:null});});const emptyBefore=await snapshot(p);await p.evaluate(()=>window.__reviewTest.refresh());assert.match(await review.textContent(),/通算成績の記録なし/);assert.doesNotMatch(await review.textContent(),/undefined|NaN/);assert.deepEqual(await snapshot(p),emptyBefore,'empty/legacy rendering immutable');
  await p.close();await old.close();checks.push({pos,nativeSeasonAndRetirement:'PASS',originalDOM:'PASS',immutableUI:'PASS'});
 }
 if(!process.argv.includes('--fixtures-only'))for(const pos of ['P','IF']){
  const p=await open(pos),old=await open(pos,true);let steps=0,jerseySkips=0,proSeen=false,jerseyLast;
  // PLY-01 P5: the candidate's year-start number prompt is the only approved new step; confirm it unrecorded, shape-check
  // jerseyHistory, then drop it so every other S/RNG field stays exact.
  const jerseyStep=()=>p.evaluate(()=>{const b=[...document.querySelectorAll('#act button')].find(e=>!e.disabled&&/^背番号 \S+ (で入団する|にする)$/.test(e.textContent.trim()));if(b)b.click();return !!b;});
  const withoutJersey=v=>{const j=v.state.jerseyHistory;assert.ok(j===undefined||Array.isArray(j)&&j.every(x=>typeof x.teamId==='string'&&Number.isInteger(x.year)&&typeof x.number==='string'),'jerseyHistory shape');jerseyLast=j;const c=structuredClone(v);delete c.state.jerseyHistory;return c;};
  for(;steps<2000;steps++){
   while(await jerseyStep())jerseySkips++;
   // 2.3.4: pre-registration baseline; npbRegistration is verified against the baseline state and projected away.
   const raw=withoutJersey(assertUi20VersionStamps(await snapshot(p))),oldSnapshot=assertUi20VersionStamps(await snapshot(old)),current=npb234?{...raw,state:projectVerifiedNpbRegistration(raw.state,oldSnapshot.state)}:raw;if(current.state.stage==='PRO')proSeen=true;assert.deepEqual(current,oldSnapshot,'natural '+pos+' step '+steps);if(current.state.done)break;
   for(const q of [p,old])await q.evaluate(()=>{const a=document.getElementById('act'),rows=[...a.querySelectorAll('.abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons=[...a.querySelectorAll('button')].filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.textContent));const b=buttons.find(e=>e.textContent.startsWith('通常投球'))||rows[0]||buttons.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.textContent))||buttons[0];if(!b)throw Error('no action');b.click();});
  }
  assert(steps<2000);assert.equal(jerseySkips>0,proSeen,pos+' number step appears exactly when the career reaches a professional team');assert.equal(jerseyLast?.length||0,jerseySkips,pos+' every confirmed number step appends one record');checks.push({pos,naturalExactCareer:'PASS',steps,jerseySkips});await p.close();await old.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS review: '+cases.length+' layouts, P/IF native season/retirement and original DOM/state/RNG'+(process.argv.includes('--fixtures-only')?'':' plus two natural careers'));
}catch(e){failure=e;console.error(e.stack);}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));await writeFile(path.join(out,'summary.json'),JSON.stringify({status:failure?'FAIL':'PASS',baseline,cases,checks,errors,failure:failure?.stack},null,2));}
if(failure)throw failure;
