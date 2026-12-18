// UX-MOBILE-01 I-1 batch 2: readability and touch targets in the mobile layout.
// Mobile (320/390px) x 4 font sizes: every visible text is at least 12px on the title screen, in play (event cards with
// their details open, allocation rows), on the player/career tabs and in the open board menu; the save "タイトルへ"
// button, the event card <summary> and #seed-show are at least 44px tall. Each theme is checked once at 320px/small.
// Desktop (1280px, medium): the 13 --fs-* tokens keep their pre-change sizes. The guide page shares the floor.
// The ★ badge of .event-important is an icon (its label is screen-reader only) and is outside the 12px rule, as are the
// pitcher's four-column salary/TJ values (approved exception). The floor is guaranteed from 320px wide.
// No project dependency: pass --playwright=<installed package directory> when needed.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
import {PREFERENCES_STORAGE_KEY} from '../docs/src/ui/preferences.js';

const arg=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const root=fileURLToPath(new URL('../',import.meta.url));
const pw=createRequire(import.meta.url)(arg('playwright')||'playwright');
const FONT_SIZES=['small','medium','large','xlarge'];
const TOKENS={'--fs-3xs':8,'--fs-2xs':10,'--fs-xs':11,'--fs-sm':12,'--fs-md':13,'--fs-lg':14,'--fs-xl':15,'--fs-2xl':16,'--fs-3xl':18,'--fs-4xl':20,'--fs-5xl':24,'--fs-6xl':28,'--fs-7xl':34};

const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(rel.split('/').includes('..'))throw Error('path');
  const body=await readFile(path.join(root,'docs',rel));
  res.setHeader('Content-Type',types[path.extname(rel)]||'application/octet-stream');res.end(body);
}catch(e){res.statusCode=404;res.end(String(e));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/`;

// Visible elements that own text, with computed font-size under 12px.
const smallText=()=>{
  const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).join('.'):'');
  const out=[];
  for(const e of document.querySelectorAll('body *')){
    if(e.closest('[hidden],dialog:not([open]),.event-important'))continue;
    // Approved exception: the pitcher's four-column salary/TJ values keep clamp(10px,2.8vw,...) so extreme values fit at 320px.
    if(e.matches('#bd-grid[data-pitcher="true"] :is(#bd-sal,#bd-tj-gauge)'))continue;
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none')continue;
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
    const size=parseFloat(s.fontSize);if(size<12-0.01)out.push(`${name(e)} ${size}px "${e.textContent.trim().slice(0,16)}"`);
  }
  return out;
};
// Visible touch targets shorter than 44px.
const smallTargets=()=>{
  const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).join('.'):'');
  const out=[];
  for(const e of document.querySelectorAll('button,a[href],summary,input:not([type=radio]):not([type=checkbox]):not([type=hidden]),select,textarea,[role=button]')){
    if(e.closest('[hidden],dialog:not([open])'))continue;
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none')continue;
    if(r.height<44-0.01)out.push(`${name(e)} h=${Math.round(r.height*10)/10} "${e.textContent.trim().slice(0,16)}"`);
  }
  return out;
};
// Yearly rows whose year/team block wrapped below the ▸ marker.
const wrappedYearRows=()=>[...document.querySelectorAll('summary.ui-yearly-card-head')].filter(e=>e.getBoundingClientRect().height>0).flatMap(e=>{
  const who=e.querySelector('.ui-yearly-who'),s=getComputedStyle(e),offset=who.getBoundingClientRect().top-e.getBoundingClientRect().top-parseFloat(s.paddingTop);
  return offset>parseFloat(s.fontSize)/2?[`${who.textContent.trim()} offset=${Math.round(offset)}`]:[];
});
// Summaries whose top or bottom edge is covered by another element (the negative margin overlaps the next block).
const coveredSummaries=selector=>[...document.querySelectorAll(selector)].filter(e=>e.getBoundingClientRect().height>0&&!e.closest('[hidden]')).flatMap(e=>{
  // Cards are tilted (-.8deg), so sample the horizontal centre, 4px inside the bounding box (the overlap is 8px).
  e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=r.left+r.width/2;
  return [r.top+4,r.bottom-4].filter(y=>!e.contains(document.elementFromPoint(x,y))).map(y=>{const h=document.elementFromPoint(x,y);return `${e.textContent.trim().slice(0,12)} y=${Math.round(y-r.top)}/${Math.round(r.height)} hit=${h?.tagName}#${h?.id}.${h?.className}`;});
});
// A bare <small> (browser default: smaller) inside 12px text, as in the salary schedule and the contract log card.
const bareSmall=()=>{const p=document.createElement('p');p.style.fontSize='var(--fs-sm)';p.innerHTML='テスト<small>注記</small>';document.querySelector('#log').append(p);const v=parseFloat(getComputedStyle(p.querySelector('small')).fontSize);p.remove();return v;};
const heights=selector=>[...document.querySelectorAll(selector)].filter(e=>e.getBoundingClientRect().height>0&&!e.closest('[hidden]')).map(e=>Math.round(e.getBoundingClientRect().height*10)/10);

let browser,checks=0;const errors=[];
const open=async(options,prefs,label)=>{
  const context=await browser.newContext(options),page=await context.newPage();
  page.on('pageerror',e=>errors.push(`${label} pageerror: ${e.message}`));
  // guide.html has no icon link, so the browser's own /favicon.ico probe 404s (existing, outside this test).
  page.on('console',m=>{if(m.type()==='error'&&m.location().url!==base+'favicon.ico')errors.push(`${label} console: ${m.text()} @ ${m.location().url}`);});
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400&&r.url()!==base+'favicon.ico')errors.push(`${label} ${r.status()} ${r.url()}`);});
  await page.addInitScript(([key,value])=>localStorage.setItem(key,value),[PREFERENCES_STORAGE_KEY,JSON.stringify({schemaVersion:1,density:'standard',...prefs})]);
  return {context,page};
};
const settle=p=>p.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
const noSmallText=async(page,where)=>{await settle(page);assert.deepEqual(await page.evaluate(smallText),[],where+': visible text under 12px');checks++;};
const noSmallTargets=async(page,where)=>{assert.deepEqual(await page.evaluate(smallTargets),[],where+': touch targets under 44px');checks++;};
const atLeast44=async(page,selectors,where)=>{for(const selector of selectors){const h=await page.evaluate(heights,selector);assert.ok(h.length>0,`${where}: ${selector} is visible`);assert.ok(h.every(v=>v>=44),`${where}: ${selector} heights ${h}`);checks++;}};
// One step of play: allocate a die if possible, else confirm, else the first choice.
const step=async page=>{for(const sel of ['#act .abrow[aria-disabled="false"]','#act .btn.main:not(:disabled)','#act button:not([data-fa-sort]):not(:disabled)']){const b=page.locator(sel);if(await b.count()){await b.first().click();return;}}};
const summaryTarget='[data-reader-details]>summary,[data-event-calculation]>summary';

try{
  browser=await pw.chromium.launch({channel:arg('browser')||'chrome',headless:true});
  const mobile=width=>({viewport:{width,height:width===320?640:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});

  for(const width of [320,390])for(const fontSize of FONT_SIZES){
    const label=`${width}/${fontSize}`,{context,page}=await open(mobile(width),{theme:'standard',fontSize},label);
    await page.goto(base+'?seed=ux-mobile-readability',{waitUntil:'domcontentloaded'});await page.waitForSelector('#btn-start:enabled');
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.fontSize),fontSize,label+': stored font size applied');
    await page.evaluate(()=>{document.querySelector('#home-settings').open=true;});
    await noSmallText(page,label+' title');await noSmallTargets(page,label+' title');
    await atLeast44(page,['#seed-show','#seed-re','#seed-daily','.home-credit a'],label+' title');
    // 2.15.1: form controls keep a 16px floor even at small (0.90) so iOS Safari does not auto-zoom on focus.
    const titleInputSizes=await page.evaluate(()=>{
      const probe=document.createElement('div');
      probe.innerHTML='<p class="jersey-field-row"><select data-probe-select><option>18</option></select></p><div id="sh-url-status"><input class="replay-url-input" data-probe-replay value="x"></div>';
      document.body.append(probe);
      const out={name:parseFloat(getComputedStyle(document.getElementById('in-name')).fontSize),seed:parseFloat(getComputedStyle(document.getElementById('seed-show')).fontSize),jersey:parseFloat(getComputedStyle(probe.querySelector('[data-probe-select]')).fontSize),replay:parseFloat(getComputedStyle(probe.querySelector('[data-probe-replay]')).fontSize)};
      probe.remove();return out;
    });
    for(const [k,v] of Object.entries(titleInputSizes))assert.ok(v>=16-0.01,`${label} title ${k} input font-size >= 16px: ${v}`);
    checks++;
    await page.click('#btn-start');
    // Every choice decision passed on the way is checked (event choices are the shortest buttons).
    let choices=0;
    const play=async(limit,done)=>{for(let i=0;i<limit;i++){
      if((await page.evaluate(heights,'#act[data-decision-kind="CHOICE"]>.btn')).length){await noSmallTargets(page,label+' choice');choices++;}
      if(await done())return true;await step(page);}return done();};
    // Play until an event card with an open-able summary is on screen (positive reach).
    assert.ok(await play(60,async()=>(await page.evaluate(heights,summaryTarget)).length>0),label+': reached an event card summary');
    await page.evaluate(()=>document.querySelectorAll('#log details').forEach(d=>{d.open=true;}));
    await noSmallText(page,label+' home');await noSmallTargets(page,label+' home');await atLeast44(page,[summaryTarget],label+' home');
    assert.deepEqual(await page.evaluate(coveredSummaries,summaryTarget),[],label+': summary edges are not covered by the following block');checks++;
    assert.ok(await page.evaluate(bareSmall)>=12-0.01,label+': bare <small> in 12px text');checks++;
    // Training allocation rows carry the ability cap in a <small> (browser default: smaller).
    assert.ok(await play(80,async()=>(await page.evaluate(heights,'#act .abrow .val small')).length>0),label+': reached the training allocation rows');
    await noSmallText(page,label+' allocation');await noSmallTargets(page,label+' allocation');
    assert.ok(choices>0,label+': passed a choice decision');
    // Every sub-tab of the player and career views.
    for(const [view,tabs] of [['player',['ability','traits','stats','contract']],['career',['stats','achievements','contract','yearly']]]){
      await page.click(`[data-main-view="${view}"]`);
      for(const tab of tabs){const t=page.locator(`#${view}-content-tab-${tab}`);if(!await t.isVisible())continue;await t.click();await noSmallText(page,`${label} ${view}/${tab}`);await noSmallTargets(page,`${label} ${view}/${tab}`);}
    }
    // The board is expanded on the career tab, where the year-start save message and its button show.
    await page.waitForSelector('#save-return-title',{state:'visible'});await atLeast44(page,['#save-return-title'],label+' career');
    // Salary detail panel (a hidden-attribute panel, not a <dialog>).
    await page.click('#salary-detail-trigger');await page.waitForSelector('#salary-detail-panel',{state:'visible'});
    await noSmallText(page,label+' salary detail');await noSmallTargets(page,label+' salary detail');
    await page.keyboard.press('Escape');await page.waitForSelector('#salary-detail-panel',{state:'hidden'});
    await page.click('[data-main-view="home"]');
    await page.click('#board-menu-toggle');await page.waitForSelector('#board-menu-panel[open]');await noSmallText(page,label+' menu');await noSmallTargets(page,label+' menu');
    await page.click('#board-share');await page.waitForSelector('#seed-share[open]');
    await noSmallText(page,label+' share');await noSmallTargets(page,label+' share');await atLeast44(page,['#share-seed-value','#share-url-value'],label+' share');
    const shareInputSizes=await page.evaluate(()=>['#share-seed-value','#share-url-value'].map(s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize)));
    assert.ok(shareInputSizes.every(v=>v>=16-0.01),`${label} share inputs font-size >= 16px: ${shareInputSizes}`);checks++;
    await page.keyboard.press('Escape');await page.waitForSelector('#seed-share',{state:'hidden'});
    // Yearly rows: at the narrowest width and largest font the year stays on the ▸ marker's line.
    if(width===320&&fontSize==='xlarge'){
      const year=await page.textContent('#bd-year');
      assert.ok(await play(300,async()=>(await page.textContent('#bd-year'))!==year),label+': reached the next season');
      await page.click('[data-main-view="career"]');await page.click('#career-content-tab-yearly');await settle(page);
      assert.ok((await page.evaluate(heights,'summary.ui-yearly-card-head')).length>0,label+': yearly rows visible');
      assert.deepEqual(await page.evaluate(wrappedYearRows),[],label+': yearly rows keep the year on the marker line');checks++;
    }
    await context.close();
  }

  // Every theme at the narrowest width and smallest setting.
  for(const theme of THEME_IDS){
    const label=`320/small/${theme}`,{context,page}=await open(mobile(320),{theme,fontSize:'small'},label);
    await page.goto(base+'?seed=ux-mobile-readability',{waitUntil:'domcontentloaded'});await page.waitForSelector('#btn-start:enabled');
    await noSmallText(page,label+' title');await page.click('#btn-start');
    for(let i=0;i<6;i++)await step(page);
    assert.ok(await page.locator('#log .card').count()>0,label+': play advanced');
    await noSmallText(page,label+' home');
    await context.close();
  }

  // Guide page shares base.css and the stored font size.
  {const {context,page}=await open(mobile(320),{theme:'standard',fontSize:'small'},'guide');
    await page.goto(base+'guide.html',{waitUntil:'domcontentloaded'});await noSmallText(page,'guide 320/small');await context.close();}

  // Desktop: the floor is 0px, so every token keeps its pre-change size; xlarge scales by 1.3.
  for(const [fontSize,scale] of [['medium',1],['xlarge',1.3]]){
    const {context,page}=await open({viewport:{width:1280,height:800}},{theme:'standard',fontSize},'desktop');
    await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForSelector('#btn-start:enabled');
    const sizes=await page.evaluate(names=>Object.fromEntries(names.map(n=>{const e=document.createElement('span');e.style.fontSize=`var(${n})`;document.body.append(e);const v=parseFloat(getComputedStyle(e).fontSize);e.remove();return [n,v];})),Object.keys(TOKENS));
    for(const [name,px] of Object.entries(TOKENS))assert.ok(Math.abs(sizes[name]-px*scale)<0.01,`desktop ${fontSize} ${name}: ${sizes[name]} != ${px*scale}`);
    checks++;await context.close();
  }

  // The display settings dialog offers 特大 as the fourth font size.
  {const {context,page}=await open(mobile(390),{theme:'standard',fontSize:'medium'},'dialog');
    await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForSelector('#btn-start:enabled');
    const options=await page.evaluate(()=>[...document.querySelectorAll('#display-preferences input[name="fontSize"]')].map(i=>[i.value,i.nextElementSibling.textContent]));
    assert.deepEqual(options,[['small','小さめ'],['medium','標準'],['large','大きめ'],['xlarge','特大']]);checks++;
    await context.close();}

  assert.deepEqual(errors,[],'no page errors, console errors or failed local requests');
  console.log(`mobile-readability-e2e: ${checks} checks PASS (320/390 x ${FONT_SIZES.length} sizes, ${THEME_IDS.length} themes, guide, desktop tokens, settings dialog)`);
}finally{await browser?.close();server.close();}
