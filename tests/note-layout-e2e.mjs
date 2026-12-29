// UI-LAYOUT-COMBO-01 batch 2 (tasks/LAYOUT_COMBO_BATCH2_PLAN.md): note-paper cards, ★ tag of gold events, ability rows,
// pill primary button and the retirement title.
// 1. Logic, on a GameView wired to a detached container: a gold card with a heading gets exactly one ★ tag whose
//    accessible text is 「重要イベント」; other cards and gold cards without a heading get none; the tag survives the
//    trait archive rebuild; a completed year saved before 2.9.0 (no tag in its HTML) shows it on expand; a saved year
//    that already holds it is not tagged twice.
// 2. Layout, in the real #log after the start: a gold card whose heading holds the ★ tag and a category badge, plus a
//    card holding a table, per theme x phone size x font size and on the desktop shell: no horizontal overflow, the tag
//    and the badge neither overlap nor cut, tilted cards stay inside the viewport, table cards stay level, the primary
//    button keeps a 44px target.
// 3. Two real careers (blitz-poc-01 standard 390x844; probe33-1 night 320x568 large): every gold card heading starts
//    with the tag, the heading's accessible name starts with 重要イベント and never contains ★, the dice-label stays on
//    one line, the retirement title uses the display face, and the retirement review still quotes the tagged 通算評価
//    card it finds by title (probe33-1). Web fonts are stubbed except in the career run, which checks the loaded face.
import assert from 'node:assert/strict';
import {closeTestBrowser} from './support/browser-cleanup.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const type=rel=>rel.endsWith('.js')?'text/javascript; charset=utf-8':rel.endsWith('.css')?'text/css; charset=utf-8':rel.endsWith('.html')?'text/html; charset=utf-8':rel.endsWith('.webp')?'image/webp':'image/png';
const server=createServer(async(req,res)=>{
  try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';if(rel.includes('..'))throw Error('path');
    res.setHeader('Content-Type',type(rel));res.end(await readFile(path.join(root,'docs',rel)));
  }catch(e){res.statusCode=404;res.end(String(e));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const local=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});
const errors=[];
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const open=async({width,height,theme='standard',fontSize='medium',density='standard',seed='note-layout-01',webFonts=false})=>{
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500}),p=await ctx.newPage();
  if(!webFonts)await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.status()>=400&&/\.(js|css)(\?|$)/.test(r.url()))errors.push(r.status()+' '+r.url());});
  await p.addInitScript(([theme,fontSize,density])=>localStorage.setItem('yakyujinsei.display.v1',JSON.stringify({schemaVersion:1,theme,fontSize,density})),[theme,fontSize,density]);
  await p.goto(local+'/?seed='+seed);await p.waitForFunction(()=>document.querySelector('#btn-start')?.disabled===false);
  await p.addStyleTag({content:'html,body{scroll-behavior:auto!important}'});
  return {ctx,p};
};
const start=async(p,pos='IF')=>{await p.locator(`#seg-pos [data-v="${pos}"]`).click();await p.locator('#in-name').fill('前田博光');await p.locator('#btn-start').click();await p.locator('#log .card').first().waitFor();};
let cases=0,failure;
try{
  // 1. Logic on a detached GameView.
  {const {ctx,p}=await open({width:390,height:844});
    const r=await p.evaluate(async()=>{
      const {GameView}=await import('./src/ui/game-view.js');
      const host=document.createElement('div'),log=document.createElement('div'),act=document.createElement('div');host.append(log,act);
      const byId=id=>({log,act})[id]??null;let target=log;
      const gv=new GameView({byId,logTarget:()=>target,decorateCard:(d,title,html)=>{if(title==='隠し特性解放：強心臓'){d.dataset.traitResult='heart';d.dataset.traitName='強心臓';}return {title,html};},onTraitShown:()=>{}});
      const tags=n=>n.querySelectorAll('.event-important').length;
      const describe=h=>({first:h.firstElementChild?.className,star:h.firstElementChild?.querySelector('[aria-hidden="true"]')?.textContent,label:h.querySelector('.event-important-label')?.textContent,tags:tags(h)});
      const out={};
      gv.card('gold','NPBドラフト','<p>指名</p>');gv.card('good','イベントカード｜練習','<p>成功</p>');gv.card('gold','','<p>見出しなし</p>');gv.card('info','国内大会','<p>結果</p>');
      out.created={gold:describe(log.children[0].querySelector('h4')),others:tags(log.children[1])+tags(log.children[2])+tags(log.children[3])};
      gv.card('gold','隠し特性解放：強心臓','<p>効果</p>');gv.archiveTraitResults();
      const trait=log.children[4];out.archived={...describe(trait.querySelector('h4')),text:trait.querySelector('h4').textContent,trait:trait.dataset.traitResult??null};
      // A completed year saved by 2.8.0: no tag in its HTML.
      const old='<div class="card gold"><h4>NPBドラフト</h4><p>x</p></div><div class="card good"><h4>練習</h4></div>';
      gv.restoreYearHistory([{year:2030,title:'2030年',html:old,salaries:[]},{year:2031,title:'2031年',html:'',salaries:[]}]);
      const heads=[...log.querySelectorAll('.yr-head')];heads[0].click();
      out.restoredOld={gold:describe(log.querySelectorAll('.yr-body')[0].querySelector('.card.gold h4')),total:tags(log.querySelectorAll('.yr-body')[0])};
      return out;
    });
    assert.deepEqual(r.created,{gold:{first:'event-important',star:'★',label:'重要イベント',tags:1},others:0},'new cards: '+JSON.stringify(r.created));
    assert.deepEqual(r.archived,{first:'event-important',star:'★',label:'重要イベント',tags:1,text:'★重要イベント強心臓',trait:null},'archived trait card: '+JSON.stringify(r.archived));
    assert.deepEqual(r.restoredOld,{gold:{first:'event-important',star:'★',label:'重要イベント',tags:1},total:1},'2.8.0 save: '+JSON.stringify(r.restoredOld));
    // A save that already holds the tag: expand, collapse, capture, restore, expand again -> still one tag.
    const twice=await p.evaluate(async()=>{
      const {GameView}=await import('./src/ui/game-view.js');
      const log=document.createElement('div'),act=document.createElement('div');let target=log;
      const gv=new GameView({byId:id=>({log,act})[id]??null,logTarget:()=>target,decorateCard:(d,title,html)=>({title,html}),onTraitShown:()=>{}});
      gv.restoreYearHistory([{year:2030,title:'2030年',html:'<div class="card gold"><h4>NPBドラフト</h4></div>',salaries:[]},{year:2031,title:'2031年',html:'',salaries:[]}]);
      const head=()=>log.querySelector('.yr-head');head().click();head().click();
      const records=gv.captureYearHistory(2032);gv.restoreYearHistory(records);head().click();
      return {saved:records[0].html.split('event-important"').length-1,shown:log.querySelectorAll('.yr-body .event-important').length};
    });
    assert.deepEqual(twice,{saved:1,shown:1},'tag is not duplicated across save and restore: '+JSON.stringify(twice));
    cases+=4;await ctx.close();}

  // 2. Layout matrix with fixture cards in the real #log.
  const matrix=[...THEME_IDS.flatMap(theme=>[[390,844],[375,667],[320,568]].flatMap(([width,height])=>['medium','large'].map(fontSize=>({theme,width,height,fontSize})))),{theme:'standard',width:1280,height:800,fontSize:'medium'},{theme:'night',width:1280,height:800,fontSize:'large'},{theme:'classic',width:320,height:568,fontSize:'large',density:'compact'},{theme:'scoreboard',width:375,height:667,fontSize:'medium',density:'compact'}];
  for(const {theme,width,height,fontSize,density='standard'} of matrix){
    const label=`${theme} ${width}x${height} ${fontSize} ${density}`,{ctx,p}=await open({width,height,theme,fontSize,density});await start(p);
    const s=await p.evaluate(async()=>{
      const {markImportantCards}=await import('./src/ui/event-important.js');
      const body=[...document.querySelectorAll('#log .yr-body')].at(-1)??document.getElementById('log');
      const gold=document.createElement('div');gold.className='card gold';gold.innerHTML='<h4><span class="event-badge event-badge-training">トレーニング</span>隠し特性解放：メジャーリーグ歴史に残る名選手</h4><p>効果の説明文。</p>';
      const table=document.createElement('div');table.className='card info';table.innerHTML='<h4>通算成績</h4><table class="fin"><tr><th>年</th><td>2030</td></tr></table>';
      // A very tall gold card (long honour lists): a tilted tall card must not widen the page.
      const tall=document.createElement('div');tall.className='card gold';tall.innerHTML='<h4>タイトル・国際大会成績</h4><p>'+Array.from({length:80},(_,i)=>`${2030+i}年 最多安打`).join('<br>')+'</p>';
      // Tilt alternates over the visible cards only: a summary section first and a hidden card do not count.
      const run=document.createElement('div');run.className='yr-body';run.innerHTML='<section class="career-review"><h2>x</h2></section><div class="card good"><h4>A</h4></div><div class="card good" hidden><h4>H</h4></div><div class="card good"><h4>B</h4></div><div class="card info"><h4>C</h4></div>';
      body.append(gold,table,tall);document.getElementById('log').append(run);markImportantCards(body);
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      await Promise.all(document.getAnimations().map(x=>x.finished.catch(()=>{})));
      gold.scrollIntoView({block:'center'});
      const rect=e=>e.getBoundingClientRect(),tag=gold.querySelector('.event-important'),badge=gold.querySelector('.event-badge'),h4=gold.querySelector('h4');
      const a=rect(tag),b=rect(badge),overlap=!(a.right<=b.left+0.5||b.right<=a.left+0.5||a.bottom<=b.top+0.5||b.bottom<=a.top+0.5);
      const cut=[tag,badge,h4].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName);
      const cards=[...document.querySelectorAll('#log .card')].filter(c=>c!==tall&&c.getClientRects().length); // the tall card is clipped by #log; checked via overflow
      const outside=cards.filter(c=>{const r=rect(c);return r.left<-0.5||r.right>innerWidth+0.5;}).length;
      const main=document.querySelector('#act .btn.main'),home=document.getElementById('view-home');
      // 2.15.1: primary button uses the 10px rounded rectangle + 1px border + soft blur shadow; disabled & event-choice main buttons stay flat, and event-choice main <small> matches sibling <small> contrast.
      const btnProbe=document.createElement('div');
      btnProbe.innerHTML='<button type="button" class="btn main" data-probe-main>開始</button><button type="button" class="btn main" disabled data-probe-disabled>無効</button>';
      home.append(btnProbe);
      const actEl=document.getElementById('act'),prevKind=actEl.dataset.decisionKind,prevChoice=actEl.dataset.eventChoice,prevActDisplay=actEl.style.display;
      const evWarn=document.createElement('button'),evMain=document.createElement('button');
      evWarn.type='button';evWarn.className='btn warn';evWarn.innerHTML='勝負<small data-probe-s1>補足1</small>';
      evMain.type='button';evMain.className='btn main';evMain.innerHTML='通常<small data-probe-s2>補足2</small>';
      actEl.style.display='block';actEl.dataset.decisionKind='CHOICE';actEl.dataset.eventChoice='true';
      actEl.append(evWarn,evMain);
      const csMain=getComputedStyle(btnProbe.querySelector('[data-probe-main]')),csDis=getComputedStyle(btnProbe.querySelector('[data-probe-disabled]')),csEv=getComputedStyle(evMain);
      const c1=getComputedStyle(evWarn.querySelector('[data-probe-s1]')).color,c2=getComputedStyle(evMain.querySelector('[data-probe-s2]')).color,evBg=csEv.backgroundColor;
      const lum=s=>{const ch=s.startsWith('color(srgb')?s.match(/[\d.]+/g).slice(0,3).map(Number):s.match(/[\d.]+/g).slice(0,3).map(v=>Number(v)/255);const [r,g,b]=ch.map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return 0.2126*r+0.7152*g+0.0722*b;};
      const l1=lum(c2),l2=lum(evBg),evSmallContrast=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
      const btnCheck={radius:csMain.borderTopLeftRadius,border:parseFloat(csMain.borderTopWidth),shadow:csMain.boxShadow,disabledShadow:csDis.boxShadow,evRadius:csEv.borderTopLeftRadius,evShadow:csEv.boxShadow,smallMatch:c1===c2,evSmallContrast};
      btnProbe.remove();evWarn.remove();evMain.remove();actEl.style.display=prevActDisplay;
      if(prevKind===undefined)delete actEl.dataset.decisionKind;else actEl.dataset.decisionKind=prevKind;
      if(prevChoice===undefined)delete actEl.dataset.eventChoice;else actEl.dataset.eventChoice=prevChoice;
      const tilt=c=>Math.sign(new DOMMatrixReadOnly(getComputedStyle(c).transform).b);
      return {homeOverflow:home.scrollWidth>home.clientWidth+0.5,tallHeight:rect(tall).height,alternate:[...run.querySelectorAll('.card:not([hidden])')].map(tilt),
        overflow:document.documentElement.scrollWidth>innerWidth+0.5,overlap,cut,outside,tagShown:a.width>0&&getComputedStyle(tag).display!=='none',
        tableTransform:getComputedStyle(table).transform,goldTransform:getComputedStyle(gold).transform,mainHeight:main?rect(main).height:null,
        goldBorder:parseFloat(getComputedStyle(gold).borderTopWidth),plainBorder:parseFloat(getComputedStyle(table).borderTopWidth),starHidden:tag.querySelector('[aria-hidden="true"]').textContent,labelWidth:rect(gold.querySelector('.event-important-label')).width,btnCheck};
    });
    assert.equal(s.overflow,false,label+' horizontal overflow');
    const genre={slowlife:['24px',/ 0px 4px 0px 0px$/,/ 0px 3px 0px 0px$/],manga:['0px',/ 4px 4px 0px 0px$/,/ 3px 3px 0px 0px$/],rpg:['4px',/^none$/,/^none$/]}[theme],wantRadius=genre?.[0]??'10px';/* UI-THEME-STYLE-01: button radius, main and event-choice shadows of theme-<id>.css */assert.equal(s.btnCheck.radius,wantRadius,label+' primary button '+wantRadius+' radius');
    assert.equal(s.btnCheck.border,genre?2:1,label+' primary button border');
    assert.ok(genre?genre[1].test(s.btnCheck.shadow):s.btnCheck.shadow!=='none'&&/12px/.test(s.btnCheck.shadow),label+' primary button soft floating shadow: '+s.btnCheck.shadow);
    assert.equal(s.btnCheck.disabledShadow,'none',label+' disabled primary button has no shadow');
    assert.equal(s.btnCheck.evRadius,wantRadius,label+' event choice main button radius');
    if(genre)assert.match(s.btnCheck.evShadow,genre[2],label+' event choice main button has the plain button edge');else assert.equal(s.btnCheck.evShadow,'none',label+' event choice main button has no shadow');
    assert.equal(s.btnCheck.smallMatch,true,label+' event choice main <small> matches sibling <small> colour');
    assert.ok(s.btnCheck.evSmallContrast>=4.5,label+' event choice main <small> contrast >= 4.5: '+s.btnCheck.evSmallContrast);
    assert.ok(s.tallHeight>1500&&!s.homeOverflow,label+' tall tilted card widens #view-home: '+s.tallHeight);
    assert.deepEqual(s.alternate,['manga','rpg'].includes(theme)?[0,0,0]:[-1,1,-1],label+' tilt alternates over visible cards');
    assert.equal(s.overlap,false,label+' ★ tag overlaps the category badge');
    assert.deepEqual(s.cut,[],label+' cut text');
    assert.equal(s.outside,0,label+' tilted card leaves the viewport');
    assert.ok(s.tagShown&&s.starHidden==='★'&&s.labelWidth<=1.5,label+' tag shown, label visually hidden '+JSON.stringify(s));
    assert.ok(s.tableTransform==='none'||/^matrix\(1, 0, 0, 1, /.test(s.tableTransform),label+' table card stays level: '+s.tableTransform);
    if(['manga','rpg'].includes(theme))assert.equal(s.goldTransform,'none',label+' panel stays level');else assert.notEqual(s.goldTransform,'none',label+' note card is tilted');
    assert.ok(s.goldBorder>s.plainBorder,label+' gold outline is heavier '+s.goldBorder+'/'+s.plainBorder);
    if(s.mainHeight!==null)assert.ok(s.mainHeight>=44,label+' primary button 44px: '+s.mainHeight);
    cases++;await ctx.close();
  }

  // 3. Real careers.
  for(const {theme,width,height,fontSize,webFonts,seed,evaluation} of [{theme:'standard',width:390,height:844,fontSize:'medium',webFonts:true,seed:'blitz-poc-01'},{theme:'night',width:320,height:568,fontSize:'large',webFonts:false,seed:'probe33-1',evaluation:true}]){
    const label=`career ${seed} ${theme} ${width}x${height} ${fontSize}`,{ctx,p}=await open({width,height,theme,fontSize,seed,webFonts});
    p.setDefaultTimeout(15000);await start(p);let checkedLabel=false,steps=0;
    for(;steps<400;steps++){
      if(await p.locator('.career-review[data-career-review="retirement"]').count())break;
      if(await p.locator('#act .abrow').count()){
        if(!checkedLabel){const a=await p.evaluate(()=>{const e=document.querySelector('#act .abrow [data-allocation-action]');return {h:e.getBoundingClientRect().height,lh:parseFloat(getComputedStyle(e).lineHeight),radius:getComputedStyle(e).borderTopLeftRadius};});
          assert.ok(a.h<=a.lh+2,label+' dice label on one line '+JSON.stringify(a));assert.equal(a.radius,'999px',label+' pill dice label');checkedLabel=true;}
        for(let i=0;i<40;i++){if(await p.evaluate(()=>{const b=document.querySelector('#al-btm .main');return b&&!b.disabled;}))break;const row=p.locator('#act .abrow:not(.capped)').first();if(!(await row.count()))break;await row.click();}
        await p.locator('#al-btm .main').click();continue;
      }
      const main=p.locator('#act .btn.main:visible:not([disabled])'),any=p.locator('#act button:visible:not([disabled])');
      if(await main.count())await main.first().click();else if(await any.count())await any.first().click();else await p.waitForTimeout(200);
    }
    assert.ok(await p.locator('.career-review[data-career-review="retirement"]').count(),label+' reached retirement in '+steps+' steps');
    const c=await p.evaluate(async()=>{
      await document.fonts.ready;
      const gold=[...document.querySelectorAll('#log .card.gold')].filter(c=>c.querySelector(':scope>h4'));
      const h2=document.querySelector('.career-review[data-career-review="retirement"] h2');
      return {gold:gold.length,tagged:gold.filter(c=>c.querySelector(':scope>h4').firstElementChild?.classList.contains('event-important')).length,
        others:document.querySelectorAll('#log .card:not(.gold) .event-important').length,
        font:getComputedStyle(h2).fontFamily.split(',')[0].replace(/["']/g,'').trim(),loaded:document.fonts.check('24px "Dela Gothic One"',h2.textContent),
        overflow:document.documentElement.scrollWidth>innerWidth+0.5,
        // The retirement review finds the gold 通算評価 card by its title (career-review.js) and quotes its body.
        evaluation:(()=>{const strip=h=>{if(!h)return;const c=h.cloneNode(true);c.querySelector(':scope>.event-important')?.remove();return c.textContent;};
          const card=[...document.querySelectorAll('#log .card.gold')].find(c=>strip(c.querySelector(':scope>h4'))==='通算評価');if(!card)return {card:false};
          const body=card.querySelector('[data-reader-body]').cloneNode(true);body.querySelectorAll('[data-reader-selection]').forEach(n=>n.remove());
          return {card:true,tagged:Boolean(card.querySelector(':scope>h4>.event-important')),quoted:[...h2.parentElement.querySelectorAll(':scope>p')].some(n=>n.textContent===body.textContent)};})()};
    });
    assert.ok(c.gold>0&&c.tagged===c.gold&&c.others===0,label+' every gold heading tagged '+JSON.stringify(c));
    assert.equal(c.font,'Dela Gothic One',label+' retirement title face');
    if(webFonts)assert.ok(c.loaded,label+' Dela Gothic One loaded for the title');
    assert.equal(c.overflow,false,label+' overflow at retirement');
    if(evaluation)assert.deepEqual(c.evaluation,{card:true,tagged:true,quoted:true},label+' retirement review quotes the tagged 通算評価 card');
    const names=await p.locator('#log .card.gold > h4').evaluateAll(hs=>hs.length);
    const accessible=await p.getByRole('heading',{name:/^重要イベント/}).count(),starred=await p.getByRole('heading',{name:/★/}).count();
    assert.ok(accessible>=names&&starred===0,label+` accessible names: ${accessible} start with 重要イベント of ${names}, ${starred} contain ★`);
    cases++;await ctx.close();
  }
  assert.deepEqual(errors,[],'page / console / 404 errors');
  console.log(`note-layout-e2e: ${cases} cases PASS.`);
}catch(e){failure=e;throw e;}finally{server.closeAllConnections?.();server.close();const w=await closeTestBrowser(browser);if(w&&!failure)process.exit(0);}
