import {useRepresentativeCases} from './support/representative-test-args.mjs';
import {closeTestBrowser} from './support/browser-cleanup.mjs';
import {assertUi20VersionStamps,currentUiBaselineVersion} from './support/ui-version-comparison.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {projectDecisionPresentation} from './support/decision-dom-comparison.mjs';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
import {assertSameCareer} from './support/first-difference.mjs';
import {allocationComparisonHook} from './support/allocation-comparison.mjs';
import {revertCopy02Batch2Source} from './support/copy-02-comparison.mjs';
const representative=useRepresentativeCases({values:['--output']});
const root=fileURLToPath(new URL('../',import.meta.url)),arg=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const baseline='eddc464d27087263d57665ade818930db8f58f25';
const out=path.resolve(arg('output')||path.join(os.tmpdir(),'ui-redesign-allocation'));await mkdir(out,{recursive:true});
const hook=`\nwindow.__recordedSteps=()=>typeof choiceRecorder==='undefined'?null:(choiceRecorder.snapshot()?.steps??null);window.__allocationUI=()=>({saved:gameView.decisionUI.homeScroll,view:gameView.decisionUI.view,id:gameView.decisionUI.current?.id});window.__allocationTrace=[];document.addEventListener('yakyujinsei:mainview',e=>window.__allocationTrace.push({event:e.detail,y:scrollY,height:document.documentElement.scrollHeight,ui:window.__allocationUI()}));window.__allocationDraws=[];careerRng.onDraw=value=>window.__allocationDraws.push({state:S.rngState,value});window.__phase3Pending=()=>choiceViews.get(S);window.__allocationProbe={get:()=>({state:JSON.parse(JSON.stringify(S)),rng:window.__allocationDraws.slice(),done:window.__allocationDone||0}),settle:()=>browserSave.settled(),fixture:(fixture,mode)=>{Object.assign(S,fixture);if(fixture.carry===null)delete S.carry;allocUI(mode,'配分テスト',()=>{window.__allocationDone=(window.__allocationDone||0)+1;choose('配分完了',[{t:'次へ',f:()=>{}}]);});}};`;
const server=createServer(async(req,res)=>{let rel=new URL(req.url,'http://local').pathname.slice(1)||'index.html',old=rel.startsWith('baseline/');if(old)rel=rel.slice(9)||'index.html';
 try{if(rel==='favicon.ico'){res.statusCode=204;return res.end();}if(rel.split('/').includes('..'))throw Error('path');let body=old?execFileSync('git',['show',`${baseline}:docs/${rel}`],{cwd:root,maxBuffer:30e6}):await readFile(path.join(root,'docs',rel));if(old&&rel==='src/config.js')body=currentUiBaselineVersion(body);if(rel==='src/engine/game.js')body=body.toString()+allocationComparisonHook+hook+'\nwindow.__projectDecisionPresentation='+projectDecisionPresentation.toString()+';';res.setHeader('Content-Type',rel.endsWith('.js')?'text/javascript; charset=utf-8':rel.endsWith('.css')?'text/css':rel.endsWith('.webp')?'image/webp':'text/html; charset=utf-8');res.end(body);}catch(e){res.statusCode=404;res.end(String(e));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
const {chromium}=createRequire(import.meta.url)(arg('playwright')||process.env.PLAYWRIGHT_MODULE||'playwright'),browser=await chromium.launch({headless:true,...(arg('browser')?{channel:arg('browser')}:{})});
const errors=[],cases=[],checks=[];const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const get=p=>p.evaluate(()=>window.__allocationProbe.get());
const dom=p=>p.evaluate(()=>window.__projectDecisionPresentation(document.getElementById('act').outerHTML,'act',window.__allocationProbe.get().state));
async function open(pos,old=false){const c=await browser.newContext({viewport:{width:1440,height:900}});await c.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});await p.goto(base+(old?'/baseline/':'/')+'?seed='+(pos==='P'?'jp3-pitcher-02':'jp3-infielder-01'));await p.waitForFunction(()=>!document.getElementById('btn-start').disabled);await p.locator('#in-name').fill('配分検証');await p.locator(`#seg-pos [data-v="${pos}"]`).click();await p.locator('#btn-start').click();await p.locator('#act button').filter({hasText:'トレーニング成果を割り振る'}).click();await p.evaluate(()=>window.__allocationProbe.settle());return{c,p};}
async function equal(a,b,label){assertSameCareer(assertUi20VersionStamps(await get(a)),assertUi20VersionStamps(await get(b)),label+' complete S/RNG');assert.equal(await dom(a),await dom(b),label+' original allocation DOM');
 const legacy=page=>page.evaluate(()=>({text:window.__allocationComparison.areaText(),choices:window.__allocationComparison.choices(),actions:[...document.querySelectorAll('#act .abrow,#act button:not(:disabled)')].map(node=>[window.__allocationComparison.action(node),window.__allocationComparison.action(node,'innerText')])}));
 assertSameCareer(await legacy(a),await legacy(b),label+' verified legacy labels/choices/rendered text');}
async function raised(page){await page.waitForTimeout(150);const dice=await page.evaluate(()=>{const row=document.getElementById('dice');if(!row)return null;const active=row.querySelector('.die.active:not(.used)'),box=row.getBoundingClientRect();return {remaining:row.querySelectorAll('.die:not(.used)').length,count:row.querySelectorAll('.die.active:not(.used)').length,y:active?new DOMMatrixReadOnly(getComputedStyle(active).transform).m42:null,clipped:active?active.getBoundingClientRect().top<box.top:false};});if(dice){assert.equal(dice.count,dice.remaining?1:0);if(dice.remaining){assert.equal(dice.y,-6,'only the current unspent die is raised');assert.equal(dice.clipped,false,'raised die has reserved space');}}}
async function action(a,b,operation){for(const p of [a,b])await p.evaluate(op=>{const act=document.getElementById('act');const el=op==='spend'?act.querySelector('.abrow[aria-disabled="false"]'):op==='undo'?[...act.querySelectorAll('button')].find(e=>e.textContent.includes('元に戻す')):op==='reset'?[...act.querySelectorAll('button')].find(e=>e.textContent==='すべてリセット'):act.querySelector('button.main:not(:disabled)');if(!el)throw Error('missing '+op);el.click();},operation);await equal(a,b,operation);await raised(a);}
let failure;
try{
 // The growth module itself must remain byte-for-byte (newline-normalized) unchanged, except the one
 // approved UI-DICE-ALLOC-01 line that outputs the existing hist read-only for the dice markers,
 // and the approved COPY-02 batch 2 (2.4.1) wording mapped back.
 const diceMarkerLine="        if(dice)r.dataset.allocatedDice=hist.filter(h=>h.abilityKey===k).map(h=>h.spent).join(',');\n";
 // QA-REPLAY-01 phase 2a (user decision Q3 2026-12-13): the choice-recorder insertions are reverted with their guard context
 // (a call moved before its guard no longer matches), once each.
 const core=[[',runWithResultView,recordInput=()=>{}}){',',runWithResultView}){'],["if(spend<=0)return;recordInput('r:'+k);archiveTraitResults();",'if(spend<=0)return;archiveTraitResults();'],["if(!live(u)||!hist.length)return;recordInput('u');const entry=hist.pop();",'if(!live(u)||!hist.length)return;const entry=hist.pop();'],["if(!live(reset)||!hist.length)return;recordInput('x');Object.assign(",'if(!live(reset)||!hist.length)return;Object.assign('],["return;completed=true;recordInput('a');return runWithResultView(",'return;completed=true;return runWithResultView(']].reduce((t,[from,to])=>{assert.equal(t.split(from).length,2,'approved QA-REPLAY 2a insertion in its context once: '+from);return t.replace(from,()=>to);},revertCopy02Batch2Source('player-ability.js',(await readFile(path.join(root,'docs/src/engine/player-ability.js'),'utf8')).replaceAll('\r\n','\n')));assert.equal(core.split(diceMarkerLine).length,2,'approved dice marker line once');assert.equal(core.replace(diceMarkerLine,''),execFileSync('git',['show',`${baseline}:docs/src/engine/player-ability.js`],{cwd:root,encoding:'utf8'}).replaceAll('\r\n','\n'));
 for(const pos of ['P','IF']){
  const {c,p}=await open(pos),reference=await open(pos,true);await equal(p,reference.p,'initial natural dice');await raised(p);
  await p.emulateMedia({reducedMotion:'reduce'});await raised(p);assert.equal(await p.locator('.die.active').evaluate(e=>getComputedStyle(e).transitionDuration),'0s','reduced motion retains the static cue without animation');await p.emulateMedia({reducedMotion:'no-preference'});
  for(const q of [p,reference.p]){await q.bringToFront();await q.locator('#act .abrow').first().focus();await frames(q);assert.equal(await q.locator('#act .abrow').first().evaluate(e=>e===document.activeElement),true,'native keyboard input targets the focused ability');await q.keyboard.press('Enter');assert.equal(await q.locator('#dice .die.used').count(),1,'native Enter consumes exactly one die');}await equal(p,reference.p,'native keyboard allocation');const before=await get(p);
  await p.evaluate(()=>{window.__allocationNodes=[...document.querySelectorAll('#act .abrow,#act button')];window.__allocationMarkup=document.getElementById('act').innerHTML;});
  for(const [width,height] of representative?[[390,844],[1280,720]]:[[320,568],[375,667],[390,844],[844,390],[1024,600],[768,1024],[1280,720],[1440,900]])for(const theme of representative?['standard']:THEME_IDS)for(const font of representative?['large']:['medium','large']){
   await p.setViewportSize({width,height});await p.evaluate(({theme,font})=>{document.documentElement.dataset.theme=theme;document.documentElement.dataset.fontSize=font;},{theme,font});await frames(p);
   const g=await p.evaluate(()=>{const act=document.getElementById('act'),rows=[...act.querySelectorAll('.abrow')],footer=document.getElementById('al-btm');const box=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height};};return{overflow:document.documentElement.scrollWidth>innerWidth,logVisible:getComputedStyle(document.getElementById('log')).display!=='none',rows:rows.map(r=>({...box(r),overflow:r.scrollWidth>r.clientWidth+1})),footer:getComputedStyle(footer).position,home:getComputedStyle(document.getElementById('view-home')).overflowY,confirmDisabled:act.querySelector('[data-allocation-confirm-placeholder]')?.disabled};});
   const compact=await p.locator('[data-allocation-action]').first().evaluate(e=>({height:e.getBoundingClientRect().height,line:Number.parseFloat(getComputedStyle(e).lineHeight),font:getComputedStyle(e).fontSize,previewFont:getComputedStyle(e.previousElementSibling).fontSize}));
   assert.equal(compact.font,compact.previewFont);assert.ok(compact.height<=compact.line+2,'allocation label has a single compact text line');
   assert.equal(g.overflow,false,JSON.stringify({width,height,theme,font,g}));assert.equal(g.logVisible,false);assert.equal(g.confirmDisabled,true);assert.ok(g.rows.every(r=>r.height>=44&&!r.overflow));if(width<700)assert.ok(g.rows.every(r=>Math.abs(r.x-g.rows[0].x)<1));if(height<=699)assert.equal(g.footer,'static');if(width>=1100&&height>=700)assert.equal(g.home,'auto');
   // Last row and all footer controls remain reachable with one main scroll area.
   await p.evaluate(()=>{document.getElementById('view-home').scrollTop=document.getElementById('view-home').scrollHeight;window.scrollTo(0,document.documentElement.scrollHeight);});await frames(p);
   await p.locator('#al-rows .abrow').last().evaluate(row=>row.scrollIntoView({block:'center'}));await frames(p);
   assert.equal(await p.locator('#al-rows .abrow').last().evaluate(row=>{const b=row.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('.abrow')===row;}),true,'last ability is not covered by the confirmation bar');
   await p.locator('#al-btm button').first().scrollIntoViewIfNeeded();assert.equal(await p.locator('#al-btm button').first().isVisible(),true);
   const scroll=await p.evaluate(()=>{window.__allocationBeforeNav={y:scrollY,boxes:Object.fromEntries(['app','game-body','game-main','main-nav','view-host','view-home','act'].map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),s=getComputedStyle(e);return[id,{top:r.top,height:r.height,position:s.position,cssTop:s.top,overflow:s.overflow,flex:s.flex}]}))};return{page:scrollY,home:document.getElementById('view-home').scrollTop};});
   const navigation=await p.locator('[data-main-view="player"]').boundingBox();assert.ok(navigation.y>=0&&navigation.y+navigation.height<=height,'navigation stays visible while reading the last ability');
   // Click the visible sticky navigation as a user would. Locator.click first
   // scrolls the element's layout position and would change the pre-click oracle.
   await p.mouse.click(navigation.x+navigation.width/2,navigation.y+navigation.height/2);assert.equal(await p.locator('#view-home').isVisible(),false);await p.locator('#decision-return').click();await frames(p);
   const restored=await p.evaluate(saved=>{const home=document.getElementById('view-home');return{actual:{page:scrollY,home:home.scrollTop},expected:{page:Math.min(saved.page,Math.max(0,document.documentElement.scrollHeight-innerHeight)),home:Math.min(saved.home,Math.max(0,home.scrollHeight-home.clientHeight))}};},scroll);
   assert.deepEqual(restored.actual,restored.expected,'dedicated return retains reading position (clamped only to current scroll bounds): '+await p.evaluate(()=>JSON.stringify({before:window.__allocationBeforeNav,trace:window.__allocationTrace.slice(-4),ui:window.__allocationUI(),nav:document.getElementById('main-nav').getBoundingClientRect().toJSON(),homeHeight:document.getElementById('view-home').scrollHeight,pageHeight:document.documentElement.scrollHeight})));
   assert.equal(await p.evaluate(()=>window.__allocationNodes.every(n=>n.isConnected)&&document.getElementById('act').innerHTML===window.__allocationMarkup),true);assert.deepEqual(await get(p),before);
   cases.push({pos,width,height,theme,font,status:'PASS'});
  }
  await p.setViewportSize({width:1280,height:720});await frames(p);
  await p.locator('[data-allocation-guide] summary').click();const draft=await get(p);await p.locator('[data-main-view="career"]').click();await p.locator('#decision-return').click();assert.equal(await p.locator('[data-allocation-guide]').getAttribute('open'),'');assert.deepEqual(await get(p),draft);
  // Normal navigation restores the dedicated pane's nonzero scroll position.
  await p.evaluate(()=>{document.getElementById('view-home').scrollTop=100;});const saved=await p.locator('#view-home').evaluate(e=>e.scrollTop);assert.ok(saved>0);await p.locator('[data-main-view="player"]').click();await p.locator('[data-main-view="home"]').click();await frames(p);assert.equal(await p.locator('#view-home').evaluate(e=>e.scrollTop),saved);
  await p.locator('[data-allocation-guide] summary').click();assert.equal(await p.locator('[data-allocation-guide]').getAttribute('open'),null);
  for(const [width,height] of representative?[]:[[320,568],[390,844],[844,390],[1280,720],[1440,900]]){await p.setViewportSize({width,height});await p.evaluate(()=>{document.getElementById('view-home').scrollTop=0;window.scrollTo(0,0);});await p.screenshot({path:path.join(out,`${pos}-${width}.png`),fullPage:false,animations:'disabled'});}
  await action(p,reference.p,'undo');await action(p,reference.p,'spend');await action(p,reference.p,'reset');
  // Real engine fixtures: rising costs, over potential, carry, caps and empty resources.
  const keys=pos==='P'?['vel','ctl','brk','sta']:['sta','con','pow','eye','spd','rng','fld','arm','cat'];
  const fixture=(value,potential,carry=0)=>({ab:Object.fromEntries(keys.map(k=>[k,value])),pot:Object.fromEntries(keys.map(k=>[k,potential])),carry:Object.fromEntries(keys.map(k=>[k,carry])),traits:{},age:20,stage:'HS'});
  // User regression: the last input reveals the native confirmation and retains native focus,
  // including after undo; presentation must keep the exact historical S/RNG.
  for(const [width,height] of representative?[[390,844]]:[[320,568],[390,844],[844,390],[1440,900]])for(const mode of [{dice:[1,2]},{pool:2}]){
   await p.setViewportSize({width,height});
   for(const q of [p,reference.p])await q.evaluate(v=>window.__allocationProbe.fixture(v.state,v.mode),{state:fixture(40,62),mode});
   await action(p,reference.p,'spend');await frames(p);
   assert.equal(await p.locator('#al-btm .main:not(:disabled)').count(),0,'partial allocation never exposes confirmation');
   await p.evaluate(()=>{window.scrollTo(0,0);document.getElementById('view-home').scrollTop=0;});
   for(const operation of ['spend','undo','spend']){
    await action(p,reference.p,operation);await frames(p);
    if(operation==='undo')continue;
    const visibility=await p.locator('#al-btm .main:not(:disabled)').evaluate(button=>{const b=button.getBoundingClientRect(),nav=document.getElementById('main-nav').getBoundingClientRect();return {focused:document.activeElement===document.querySelector('#al-btm button'),top:b.top,bottom:b.bottom,navBottom:nav.bottom,height:innerHeight,hit:button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};});
    assert.ok(visibility.focused&&visibility.hit&&visibility.top>=visibility.navBottom-1&&visibility.bottom<=height+1,'completed allocation reveals confirmation and retains native undo focus: '+JSON.stringify({pos,width,height,mode,visibility}));
    const spacing=await p.locator('#al-btm').evaluate(footer=>{const win=footer.ownerDocument.defaultView,outer=footer.parentElement,probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;padding-bottom:calc(var(--card-padding-y) + env(safe-area-inset-bottom,0px))';document.body.append(probe);const expected=parseFloat(win.getComputedStyle(probe).paddingBottom),actual=parseFloat(win.getComputedStyle(footer).paddingBottom)+parseFloat(win.getComputedStyle(outer).paddingBottom);probe.remove();return{actual,expected};});
    assert.ok(Math.abs(spacing.actual-spacing.expected)<=1,'allocation uses one normal event-sized bottom inset: '+JSON.stringify(spacing));
    if(width===390){
     const unchanged=await get(p);
     // Controlled viewport signal, not a claim of real Safari chrome emulation.
     await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-100});visualViewport.dispatchEvent(new Event('resize'));});await frames(p);await frames(p);
     const b=await p.locator('#al-btm .main').boundingBox();assert.ok(b.y+b.height<=height-100+1,'completion follows the actual reduced visual viewport');
     assert.ok(height-100-b.y-b.height<=spacing.expected+2,'visual viewport compensation does not become an extra blank padding area');
     assert.deepEqual(await get(p),unchanged,'viewport changes never spend, confirm or draw RNG');
     await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});await frames(p);await frames(p);
     await p.evaluate(()=>{document.getElementById('al-btm').style.bottom='100px';Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-100});visualViewport.dispatchEvent(new Event('resize'));});await frames(p);await frames(p);
     assert.equal(await p.evaluate(()=>document.documentElement.style.getPropertyValue('--allocation-viewport-gap')),'','no compensation when native layout already clears the reduced viewport');
     await p.evaluate(()=>{const footer=document.getElementById('al-btm');footer.style.removeProperty('bottom');if(!footer.getAttribute('style'))footer.removeAttribute('style');delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});await frames(p);await frames(p);
     await p.evaluate(()=>{window.__allocationViewportScrolls=0;window.__allocationOriginalScroll=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(...args){if(this.id==='al-btm')window.__allocationViewportScrolls++;return window.__allocationOriginalScroll.apply(this,args);};visualViewport.dispatchEvent(new Event('resize'));});await frames(p);
     assert.equal(await p.evaluate(()=>window.__allocationViewportScrolls),0,'a fully visible confirmation never triggers another scroll');
     assert.equal(await p.evaluate(()=>document.documentElement.style.getPropertyValue('--allocation-viewport-gap')),'','expanded viewport clears the obsolete offset');
     await p.evaluate(()=>{document.dispatchEvent(new WheelEvent('wheel'));visualViewport.dispatchEvent(new Event('resize'));});await frames(p);
     assert.equal(await p.evaluate(()=>window.__allocationViewportScrolls),0,'manual interaction stops completion follow-up scrolling');
     await p.evaluate(()=>{Element.prototype.scrollIntoView=window.__allocationOriginalScroll;});
    }
   }
   if(width===390){
    const done=(await get(p)).done;
    for(const q of [p,reference.p])await q.keyboard.press('Enter');await equal(p,reference.p,'Enter after completion retains native undo behavior');
    assert.equal((await get(p)).done,done,'completion scrolling never moves Enter onto confirmation');
    await action(p,reference.p,'spend');await frames(p);
   }
   if(width===390&&!mode.dice)await p.screenshot({path:path.join(out,pos+'-390-points-confirm.png'),animations:'disabled'});
   const completed=(await get(p)).done;
   if(width===390){await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:innerHeight-100});visualViewport.dispatchEvent(new Event('resize'));});await frames(p);await frames(p);}
   const confirmationVisible=await p.locator('#al-btm .main:not(:disabled)').evaluate(node=>{const r=node.getBoundingClientRect();return r.top>=document.getElementById('main-nav').getBoundingClientRect().bottom&&r.bottom<=(visualViewport.offsetTop+visualViewport.height);});
   if(confirmationVisible)assert.equal(await p.locator('#decision-jump').isVisible(),false,'footer compensation hides a stale navigation arrow once confirmation fits');
   try{await p.locator('#al-btm .main:not(:disabled)').click();}catch(error){
    const diagnostic=await p.evaluate(()=>{const box=e=>e?.getBoundingClientRect().toJSON();return{viewport:{height:innerHeight,visual:visualViewport.height,offset:visualViewport.offsetTop},jump:{hidden:document.getElementById('decision-jump').hidden,style:document.getElementById('decision-jump').style.cssText,box:box(document.getElementById('decision-jump'))},act:box(document.getElementById('act')),footer:box(document.getElementById('al-btm')),controls:[...document.querySelectorAll('#al-btm button,#al-rows .abrow')].map(e=>({text:e.textContent.slice(0,50),disabled:e.disabled,aria:e.getAttribute('aria-disabled'),box:box(e)}))};});
    await writeFile(path.join(out,'confirm-navigation-failure.json'),JSON.stringify({pos,width,height,mode,diagnostic},null,2));await p.screenshot({path:path.join(out,'confirm-navigation-failure.png')});console.error(JSON.stringify({pos,width,height,mode,diagnostic}));throw error;
   }
   await reference.p.locator('#al-btm .main:not(:disabled)').click();await equal(p,reference.p,'visible native confirm pointer click');
   assert.equal((await get(p)).done,completed+1,'the visible confirmation is clickable exactly once');
   if(width===390){await p.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});await frames(p);}
   const eventPadding=await p.locator('#act').evaluate(node=>({actual:parseFloat(getComputedStyle(node).paddingBottom),normal:parseFloat(getComputedStyle(node).getPropertyValue('--card-padding-y')),allocation:node.hasAttribute('data-allocation-session')}));
   assert.equal(eventPadding.allocation,false);assert.equal(eventPadding.actual,eventPadding.normal,'normal event action padding is unchanged in the headless browser (safe area zero)');
   checks.push({pos,width,height,mode:mode.dice?'dice':'points',completionScroll:'PASS',undoAndCompleteAgain:'PASS'});
  }
  const variants=[{name:'dice-cost-potential',state:fixture(pos==='P'?66:72,60),mode:{dice:[1,6,2]}},{name:'point-cost-potential',state:fixture(pos==='P'?66:72,60),mode:{pool:5}},{name:'carry-cap-discard',state:{...fixture(80,80),ab:{...fixture(80,80).ab,[keys[0]]:79},carry:{[keys[0]]:pos==='P'?6:2}},mode:{pool:4}},{name:'all-cap-dice',state:fixture(80,80),mode:{dice:[6,2]}},{name:'empty-dice',state:{...fixture(40,62),carry:null},mode:{dice:[]}},{name:'empty-points',state:fixture(40,62),mode:{pool:0}}];
  for(const v of representative?variants.slice(0,2):variants){for(const q of [p,reference.p])await q.evaluate(v=>window.__allocationProbe.fixture(v.state,v.mode),v);await equal(p,reference.p,v.name+' initial');
   const recordedBefore=(await p.evaluate(()=>window.__recordedSteps())).length,probed=!v.name.startsWith('empty')&&!v.name.startsWith('all-cap');
   // Rows of the first render still carry their handlers; every later render replaces them, so they end up stale.
   await p.evaluate(()=>{window.__staleAllocation=[...document.querySelectorAll('#act .abrow')];});
   assert.equal(await p.locator('#view-home').getAttribute('data-allocation-open'),'');
   if(!v.name.startsWith('empty')&&!v.name.startsWith('all-cap')){await action(p,reference.p,'spend');await action(p,reference.p,'undo');await action(p,reference.p,'spend');await action(p,reference.p,'reset');}
   for(let i=0;i<10;i++){if(await p.locator('#al-btm .main:not(:disabled)').count())break;await action(p,reference.p,'spend');if(i===9)throw Error('not confirmable');}
   await p.evaluate(()=>{window.__staleAllocation.push(...document.querySelectorAll('#al-btm button'));});
   const beforeConfirm=await get(p);for(const q of [p,reference.p])await q.evaluate(()=>{const button=document.querySelector('#al-btm .main:not(:disabled)');button.click();button.click();});await equal(p,reference.p,v.name+' stale duplicate confirmation');assert.equal((await get(p)).done,beforeConfirm.done+1);assert.equal(await p.locator('#view-home').getAttribute('data-allocation-open'),null);assert.equal(await p.locator('#log').isVisible(),true);
   // QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9): the recorder saw each accepted row/undo/reset and one confirm, in order;
   // the duplicate confirm and every control of the finished panel (rows, undo, reset, confirm) record nothing and change nothing.
   const afterConfirm=await get(p);await p.evaluate(()=>{for(const node of window.__staleAllocation)node.click();});assert.deepEqual(await get(p),afterConfirm,v.name+' stale allocation controls change nothing');
   if(probed)assert.ok(await p.evaluate(()=>window.__staleAllocation.some(node=>node.classList.contains('abrow')&&node.onclick)),v.name+' a stale row with a handler was clicked');
   const recorded=(await p.evaluate(()=>window.__recordedSteps())).slice(recordedBefore).join(' ');
   assert.match(recorded,probed?/^r:[a-z]+ u r:[a-z]+ x( r:[a-z]+)* a$/:/^(r:[a-z]+ )*a$/,v.name+' recorded allocation steps: '+recorded);
   checks.push({pos,fixture:v.name,status:'PASS'});
  }
  if(representative){
   await c.close();
   await reference.c.close();
   console.log('PASS '+pos+': representative layouts and exact dice/point allocation, undo/reset and once-only confirmation');
   continue;
  }
  // UI-DICE-ALLOC-01: pips, markers from data-allocated-dice, the hover/focus preview, fly-in, labels and the announcer.
  await p.setViewportSize({width:1280,height:720});await p.evaluate(()=>{document.documentElement.dataset.theme='standard';document.documentElement.dataset.fontSize='medium';});await p.emulateMedia({reducedMotion:'no-preference'});await p.mouse.move(1,1);
  const visual=()=>p.evaluate(()=>{const act=document.getElementById('act'),shown=n=>!!n&&getComputedStyle(n).display!=='none',status=act.querySelector('[data-allocation-status]');return{
   dice:[...act.querySelectorAll('#dice .die')].map(d=>({text:d.textContent,pips:d.querySelector(':scope > [data-allocation-pips]')?.dataset.allocationPips,color:getComputedStyle(d).color})),
   rows:[...act.querySelectorAll('#al-rows .abrow')].map(r=>({key:r.dataset.abilityKey,name:r.querySelector('.nm').textContent,label:r.getAttribute('aria-label'),list:r.dataset.allocatedDice,markers:[...r.querySelectorAll('.nm > [data-allocation-dice-markers] > [data-allocation-pips]')].map(n=>n.dataset.allocationPips).join(','),next:r.querySelector(':scope > [data-allocation-next-die]')?.dataset.allocationPips||null,nextShown:shown(r.querySelector(':scope > [data-allocation-next-die]'))})),
   status:{text:status.textContent,role:status.getAttribute('role'),live:status.getAttribute('aria-live')},announcer:act.querySelector(':scope > [data-allocation-announcer]')?.textContent??null,
   flyers:document.querySelectorAll('body > [data-allocation-flyer]').length,flyersInAct:act.querySelectorAll('[data-allocation-flyer]').length};});
  const row=key=>p.locator(`#al-rows .abrow[data-ability-key="${key}"]`),byKey=(v,key)=>v.rows.find(r=>r.key===key);
  const center=async key=>{await row(key).scrollIntoViewIfNeeded();const b=await row(key).boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
  const seven=[5,4,5,6,2,3,1],start={...fixture(40,62),ab:{...fixture(40,62).ab,[keys[1]]:80}};
  await p.evaluate(v=>window.__allocationProbe.fixture(v.state,v.mode),{state:start,mode:{dice:seven}});await frames(p);
  let v=await visual();
  assert.deepEqual(v.dice.map(d=>[d.text,d.pips]),seven.map(n=>[String(n),String(n)]),'each die carries its own pip graphic');assert.ok(v.dice.every(d=>d.color==='rgba(0, 0, 0, 0)'),'the digit stays as text but is not drawn');
  for(const r of v.rows)assert.deepEqual([r.label,r.next,r.markers,r.list],r.key===keys[1]?[r.name+'：上限に達しました',null,'','']:[r.name+'に5のサイコロを割り当てる','5','',''],r.key+' initial label and preview');
  assert.deepEqual([v.status.role,v.status.live,v.announcer],[null,null,''],'only the persistent announcer is a live region');assert.ok(v.rows.every(r=>!r.nextShown),'no preview without hover or focus');
  await p.mouse.move(...await center(keys[0]));await frames(p);assert.equal(byKey(await visual(),keys[0]).nextShown,true,'hover shows the current die');
  await p.mouse.click(...await center(keys[0]));await frames(p);v=await visual();
  assert.match(await p.evaluate(()=>document.querySelector('style[data-allocation-next-suppressed]').textContent),new RegExp(`data-ability-key="${keys[0]}"`),'mouse allocation hides the preview of the used row');
  assert.deepEqual([byKey(v,keys[0]).list,byKey(v,keys[0]).markers,byKey(v,keys[0]).next,byKey(v,keys[0]).nextShown],['5','5','4',false],'marker added; the used row hides the next die while the pointer stays');
  assert.deepEqual([v.flyers,v.flyersInAct],[1,0],'fly-in runs outside the snapshot areas');await p.waitForTimeout(450);assert.equal((await visual()).flyers,0,'fly-in is removed after it finishes');
  await row(keys[3]).click();assert.equal((await visual()).flyers,1);await p.evaluate(()=>window.dispatchEvent(new Event('scroll')));
  assert.deepEqual(await p.evaluate(key=>[document.querySelectorAll('[data-allocation-flyer]').length,document.querySelector(`[data-ability-key="${key}"] [data-allocation-dice-markers] > :last-child`).getAnimations().length],keys[3]),[0,0],'a scroll ends the fly-in and shows the marker');
  await row(keys[3]).click();await row(keys[3]).click();assert.deepEqual(await p.evaluate(()=>document.querySelectorAll('[data-allocation-flyer]').length),1,'a second allocation within the flight replaces the first fly-in');
  await p.waitForTimeout(450);for(let i=0;i<3;i++)await p.locator('#al-btm button',{hasText:'元に戻す'}).click();assert.equal(byKey(await visual(),keys[3]).markers,'','undo the extra allocations');
  await p.mouse.move(...await center(keys[2]));await frames(p);assert.equal(byKey(await visual(),keys[2]).nextShown,true,'another row previews the next die');
  await p.mouse.move(...await center(keys[0]));await frames(p);assert.equal(byKey(await visual(),keys[0]).nextShown,true,'leaving the used row restores its preview');
  await row(keys[2]).focus();await p.keyboard.press('Enter');v=await visual();assert.deepEqual([byKey(v,keys[2]).markers,byKey(v,keys[2]).nextShown],['4',false],'keyboard allocation hides the preview on the focused row');
  assert.notEqual(await p.evaluate(()=>document.querySelector('style[data-allocation-next-suppressed]').textContent),'');await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>document.querySelector('style[data-allocation-next-suppressed]').textContent),'','moving focus away releases the hidden preview');
  // Mixed input (PR #160 review): after a keyboard allocation, moving only the mouse keeps the focused row's preview hidden;
  // focus leaving the row (Tab, or a blur to the document) releases it.
  const suppressedKey=()=>p.evaluate(()=>document.querySelector('style[data-allocation-next-suppressed]').textContent.match(/data-ability-key="([^"]+)"/)?.[1]??null);
  await p.mouse.click(...await center(keys[2]));await frames(p);assert.equal(await suppressedKey(),keys[2],'pointer: mouse allocation hides the used row');
  await p.mouse.move(...await center(keys[0]));await frames(p);assert.equal(await suppressedKey(),null,'pointer: only the pointer leaving the used row releases it');
  await p.mouse.move(...await center(keys[2]));await frames(p);assert.equal(byKey(await visual(),keys[2]).nextShown,true,'pointer: hovering the used row again previews the next die');
  await p.locator('#al-btm button',{hasText:'元に戻す'}).click();await p.mouse.move(1,1);await frames(p);
  for(const [leave,key] of [['Tab','Enter'],['blur','Space']]){
   await row(keys[2]).focus();await p.keyboard.press(key);await frames(p);
   assert.equal(await p.evaluate(()=>document.activeElement?.dataset.abilityKey),keys[2],leave+': keyboard allocation keeps focus on the used row');
   await p.mouse.move(...await center(keys[0]));await frames(p);await p.mouse.move(1,1);await frames(p);
   assert.deepEqual([await suppressedKey(),byKey(await visual(),keys[2]).nextShown],[keys[2],false],leave+': moving only the mouse keeps the keyboard-used row hidden');
   if(leave==='Tab')await p.keyboard.press('Tab');else await p.evaluate(()=>document.activeElement.blur());await frames(p);
   assert.equal(await suppressedKey(),null,leave+': focus leaving the keyboard-used row releases the hidden preview');
   await p.locator('#al-btm button',{hasText:'元に戻す'}).click();await p.mouse.move(1,1);await frames(p);
  }
  // Enter on a capped row allocates nothing; it must not mark a later click without a pointerdown as a keyboard allocation.
  await row(keys[1]).focus();await p.keyboard.press('Enter');await row(keys[0]).evaluate(e=>e.click());await frames(p);assert.equal(await suppressedKey(),keys[0],'a click without pointerdown still hides the used row');
  await p.mouse.move(...await center(keys[3]));await frames(p);assert.equal(await suppressedKey(),null,'Enter on a capped row does not turn a later click into a keyboard allocation');
  await p.locator('#al-btm button',{hasText:'元に戻す'}).click();await p.mouse.move(1,1);await frames(p);
  assert.equal(byKey(await visual(),keys[2]).markers,'4','the mixed-input checks leave only the earlier keyboard allocation');
  await p.waitForTimeout(450);assert.equal((await visual()).flyers,0);await p.emulateMedia({reducedMotion:'reduce'});await p.mouse.click(...await center(keys[0]));v=await visual();assert.deepEqual([byKey(v,keys[0]).markers,v.flyers],['5,5',0],'reduced motion shows the marker without fly-in');await p.emulateMedia({reducedMotion:'no-preference'});
  await p.locator('#al-btm button',{hasText:'元に戻す'}).click();assert.equal(byKey(await visual(),keys[0]).markers,'5','undo removes the last marker');
  await p.locator('#al-btm button',{hasText:'すべてリセット'}).click();v=await visual();assert.ok(v.rows.every(r=>r.markers===''&&r.list===''),'reset clears every marker');
  for(let i=0;i<seven.length;i++){assert.equal((await visual()).announcer,'','no announcement while dice remain');await row(keys[0]).click();}
  v=await visual();assert.equal(byKey(v,keys[0]).markers,seven.join(','),'seven markers in allocation order');assert.equal(v.announcer,v.status.text,'completion is announced once with the status text');assert.match(v.status.text,/配分内容を確認して確定してください$/);
  for(const r of v.rows)assert.deepEqual([r.label,r.next],[r.key===keys[1]?r.name+'：上限に達しました':r.name,null],r.key+' label after the dice run out');
  await p.locator('#al-btm button',{hasText:'元に戻す'}).click();assert.equal((await visual()).announcer,'','undo re-arms the announcement');await row(keys[0]).click();v=await visual();assert.equal(v.announcer,v.status.text,'a second completion is announced again');
  await p.mouse.move(1,1);await p.waitForTimeout(450);
  for(const [width,height] of [[320,568],[390,844],[1280,720]])for(const font of ['medium','large']){
   await p.setViewportSize({width,height});await p.evaluate(font=>{document.documentElement.dataset.fontSize=font;},font);await frames(p);
   const m=await p.evaluate(([full,plain])=>{const box=e=>e.getBoundingClientRect(),a=document.querySelector(`#al-rows .abrow[data-ability-key="${full}"]`),b=document.querySelector(`#al-rows .abrow[data-ability-key="${plain}"]`),marks=[...a.querySelectorAll('[data-allocation-dice-markers] > *')].map(box);
    return{tops:marks.map(r=>Math.round(r.top)),lastRight:marks.at(-1).right,val:box(a.querySelector('.val')).left,nm:box(a.querySelector('.nm')).height,plainNm:box(b.querySelector('.nm')).height,rowHeight:box(a).height,plainRow:box(b).height};},[keys[0],keys[2]]);
   assert.equal(new Set(m.tops).size,1,`${width} ${font}: seven markers stay on one line`);assert.ok(m.lastRight<=m.val,`${width} ${font}: markers do not overlap the value`);
   assert.ok(Math.abs(m.nm-m.plainNm)<1&&Math.abs(m.rowHeight-m.plainRow)<1,`${width} ${font}: markers keep the row height `+JSON.stringify(m));
  }
  for(const theme of THEME_IDS){await p.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);await frames(p);
   const colors=await p.evaluate(()=>{const probe=document.createElement('span');document.getElementById('act').append(probe);probe.style.color='var(--chalk)';const chalk=getComputedStyle(probe).color;probe.style.color='var(--dice-six)';const six=getComputedStyle(probe).color;probe.remove();
    return{chalk,six,pips:[...document.querySelectorAll('#act [data-allocation-pips]')].map(n=>[n.dataset.allocationPips,getComputedStyle(n).color])};});
   assert.ok(colors.pips.length>=14&&colors.pips.every(([value,color])=>color===(value==='6'?colors.six:colors.chalk)),theme+': pips use --chalk and six uses --dice-six');}
  await p.evaluate(()=>{document.documentElement.dataset.theme='standard';document.documentElement.dataset.fontSize='medium';});
  assert.deepEqual(await p.evaluate(()=>{const found=[];for(const sheet of document.styleSheets){let rules;try{rules=sheet.cssRules;}catch{continue;}const walk=(list,media)=>{for(const rule of list){if(rule.cssRules&&rule.media)walk(rule.cssRules,rule.media.mediaText);else if(rule.selectorText?.includes('data-allocation-next-die')&&rule.style.display==='block')found.push(media);}};walk(rules,null);}return found;}),['(hover: hover)'],'the preview is shown only under (hover: hover), never on touch-only devices');
  assert.deepEqual(await p.evaluate(([full,plain])=>{const state=window.__allocationProbe.get().state,check=mutate=>{const clone=document.getElementById('act').cloneNode(true);mutate(clone);try{window.__projectDecisionPresentation(clone.outerHTML,'act',state);return 'accepted';}catch(e){return /^PHASE3_ALLOCATION_/.test(e.message)?'rejected':e.message;}};
   return [check(()=>{}),check(c=>{c.querySelector('#dice .die > [data-allocation-pips]').dataset.allocationPips='2';}),check(c=>{c.querySelector(`[data-ability-key="${full}"] [data-allocation-dice-markers]`).remove();}),
    check(c=>{const r=c.querySelector(`[data-ability-key="${full}"]`);r.setAttribute('aria-label',r.querySelector('.nm').textContent+'に現在のサイコロを割り当てる');}),check(c=>{c.querySelector(':scope > [data-allocation-announcer]').textContent='X';}),
    check(c=>{const n=c.querySelector('[data-allocation-pips]').cloneNode();n.dataset.allocationNextDie='';c.querySelector(`[data-ability-key="${plain}"]`).append(n);})];},[keys[0],keys[2]]),['accepted','rejected','rejected','rejected','rejected','rejected'],'projection accepts the real dice UI and rejects corrupted pips, markers, labels, announcer and preview');
  checks.push({pos,diceVisuals:'PASS'});
  // Projection must reject plausible but incorrect preview and resource values.
  for(const q of [p,reference.p])await q.evaluate(v=>window.__allocationProbe.fixture(v,{pool:3}),fixture(60,62));await equal(p,reference.p,'negative-control setup');
  assert.deepEqual(await p.evaluate(()=>['[data-allocation-preview]','[data-allocation-status]'].map(selector=>{const clone=document.getElementById('act').cloneNode(true);clone.querySelector(selector).textContent='今回 60 → 80（+20）';try{window.__projectDecisionPresentation(clone.outerHTML,'act',window.__allocationProbe.get().state);return false;}catch(e){return /^PHASE3_ALLOCATION_/.test(e.message);}})),[true,true]);
  const protectedState=await get(p);
  assert.deepEqual(await p.evaluate(()=>['[data-allocation-preview]','[data-allocation-status]','[data-allocation-confirm-placeholder]'].map(selector=>{const node=document.querySelector(selector),text=node.textContent,disabled=node.disabled;try{if(node.tagName==='BUTTON')node.disabled=false;else node.textContent='CORRUPTED';try{window.__allocationComparison.areaText();return false;}catch(e){return /^PHASE3_ALLOCATION_/.test(e.message);}}finally{node.textContent=text;if(node.tagName==='BUTTON')node.disabled=disabled;}})),[true,true,true],'legacy text adapter rejects corrupted preview/resource and enabled placeholder');
  assertSameCareer(await get(p),protectedState,'comparison adapters and negative controls never change S/RNG');
  await reference.c.close();await c.close();console.log('PASS '+pos+': 64 layouts, exact natural and six native fixture S/RNG, undo/reset, retained nodes, return/scroll, once-only confirmation and dice visuals');
 }
 assert.deepEqual(errors,[]);
}catch(e){failure=e;console.error(e.stack);}finally{
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
 try{await closeTestBrowser(browser);}catch(error){failure??=error;console.error(error.stack);}
 await writeFile(path.join(out,'summary.json'),JSON.stringify({status:failure?'FAIL':'PASS',baseline,cases,checks,errors,failure:failure?.stack},null,2));
}
if(failure)throw failure;
process.exit(0);
