// UI-LAYOUT-COMBO-01 manual scoreboard collapse (2.16.0): the toggle is always shown on the mobile layout, never
// auto-collapses or auto-expands on scroll, keeps its state across scroll and modal dialogs until tapped again,
// keeps content in place without scroll anchoring, and lets the desktop shell (>=1100px x >=700px) show #bd-grid
// at the top without a collapse toggle. Also verifies switching from ホーム to 選手/キャリア resets scroll to the top.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {closeTestBrowser} from './support/browser-cleanup.mjs';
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
const open=async({width,height,theme='standard',fontSize='medium',name='前田博光'})=>{
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500}),p=await ctx.newPage();
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.status()>=400&&/\.(js|css)(\?|$)/.test(r.url()))errors.push(r.status()+' '+r.url());});
  await p.addInitScript(([theme,fontSize])=>localStorage.setItem('yakyujinsei.display.v1',JSON.stringify({schemaVersion:1,theme,fontSize,density:'standard'})),[theme,fontSize]);
  await p.goto(local+'/?seed=board-collapse-01');await p.waitForFunction(()=>document.querySelector('#btn-start')?.disabled===false);
  await p.addStyleTag({content:'html,body{scroll-behavior:auto!important}'});
  await p.locator('#seg-pos [data-v="IF"]').click();await p.locator('#in-name').fill(name);await p.locator('#btn-start').click();
  await p.locator('#act button').filter({hasText:'トレーニング成果を割り振る'}).click();await p.locator('#act .abrow').first().waitFor();
  await p.evaluate(()=>scrollTo(0,0));await frames(p);
  return {ctx,p};
};
const look=p=>p.evaluate(()=>{
  const board=document.getElementById('board'),nav=document.getElementById('main-nav'),button=document.getElementById('board-collapse'),b=board.getBoundingClientRect(),br=button.getBoundingClientRect(),grid=document.getElementById('bd-grid');
  const cut=[...board.querySelectorAll('#bd-name,#bd-team,#bd-period span,.lamp.on,.bd-cell b,.bd-cell span,#board-collapse')].filter(e=>e.getClientRects().length&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>b.right+0.5)).map(e=>e.id||e.className);
  return {collapsed:board.classList.contains('is-collapsed'),height:b.height,boardVar:parseFloat(nav.style.getPropertyValue('--board-height')),navTop:nav.getBoundingClientRect().top,
    gridShown:getComputedStyle(grid).display!=='none'&&grid.getBoundingClientRect().height>0,
    y:scrollY,hidden:button.hidden,shown:getComputedStyle(button).display!=='none'&&getComputedStyle(button).visibility==='visible'&&br.width>0,expanded:button.getAttribute('aria-expanded'),
    size:[br.width,br.height],ovr:button.querySelector('b').textContent,boardOvr:document.getElementById('bd-ovr').textContent,focus:document.activeElement?.id||'',cut,overflow:document.documentElement.scrollWidth>innerWidth};
});
const tap=async p=>{const b=await p.locator('#board-collapse').boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);};
const synced=s=>Math.abs(s.boardVar-s.height)<0.6&&Math.abs(s.navTop-s.height)<1.1;
let cases=0,failure;
try{
  const matrix=[...THEME_IDS.flatMap(theme=>[[390,844],[375,667],[320,568]].flatMap(([width,height])=>['medium','large'].map(fontSize=>({theme,width,height,fontSize})))),{theme:'standard',width:320,height:568,fontSize:'large',name:'長谷川長谷川博光太郎'}];
  for(const {theme,width,height,fontSize,name} of matrix){
    const label=`${theme} ${width}x${height} ${fontSize}${name?' long name':''}`,{ctx,p}=await open({width,height,theme,fontSize,name});
    let s=await look(p);
    assert.ok(!s.collapsed&&!s.hidden&&s.shown&&s.expanded==='true',label+' top: expanded, toggle always shown '+JSON.stringify(s));
    assert.ok(s.size[0]>=44&&s.size[1]>=44,label+' toggle >= 44px');
    assert.deepEqual([s.cut,s.overflow],[[],false],label+' top: no cut board text, no page overflow');
    assert.ok(synced(s),label+' top: --board-height and nav follow '+JSON.stringify(s));
    const expandedHeight=s.height;
    // Scrolling down does NOT auto-collapse.
    await p.mouse.wheel(0,300);await frames(p);s=await look(p);
    assert.ok(!s.collapsed&&s.expanded==='true'&&s.y>0,label+' scroll does not auto-collapse');
    // Manual collapse via toggle.
    await tap(p);await frames(p);s=await look(p);
    assert.ok(s.collapsed&&s.shown&&s.expanded==='false'&&s.height<expandedHeight/2,label+' tap: collapsed '+JSON.stringify(s));
    assert.equal(s.ovr,s.boardOvr,label+' toggle shows the board 総合');
    assert.deepEqual([s.cut,s.overflow],[[],false],label+' collapsed: no cut text, no page overflow');
    assert.ok(synced(s),label+' collapsed: --board-height and nav follow '+JSON.stringify(s));
    // Scrolling back to top does NOT auto-expand.
    await p.evaluate(()=>scrollTo(0,0));await frames(p);s=await look(p);
    assert.ok(s.collapsed&&s.y===0,label+' scroll to top does not auto-expand');
    // Manual expand via toggle.
    await tap(p);await frames(p);s=await look(p);
    assert.ok(!s.collapsed&&s.expanded==='true'&&Math.abs(s.height-expandedHeight)<0.6,label+' tap again: expanded');
    // Keyboard Tab + Enter/Space toggle.
    const nb=await p.locator('#bd-name').boundingBox();await p.mouse.click(nb.x+4,nb.y+nb.height/2);
    await p.keyboard.press('Tab');await frames(p);s=await look(p);
    assert.ok(s.focus==='board-collapse'&&s.shown,label+' Tab reaches toggle');
    await p.keyboard.press('Enter');await frames(p);s=await look(p);
    assert.ok(s.collapsed&&s.expanded==='false'&&s.focus==='board-collapse',label+' Enter collapses');
    await p.keyboard.press('Space');await frames(p);s=await look(p);
    assert.ok(!s.collapsed&&s.expanded==='true'&&s.focus==='board-collapse',label+' Space expands');
    await ctx.close();cases++;
  }
  // No scroll anchoring: manual collapse/expand while scrolled keeps content in place.
  {const {ctx,p}=await open({width:390,height:844});await p.addStyleTag({content:'html{overflow-anchor:none}'});
    await p.evaluate(()=>scrollTo(0,220));await frames(p);
    const top=()=>p.evaluate(()=>document.querySelectorAll('#act .abrow')[3].getBoundingClientRect().top);
    const t0=await top();await tap(p);await frames(p);const t1=await top();
    assert.ok(Math.abs(t1-t0)<=2,`no anchoring: collapse keeps content in place (${t0} -> ${t1})`);
    await tap(p);await frames(p);const t2=await top();
    assert.ok(Math.abs(t2-t0)<=2,`no anchoring: expand keeps content in place (${t0} -> ${t2})`);
    await ctx.close();cases++;}
  // Desktop shell: #bd-grid is visible at the top, toggle is hidden, sidebar salary trigger opens dialog.
  {const {ctx,p}=await open({width:1280,height:800});
    await p.evaluate(()=>{const spacer=document.createElement('div');spacer.style.height='4000px';document.body.append(spacer);scrollTo(0,2000);});await frames(p);
    const s=await look(p);
    assert.ok(s.y>1000&&!s.collapsed&&!s.shown&&s.gridShown,'1280x800 desktop shell: #bd-grid shown at top, never collapses, no toggle '+JSON.stringify(s));
    await p.locator('#desktop-player .desktop-salary-trigger').click();
    await p.locator('#salary-detail-panel').waitFor({state:'visible'});
    await p.locator('#salary-detail-close').click();
    await p.locator('#salary-detail-panel').waitFor({state:'hidden'});
    await ctx.close();cases++;}
  // Short wide window uses mobile layout with toggle.
  {const {ctx,p}=await open({width:1280,height:640});
    await tap(p);await frames(p);const s=await look(p);
    assert.ok(s.shown&&s.collapsed&&s.expanded==='false'&&synced(s),'1280x640 (mobile layout): manual collapse works');
    await ctx.close();cases++;}
  // Modal dialog keeps collapsed board collapsed.
  {const {ctx,p}=await open({width:390,height:844});
    await tap(p);await frames(p);
    {const b=await p.locator('#board-menu-toggle').boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);}
    await p.locator('#board-help').click();await p.locator('#information-help').waitFor({state:'visible'});await frames(p);
    assert.equal((await look(p)).collapsed,true,'dialog open: board stays collapsed');
    await p.keyboard.press('Escape');await p.locator('#information-help').waitFor({state:'hidden'});await frames(p);
    assert.equal((await look(p)).collapsed,true,'dialog closed: board stays collapsed');
    await ctx.close();cases++;}
  // Switching from ホーム to 選手/キャリア resets scroll to top (both mobile and desktop), while returning to ホーム restores ホーム position.
  for(const [width,height] of [[390,844],[1280,800]]){
    const {ctx,p}=await open({width,height});
    const clickAt=async sel=>{const b=await p.locator(sel).boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);};
    await frames(p);
    await p.evaluate(()=>{
      const filler=document.createElement('div');filler.style.height='2000px';document.getElementById('act').append(filler);
      document.getElementById('view-home').scrollTop=450;scrollTo(0,450);
    });
    await frames(p);
    const beforePos=await p.evaluate(()=>({y:scrollY,home:document.getElementById('view-home').scrollTop}));
    assert.ok(width<1100?beforePos.y>=300:beforePos.home>=300,`${width}x${height} scrolled before leaving ホーム: ${JSON.stringify(beforePos)}`);
    for(const view of ['player','career']){
      await clickAt(`[data-main-view="${view}"]`);await frames(p);
      const pos=await p.evaluate(()=>({y:scrollY,host:document.getElementById('view-host').scrollTop}));
      assert.deepEqual(pos,{y:0,host:0},`${width}x${height} ${view} opens at top`);
      // Scroll inside subview then switch subtab -> resets to top.
      await p.evaluate(()=>{const c=document.getElementById(document.querySelector('[data-main-panel]:not([hidden])').dataset.mainPanel+'-content');const f=document.createElement('div');f.style.height='2000px';c.append(f);document.getElementById('view-host').scrollTop=20;scrollTo(0,20);});
      const sub=view==='player'?'[data-player-tab="traits"]':'[data-career-tab="yearly"]';
      await clickAt(sub);await frames(p);
      const subPos=await p.evaluate(()=>({y:scrollY,host:document.getElementById('view-host').scrollTop}));
      assert.deepEqual(subPos,{y:0,host:0},`${width}x${height} ${view} subtab resets to top`);
      await clickAt('[data-main-view="home"]');await frames(p);
      const homePos=await p.evaluate(()=>({y:scrollY,home:document.getElementById('view-home').scrollTop}));
      assert.ok(width<1100?Math.abs(homePos.y-beforePos.y)<=2:Math.abs(homePos.home-beforePos.home)<=2,`${width}x${height} returning to ホーム restores scroll: ${JSON.stringify({beforePos,homePos})}`);
    }
    await ctx.close();cases++;
  }
  assert.deepEqual(errors,[],'console errors / failed JS-CSS');
  console.log(`board-collapse-e2e: ${cases} contexts PASS (manual toggle x25, no-anchoring, 1280x800 desktop grid, 1280x640, dialog, tab scroll-to-top).`);
}catch(e){failure=e;throw e;}finally{server.closeAllConnections?.();server.close();const w=await closeTestBrowser(browser);if(w&&!failure)process.exit(0);}
