import {formatAmateurResultLine} from '../docs/src/ui/amateur-result-format.js';
import {expandBoard} from './support/board-collapse.mjs';
import {baselinePredatesNpbRegistration,projectVerifiedNpbCareer} from './support/npb-registration-comparison.mjs';
import {projectLegacyYearHistory} from './support/dom-snapshot.mjs';
import {allocationComparisonHook} from './support/allocation-comparison.mjs';
import {TEAM_NICKNAMES} from '../docs/src/data/team-nicknames.js';
import {projectDisplayNameCopy} from './support/display-name-comparison.mjs';
import {baselineNeedsCopy01Batch2,projectCopy01Batch2} from './support/copy-01-comparison.mjs';
import {baselineNeedsCopy02Batch1,baselineNeedsCopy02Batch2,baselineNeedsCopy02Batch4,baselineNeedsCopy02Batch4E1,baselineNeedsCopy02Batch4E2,baselineNeedsCopy02Batch4E3,copy02ProjectionSource} from './support/copy-02-comparison.mjs';
import {sourceText} from './support/source-text.mjs';
import {projectHofLog,removeEventBadges,removeJerseyDisplay,tokenizeRetireTables} from './support/dom-snapshot.mjs';
import {projectDecisionPresentation} from './support/decision-dom-comparison.mjs';
import {openBoardAction} from './support/board-menu.mjs';
// No project dependency: pass --playwright=<installed package directory> when needed.
import assert from 'node:assert/strict';
import {historicalCareer,franchiseComparisonProof} from '../tools/development-b/historical-comparison.mjs';
import {baselineNeedsChampionmakerProjection} from '../tools/development-b/championmaker-state-oracle.mjs';
import {assertSameCareer} from './support/first-difference.mjs';
import {createServer} from 'node:http';
import {readFile, mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {TRAIT_LABELS,TRAIT_TEXT} from '../docs/src/engine/trait-policy.js';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const modulePath=process.argv.find(v=>v.startsWith('--playwright='))?.slice(13);
const require=createRequire(import.meta.url),{chromium}=require(modulePath||'playwright');
const preview=process.argv.find(v=>v.startsWith('--preview='))?.slice(10);
const baselineRef=process.argv.find(v=>v.startsWith('--baseline='))?.slice(11)||'8dd244b';
// 2.3.4: pre-registration baselines compare against the candidate with S.npbRegistration verified and projected away.
const npb234=baselinePredatesNpbRegistration(baselineRef);
const baselineYearHistory=Boolean(execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/year-history.js'],{cwd:root,encoding:'utf8'}).trim());
const championmaker=baselineNeedsChampionmakerProjection(baselineRef,root);
const projectNames=!execFileSync('git',['show',`${baselineRef}:docs/src/engine/ability-evaluation-policy.js`],{cwd:root}).toString().includes('発展途上型');
// COPY-01 batch 2 (2.2.1): baselines without the new wording get the approved copy projection on the candidate side only.
const copy01=baselineNeedsCopy01Batch2(baselineRef,root);
const copy02=copy02ProjectionSource(baselineNeedsCopy02Batch1(baselineRef,root),baselineNeedsCopy02Batch2(baselineRef,root),baselineNeedsCopy02Batch4(baselineRef,root),baselineNeedsCopy02Batch4E1(baselineRef,root),baselineNeedsCopy02Batch4E2(baselineRef,root),baselineNeedsCopy02Batch4E3(baselineRef,root));// COPY-02 batch 1 (2.3.2), batch 2 (2.4.1), batch 4 (2.7.2), batch 4 E1 (2.17.1), E2 (2.18.1) and E3 (2.18.2), same rule
// Only pre-1.16 HOF baselines need the historical display projection.
// Modern baselines keep all retirement markup strict and load no old oracle.
const baselineHof=execFileSync('git',['show',`${baselineRef}:docs/src/engine/hall-of-fame-policy.js`],{cwd:root,maxBuffer:20*1024*1024}).toString();
const legacyHofProjection=!baselineHof.includes("from './hof-evaluation-policy.js'");
// EVT-01 (1.16.11): baselines without the badge module get the approved badge removal on the candidate side only.
const eventBadge=!execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/event-category-badge.js'],{cwd:root,encoding:'utf8'}).trim();
// PLY-01 (jersey numbers): baselines without #bd-number get the approved number projection on the candidate side only.
const jersey=!execFileSync('git',['show',`${baselineRef}:docs/index.html`],{cwd:root,maxBuffer:20*1024*1024}).toString().includes('id="bd-number"');
// 2.3.5: review-only removal of amateur ability-point notes; candidate retirement cells are verified and restored to the saved line.
const amateur235=!execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/amateur-result-format.js'],{cwd:root,encoding:'utf8'}).trim();
const baselineDecisionPresentation=!!execFileSync('git',['ls-tree','--name-only',baselineRef,'docs/src/ui/decision-presentation.js'],{cwd:root,encoding:'utf8'}).trim();
let hofOracleRequests=0;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost'),baseline=url.pathname.startsWith('/baseline/');
    let relative=decodeURIComponent(url.pathname).replace(/^\/(?:baseline\/)?/,'')||'index.html';
    if(relative.includes('..'))throw new Error('Unsafe path');
    let content=relative==='hof-oracle/hall-of-fame-policy.js'?'':baseline?execFileSync('git',['show',`${baselineRef}:docs/${relative}`],{cwd:root,maxBuffer:20*1024*1024}):await readFile(path.join(root,'docs',relative));
    // Frozen old formula, sharing the byte-identical trusted award module
    // instance with the candidate. A second module instance loses WeakMap trust.
    if(relative==='hof-oracle/hall-of-fame-policy.js'){
      assert.ok(legacyHofProjection,'Modern HOF baselines must not load a legacy oracle');hofOracleRequests++;
      const original=baselineHof;
      const dependency="'./award-consumer-policy.js'";assert(original.split(dependency).length<=2);
      if(original.includes(dependency))for(const file of ['award-consumer-policy.js','award-identity-policy.js'])assert.equal(sourceText(execFileSync('git',['show',`${baselineRef}:docs/src/engine/${file}`],{cwd:root,maxBuffer:20*1024*1024}).toString()),sourceText(await readFile(path.join(root,'docs/src/engine',file),'utf8')),'historical oracle requires unchanged trusted award dependency '+file);
      content=original.replace(dependency,"'/src/engine/award-consumer-policy.js'");
    }
    if(relative==='src/engine/game.js'){
      let script=instrumentRng(baseline?withApprovedBirthSnapshot(content.toString()):content.toString(),'__rngCalls')+allocationComparisonHook;
      if(!baseline&&!baselineYearHistory)script+=`
window.__displayLegacyYearLog=()=> (${projectLegacyYearHistory.toString()})(gameView.yearHistory,document.getElementById('log'));`;
      if(!baseline||baselineDecisionPresentation)script+='\nwindow.__projectDecisionPresentation='+projectDecisionPresentation.toString()+';window.__phase3Events=EVENTS;window.__phase3Labels=ABL;window.__phase3Money=value=>fmtMoney(value);window.__phase3Pending=()=>choiceViews.get(S);';
      script+='\nwindow.__approvedMrTeamNames='+JSON.stringify(TEAM_NICKNAMES)+';window.__displayMrPair=()=>{if(!S.traits.mrteam)return null;const expected=\'ミスター\'+(typeof S.mrTeamName===\'string\'&&Object.hasOwn(window.__approvedMrTeamNames,S.mrTeamName)?window.__approvedMrTeamNames[S.mrTeamName]:\'\');if(displayTrait(\'mrteam\')!==expected)throw Error(\'MR_COPY_CONTRACT\');return[expected,teamNick(S.mrTeamName||\'\')+\'ミスター\'];};window.__displayRegression=()=>({state:JSON.parse(JSON.stringify(S)),rng:_s,calls:window.__rngCalls||0,seed:SEED});';
      if(!baseline&&legacyHofProjection)script+=`\nimport {honorScoreFor as __oldHonor} from '/hof-oracle/hall-of-fame-policy.js';\nwindow.__projectHofLog=${projectHofLog.toString()};window.__hofDisplay=()=>Object.fromEntries(['MLB','NPB','KBO','CPBL'].filter(b=>S.stats[b]).map(b=>[b,{current:tierOf(b),old:hallOfFameTier({baseScore:careerScoreFor(S.stats[b],S.pos),honor:__oldHonor({bucket:b,honors:S.honors,position:S.pos,intlCount:S.intlCount||0,franchise:S.traits.franchise,awardState:S}),thresholds:TIER_TH[b],leagueName:LG_N[b]}),label:LG_N[b]}]));`;
      content=script;
    }
    res.setHeader('Content-Type',relative.endsWith('.js')?'text/javascript; charset=utf-8':relative.endsWith('.css')?'text/css; charset=utf-8':relative.endsWith('.html')?'text/html; charset=utf-8':'image/png');res.end(content);
  }catch(error){console.log(`Fixture 404: ${req.url}: ${String(error)}`);res.statusCode=404;res.end(String(error));}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const local=`http://127.0.0.1:${server.address().port}`,target=preview||local;
const channel=process.argv.find(v=>v.startsWith('--browser='))?.slice(10)||'chrome';
const browser=await chromium.launch({channel,headless:true});
const artifacts=path.join(os.tmpdir(),'yakyujinsei-v170-e2e');await mkdir(artifacts,{recursive:true});
let screenshots=0,combinations=0;
let failure=null;
const errors=[];
const wire=page=>{
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'){errors.push(`${message.text()} ${message.location().url}`);console.log(`Console diagnostic: ${message.text()} ${message.location().url}`);}});
  page.on('response',response=>{if(response.status()>=400&&/\.(?:js|css)(?:\?|$)/.test(response.url()))errors.push(`${response.status()} ${response.url()}`);});
};
const fits=page=>page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,dialog:document.querySelector('#display-preferences')?.scrollWidth,dialogClient:document.querySelector('#display-preferences')?.clientWidth}));
const setPreferences=async(page,theme,fontSize,density)=>{
  await page.locator(`[name="theme"][value="${theme}"]`).check();
  await page.locator(`[name="fontSize"][value="${fontSize}"]`).check();
  await page.locator(`[name="density"][value="${density}"]`).check();
};
try{
  if(!process.argv.includes('--careers-only')){
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();wire(page);
  await page.goto(`${target}/?seed=display-settings-test`);await page.locator('#btn-start').waitFor();
  // Normal settings coverage starts after engine/save initialization; the separate
  // delayed-engine case below still verifies input entered during loading.
  await page.waitForFunction(()=>!document.querySelector('#btn-start').disabled);
  await page.evaluate(()=>{const input=document.getElementById('in-name');window.__displayNameProbe={input,events:[],stage:'before-fill'};for(const type of ['input','change','focus','blur'])document.addEventListener(type,event=>{if(event.target===input){const p=window.__displayNameProbe;p.events.push({type,value:input.value,stage:p.stage,time:performance.now()});p.events=p.events.slice(-30);}},true);});
  const checkName=async stage=>{const data=await page.evaluate(stage=>{const p=window.__displayNameProbe,input=document.getElementById('in-name');p.stage=stage;return{stage,value:input?.value,sameNode:input===p.input,connected:p.input.isConnected,attribute:input?.getAttribute('value'),type:input?.type,formHidden:document.getElementById('home-create').hidden,startDisabled:document.getElementById('btn-start').disabled,engineHook:typeof window.__displayRegression,active:{id:document.activeElement.id,name:document.activeElement.name},theme:document.documentElement.dataset.theme,fontSize:document.documentElement.dataset.fontSize,density:document.documentElement.dataset.density,viewport:[innerWidth,innerHeight],events:p.events};},stage);if(data.value!=='長い名前テスト'){const file=path.join(artifacts,'name-preservation-failure.json');await writeFile(file,JSON.stringify(data,null,2));console.error('Name preservation diagnostic: '+JSON.stringify(data));await page.screenshot({path:path.join(artifacts,'name-preservation-failure.png')}).catch(error=>console.error('Name diagnostic screenshot failed: '+error.message));}assert.equal(data.value,'長い名前テスト','name preserved at '+stage);};
  await page.locator('#in-name').fill('長い名前テスト');
  await checkName('after-fill');
  await page.locator('[data-open-preferences]').first().click();
  await checkName('dialog-open');
  for(const theme of THEME_IDS)for(const fontSize of ['small','medium','large','xlarge'])for(const density of ['standard','compact']){
    for(const [key,value] of Object.entries({theme,fontSize,density})){await page.evaluate(stage=>window.__displayNameProbe.stage=stage,'change '+key+'='+value);await page.locator('[name="'+key+'"][value="'+value+'"]').check();await checkName('after '+key+'='+value);}combinations++;
    for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[560,800],[1280,800]]){
      await page.evaluate(stage=>window.__displayNameProbe.stage=stage,'resize '+width+'x'+height);await page.setViewportSize({width,height});await checkName('viewport '+width+'x'+height);const size=await fits(page);assert.ok(size.width<=width,`${theme}/${fontSize}/${density} overflow ${JSON.stringify(size)}`);assert.ok(size.dialog<=size.dialogClient+1,'dialog overflow');
    }
    if([1,4,6,12,18,24].includes(combinations)){await page.setViewportSize({width:combinations%2?320:390,height:844});await page.screenshot({path:path.join(artifacts,`settings-${theme}-${fontSize}-${density}.png`)});screenshots++;}
  }
  await page.locator('#preferences-close').click();await checkName('dialog-close');assert.equal(await page.locator('#in-name').inputValue(),'長い名前テスト');
  assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-open-preferences')),true);
  // 2.13.0: closing a dialog takes its history entry back one task later; a reload started before that
  // traversal completes is aborted (ERR_ABORTED), so wait until the entry is gone (no-op on older baselines).
  await page.waitForFunction(()=>!history.state?.dialogHistory);
  await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),THEME_IDS.at(-1));
  await page.locator('#btn-start').click();await openBoardAction(page,'board-preferences');
  await page.locator('#preferences-close').focus();await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.name),'theme');
  await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'preferences-close');
  await page.keyboard.press('Escape');assert.equal(await page.locator('#display-preferences').evaluate(el=>el.open),false);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'board-menu-toggle');
  const act=await page.locator('#act').evaluate(el=>el.innerHTML);
  await openBoardAction(page,'board-preferences');await page.locator('#preferences-reset').click();await page.locator('#preferences-close').click();
  assert.equal(await page.locator('#act').evaluate(el=>el.innerHTML),act);
  for(const tab of ['player','career','home']){await page.locator(`[data-main-view="${tab}"]`).click();await openBoardAction(page,'board-preferences');await setPreferences(page,'night','large','compact');await page.locator('#preferences-close').click();assert.equal(await page.locator(`[data-main-view="${tab}"]`).getAttribute('aria-current'),'page');}
  // Exercise retained training DOM/listeners after a touch-based setting change.
  for(let i=0;i<10&&await page.locator('#act .abrow').count()===0;i++)await page.locator('#act button:not([data-fa-sort]):not(:disabled)').first().click();
  assert.ok(await page.locator('#act .abrow').count()>0,'training allocation reached');
  await page.locator('#act .abrow[aria-disabled="false"]').first().click();
  const trainingMarkup=await page.locator('#act').evaluate(el=>el.innerHTML);
  await openBoardAction(page,'board-preferences');await setPreferences(page,'classic','large','compact');
  // The dialog's close event is queued after Escape and board-menu.js moves focus to the menu toggle there;
  // wait for it so the row focus below is not taken back before Enter (TEST-DISPLAY-ENTER-TIMEOUT-01).
  await page.evaluate(()=>{window.__preferencesClosed=false;document.getElementById('display-preferences').addEventListener('close',()=>{window.__preferencesClosed=true;},{once:true});});
  await page.keyboard.press('Escape');await page.waitForFunction(()=>window.__preferencesClosed===true,null,{timeout:5000});
  assert.equal(await page.locator('#act').evaluate(el=>el.innerHTML),trainingMarkup,'training DOM was rebuilt');
  await page.locator('#act .abrow[aria-disabled="false"]').first().focus();await page.keyboard.press('Enter');
  await page.waitForFunction(markup=>document.querySelector('#act').innerHTML!==markup,trainingMarkup,{timeout:5000}).catch(e=>{if(e.name!=='TimeoutError')throw e;});
  assert.notEqual(await page.locator('#act').evaluate(el=>el.innerHTML),trainingMarkup,'retained row listener works');
  for(const theme of THEME_IDS)for(const fontSize of ['small','medium','large','xlarge'])for(const density of ['standard','compact']){
    await openBoardAction(page,'board-preferences');await setPreferences(page,theme,fontSize,density);await page.keyboard.press('Escape');
    for(const [view,tabs] of [['home',[]],['player',['ability','traits']],['career',['stats','achievements','contract','yearly']]]){
      await page.locator(`[data-main-view="${view}"]`).click();
      for(const tab of tabs.length?tabs:[null]){
        if(tab)await page.locator(`[data-${view}-tab="${tab}"]`).click();
        for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[560,800],[1280,800]]){
          await page.setViewportSize({width,height});const size=await fits(page);assert.ok(size.width<=width,`${view}/${tab}/${theme}/${fontSize}/${density}: ${JSON.stringify(size)}`);
        }
      }
    }
    await expandBoard(page);await page.locator('#salary-detail-trigger').click();await page.locator('#salary-detail-panel').waitFor({state:'visible'});
    assert.ok((await fits(page)).width<=1280);await page.locator('#salary-detail-close').click();
  }
  await context.close();

  const loading=await browser.newContext(),lp=await loading.newPage();wire(lp);
  let releaseEngine;
  const engineGate=new Promise(resolve=>{releaseEngine=resolve;});
  await lp.route('**/src/engine/game.js',async route=>{await engineGate;await route.continue();});
  const loaded=lp.goto(`${target}/?seed=loading-test`);
  await lp.locator('#display-preferences').waitFor({state:'attached'});
  assert.equal(await lp.locator('#btn-start').isDisabled(),true,'start is gated until engine handlers exist');
  await lp.locator('#in-name').fill('読込中の入力');await lp.locator('[data-open-preferences]').first().click();await lp.locator('[name="theme"][value="night"]').check();await lp.keyboard.press('Escape');
  releaseEngine();await loaded;await lp.locator('#btn-start').click();await lp.locator('#board-menu-toggle').waitFor({state:'visible'});assert.equal(await lp.locator('html').getAttribute('data-theme'),'night');assert.ok((await lp.locator('#bd-name').innerText()).includes('読込中の入力'));await loading.close();

  const blocked=await browser.newContext();await blocked.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('storage disabled');}});});
  const bp=await blocked.newPage();wire(bp);await bp.goto(`${target}/?seed=storage-test`);await bp.locator('[data-open-preferences]').first().click();await bp.locator('[name="theme"][value="night"]').check();assert.equal(await bp.locator('#preferences-save-status').innerText(),'この端末には設定を保存できませんでした。');await bp.keyboard.press('Escape');await bp.locator('#btn-start').click();await bp.locator('#board').waitFor({state:'visible'});await blocked.close();
  const touch=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true}),tp=await touch.newPage();wire(tp);
  await tp.goto(`${target}/?seed=touch-test`);await tp.locator('[data-open-preferences]').first().tap();await tp.locator('[name="theme"][value="scoreboard"]').tap();await tp.locator('[name="fontSize"][value="large"]').tap();await tp.locator('[name="density"][value="compact"]').tap();await tp.locator('#preferences-close').tap();await tp.locator('#btn-start').tap();await openBoardAction(tp,'board-preferences',{touch:true});await tp.locator('#preferences-close').tap();assert.ok((await fits(tp)).width<=320);
  // Only the disclosure remains in the header; the panel is tested separately.
  const header=await tp.evaluate(()=>{const content=document.querySelector('#bd-top').getBoundingClientRect();return {left:content.left,right:content.right,buttons:['board-menu-toggle'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};})};});
  for(const box of header.buttons)assert.ok(box.width>=44&&box.height>=44&&box.left>=header.left-1&&box.right<=header.right+1,box.id+' visible touch target');
  for(let i=0;i<header.buttons.length;i++)for(let j=i+1;j<header.buttons.length;j++){const a=header.buttons[i],b=header.buttons[j];assert.ok(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,'wrapped header buttons overlap');}
  assert.ok(Math.abs(header.buttons.at(-1).right-header.right)<1,'menu is at the approved right edge');
  console.log('Current wrapped header geometry: '+JSON.stringify(header));
  await tp.screenshot({path:path.join(artifacts,`touch-${channel}-320.png`)});await touch.close();
  }

  if(!preview&&!process.argv.includes('--skip-careers')){
    const cases=[['yakyo-test-001','P'],['jp3-pitcher-02','P'],['jp3-pitcher-03','P'],['jp3-catcher-01','C'],['jp3-infielder-01','IF'],['jp3-outfielder-01','OF']];
    const onlySeed=process.argv.find(v=>v.startsWith('--only-seed='))?.slice(12);
    for(const [seed,pos] of cases.filter(([seed])=>!onlySeed||onlySeed.split(',').includes(seed))){
      const snapshots=[];
      for(const variant of ['baseline','candidate']){
        const ctx=await browser.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();wire(p);
        await p.goto(`${local}/${variant==='baseline'?'baseline/':''}?seed=${seed}`);await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);await p.locator(`#seg-pos [data-v="${pos}"]`).click();await p.locator('#in-name').fill('回帰テスト');await p.locator('#btn-start').click();
        const records=[],jerseyTotals={skips:0,pro:0,table:0,season:0};
        for(let step=0;step<2000;step++){
          if(variant==='candidate'&&step%17===0){
            const before=await p.evaluate(()=>window.__displayRegression());
            await openBoardAction(p,'board-preferences');await setPreferences(p,THEME_IDS[step%THEME_IDS.length],['small','medium','large'][step%3],step%2?'compact':'standard');await p.keyboard.press('Escape');
            assertSameCareer(await p.evaluate(()=>window.__displayRegression()),before,'preferences mutate game/RNG');
          }
          const result=await p.evaluate(({labels,texts,copySource,copy01Source,copy02Source,badgeSource,jerseySource,amateurSource,retireSource})=>{
            // PLY-01: the year-start number prompt is the only approved new step; confirm it with its main button, unrecorded.
            const jb=[...document.querySelectorAll('#act button:not([data-fa-sort])')].find(e=>!e.disabled&&/^背番号 \S+ (で入団する|にする)$/.test(e.innerText.trim()));if(jb){jb.click();return {skip:true};}
            const snapshot=window.__displayRegression();delete snapshot.state.version;if(snapshot.state.birthHighSchool)delete snapshot.state.birthHighSchool.createdVersion;
            for(const r of Object.values(snapshot.state.intlTraitResults||{}))delete r.personalStats;
            const action=document.querySelector('#act');
            // Compare all non-trait copy and full S/RNG. Only the approved trait
            // explanation lifetime/summary changes are normalized on a detached clone.
            let log=window.__displayLegacyYearLog?.()??document.querySelector('#log').cloneNode(true);
            if(window.__projectDecisionPresentation){const template=document.createElement('template');template.innerHTML=window.__projectDecisionPresentation(log.outerHTML,'log',snapshot.state);log=template.content.firstElementChild;}
            // Both sides: the approved UI-STAT-LAYOUT-01 batch 2 retirement stat tables become one comment each (no text).
            eval('('+retireSource+')')(log);
            const removeBadges=badgeSource?eval('('+badgeSource+')'):null;if(removeBadges)removeBadges(log);
            // #act stays live (innerText needs layout): strip the one verified title badge from the text only.
            let choices=window.__allocationComparison.areaText();if(removeBadges){const [label,...more]=removeBadges(action.cloneNode(true));if(more.length)throw Error('EVENT_BADGE_UNEXPECTED');if(label){if(!choices.startsWith(label+'イベント｜'))throw Error('EVENT_BADGE_TEXT');choices=choices.slice(label.length);}}
            // Candidate only: validate, remove the approved number display, then drop jerseyHistory (the only new state).
            const jerseyCounts=jerseySource?eval('('+jerseySource+')')(log,snapshot.state):null;if(jerseySource)delete snapshot.state.jerseyHistory;
            if(amateurSource){const fmt=eval('('+amateurSource+')'),ama=(snapshot.state.log||[]).filter(r=>!r.st),cells=[...log.querySelectorAll('td.ama-line')];if(cells.length){if(cells.length!==ama.length)throw Error('AMATEUR_235_ROWS');cells.forEach((cell,i)=>{if(cell.textContent!==fmt(ama[i].line))throw Error('AMATEUR_235_CELL');cell.textContent=`${ama[i].line}`;});}}
            const pro=snapshot.state.stage==='PRO';
            if(window.__hofDisplay&&snapshot.state.done)window.__projectHofLog(log,window.__hofDisplay());
            // Only the approved per-event statistics block; old result copy remains compared.
            for(const block of log.querySelectorAll('.intl-personal-stats'))block.remove();
            const lost={'ゴムゴムの腕、ついに限界':'rubber','結果で黙らせる':'cancer','一芸特化を返上':'onetool','イップス克服':'yips'};
            for(const card of log.querySelectorAll('.card')){
              const title=card.querySelector('h4')?.textContent||'',raw=title.replace(/^隠し(?:特性解放|称号|タイトル)[:：]/,'');
              const key=lost[title]||Object.keys(labels).find(k=>raw===labels[k]||['legend','mrteam','rainbow','hitterTC','pitcherTC','nitenichi'].includes(k)&&raw.endsWith(labels[k]))||(raw==='神カード'?'franchise':null);
              if(key){card.replaceChildren(document.createTextNode(card.dataset.traitName|| (raw==='神カード'||lost[title]?labels[key]:raw)));continue;}
              if(title==='キャリアプロフィール'){
                for(const paragraph of card.querySelectorAll('p.small'))if(paragraph.textContent===texts.intlace)paragraph.remove();
                const tags=[...card.querySelectorAll('.tag')];
                if(snapshot.state.traits.iron&&!tags.some(t=>t.textContent===labels.iron)){
                  const iron=document.createElement('span');iron.textContent=labels.iron;
                  const negative=tags.find(t=>['glass','scum','yips','distract','cancer','ambience','thief','latepractice'].some(k=>t.textContent===labels[k]));
                  if(negative)negative.before(document.createTextNode(' '),iron,document.createTextNode(' '));
                  else if(tags.length)tags.at(-1).after(document.createTextNode(' '),iron);
                  else{for(const n of card.childNodes)if(n.nodeType===Node.TEXT_NODE)n.nodeValue=n.nodeValue.replace('特性：（なし）','特性：');card.querySelector('br').before(iron);}
                }
              }
            }
            const copy01Only=copy01Source?eval('('+copy01Source+')'):text=>text,copy02=copy02Source?eval('('+copy02Source+')'):text=>text,copy01=text=>copy01Only(copy02(text));
            const state={...snapshot,text:(copySource?eval('('+copySource+')')(copy01(log.textContent),window.__displayMrPair()):copy01(log.textContent)).replace(/\s+/g,''),choices:copy01(choices)};
            if(snapshot.state.done)return {state,done:true,pro,jerseyCounts};
            const rows=[...action.querySelectorAll('.abrow')].filter(el=>el.getAttribute('aria-disabled')!=='true'&&!el.classList.contains('capped'));
            const buttons=[...action.querySelectorAll('button:not([data-fa-sort])')].filter(el=>!el.disabled&&!/元に戻す|すべてリセット/.test(el.innerText));
            const button=buttons.find(el=>el.innerText.trim().startsWith('通常投球'))||rows[0]||buttons.find(el=>/配分を確定|配分完了|次へ|完了/.test(el.innerText))||buttons.find(el=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(el.innerText))||buttons[0];
            if(!button)throw new Error('No actionable choice');
            button.click();return {state,done:false,pro,jerseyCounts};
          },{labels:TRAIT_LABELS,texts:TRAIT_TEXT,retireSource:tokenizeRetireTables.toString(),copySource:variant==='candidate'&&projectNames?projectDisplayNameCopy.toString():null,copy01Source:variant==='candidate'&&copy01?projectCopy01Batch2.toString():null,copy02Source:variant==='candidate'?copy02:null,badgeSource:variant==='candidate'&&eventBadge?removeEventBadges.toString():null,jerseySource:variant==='candidate'&&jersey?removeJerseyDisplay.toString():null,amateurSource:variant==='candidate'&&amateur235?formatAmateurResultLine.toString():null});
          if(result.skip){jerseyTotals.skips++;continue;}
          if(result.pro)jerseyTotals.pro++;if(result.jerseyCounts){jerseyTotals.table+=result.jerseyCounts.table;jerseyTotals.season+=result.jerseyCounts.season;}
          records.push(result.state);
          if(result.done)break;
          if(step===1999)throw new Error(`Career did not finish: ${seed}`);
        }
        // PLY-01: only pre-jersey baselines lack the prompt; modern baselines retain both sides and the existing projection checks.
        if(variant==='baseline'&&jersey)assert.equal(jerseyTotals.skips,0,'pre-jersey baseline has no number step');
        else{assert.equal(jerseyTotals.skips>0,jerseyTotals.pro>0,seed+' number step appears exactly when the career reaches a professional team');if(variant==='candidate'&&jersey&&jerseyTotals.pro>0){assert.ok(jerseyTotals.season>0&&jerseyTotals.table>0,seed+' number display projection ran');}}
        snapshots.push(records);await ctx.close();
      }
      const current=npb234?projectVerifiedNpbCareer(snapshots[1],snapshots[0]).career:snapshots[1];
      assertSameCareer(historicalCareer(current,{championmaker,franchiseProof:franchiseComparisonProof(current)}),historicalCareer(snapshots[0]),`${seed} gameplay/RNG differs`);
      const last=snapshots[0].at(-1);assert.ok(last.calls>0,'Actual game RNG must be instrumented');console.log(`Fixed career ${seed}/${pos}: ${snapshots[0].length} actions, RNG ${last.calls}, retirement ${last.state.year}, exact match`);
    }
  }
  if(!preview){assert.ok(legacyHofProjection?hofOracleRequests>0:hofOracleRequests===0,'HOF oracle is used only for legacy baselines');console.log(`HOF comparison: ${legacyHofProjection?'legacy frozen oracle':'modern strict retirement DOM'}; oracle requests ${hofOracleRequests}`);}
  console.log(`Console/HTTP errors: ${errors.length}`);
  if(errors.length)console.log(JSON.stringify(errors));
  assertSameCareer(errors,[],'Console or JS/CSS HTTP errors');console.log(`Display E2E passed (${channel}): ${combinations?`${combinations} combinations × 6 viewports, ${screenshots} screenshots`:'selected-seed career comparison'}. ${artifacts}`);
}catch(error){failure=error;console.error(error);}
finally{
  server.closeAllConnections();server.close();server.unref();
  // Bound cleanup of the test-owned Windows browser transport after assertions.
  await Promise.race([browser.close(),new Promise(resolve=>setTimeout(resolve,5000))]);
  process.exit(failure?1:0);
}
import {withApprovedBirthSnapshot} from './support/baseline-initial-potential.mjs';
import {instrumentRng} from './support/rng-instrument.mjs';
