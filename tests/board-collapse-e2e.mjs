// UI-LAYOUT-COMBO-01 batch 1: the scoreboard band and its mobile scroll collapse in a real career, at the first dice
// allocation (the tallest #act). Per theme x phone size x font size: the expanded board leaves at least the 2.7.2
// content share at 390x844 (54%, PR #175 code owner), no board text is cut or overflows, --board-height follows the
// collapsed height, the toggle is a real button (aria-expanded, Enter/Space, 44px), a manual expand re-collapses only
// after a further 24px, focus inside the board blocks the auto collapse, and the content does not jump when the
// browser has no scroll anchoring. The desktop shell never collapses; a short 1280px window uses the mobile layout.
// Web fonts are stubbed (empty CSS), so this also runs the font-fallback path.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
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
  // The game scrolls to the new choice after rendering; start each check from the top once that has settled.
  for(let i=0;i<20;i++){await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);await frames(p);if(await p.evaluate(()=>scrollY===0&&!document.getElementById('board').classList.contains('is-collapsed')))break;}
  return {ctx,p};
};
const look=p=>p.evaluate(()=>{
  const board=document.getElementById('board'),nav=document.getElementById('main-nav'),button=document.getElementById('board-collapse'),b=board.getBoundingClientRect(),br=button.getBoundingClientRect();
  let bottom=0;for(const el of document.querySelectorAll('#al-btm,#act-toggle')){const r=el.getBoundingClientRect(),cs=getComputedStyle(el);if(r.height>0&&cs.display!=='none'&&['sticky','fixed'].includes(cs.position)&&Math.abs(r.bottom-innerHeight)<2)bottom=Math.max(bottom,innerHeight-r.top);}
  const cut=[...board.querySelectorAll('#bd-name,#bd-team,#bd-period span,.lamp.on,.bd-cell b,.bd-cell span,#board-collapse')].filter(e=>e.getClientRects().length&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>b.right+0.5)).map(e=>e.id||e.className);
  return {collapsed:board.classList.contains('is-collapsed'),height:b.height,boardVar:parseFloat(nav.style.getPropertyValue('--board-height')),navTop:nav.getBoundingClientRect().top,
    share:(innerHeight-b.height-nav.getBoundingClientRect().height-bottom)/innerHeight,y:scrollY,hidden:button.hidden,shown:getComputedStyle(button).display!=='none'&&getComputedStyle(button).visibility==='visible'&&br.width>0,expanded:button.getAttribute('aria-expanded'),
    size:[br.width,br.height],ovr:button.querySelector('b').textContent,boardOvr:document.getElementById('bd-ovr').textContent,focus:document.activeElement?.id||'',cut,overflow:document.documentElement.scrollWidth>innerWidth};
});
const wheelUntil=async(p,test,step=120)=>{for(let i=0;i<40;i++){await p.mouse.wheel(0,step);await frames(p);if(await p.evaluate(test))return;}throw Error('scroll condition not reached');};
// Tap at the toggle's on-screen point like a finger. locator.click() first scrolls the element into view over CDP, which
// for a sticky element jumps the page back to the element's static position (the top) and is not what a tap does.
const tap=async p=>{const b=await p.locator('#board-collapse').boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);};
const synced=s=>Math.abs(s.boardVar-s.height)<0.6&&Math.abs(s.navTop-s.height)<1.1;
let cases=0;
try{
  // Plus the longest player name (10 characters, #in-name maxlength) at the narrowest size and the large font.
  const matrix=[...['standard','night','classic','scoreboard'].flatMap(theme=>[[390,844],[375,667],[320,568]].flatMap(([width,height])=>['medium','large'].map(fontSize=>({theme,width,height,fontSize})))),{theme:'standard',width:320,height:568,fontSize:'large',name:'長谷川長谷川博光太郎'}];
  for(const {theme,width,height,fontSize,name} of matrix){
    const label=`${theme} ${width}x${height} ${fontSize}${name?' long name':''}`,{ctx,p}=await open({width,height,theme,fontSize,name});
    let s=await look(p);
    assert.ok(!s.collapsed&&s.hidden&&!s.shown&&s.expanded==='true',label+' top: expanded, toggle hidden '+JSON.stringify(s));
    assert.deepEqual([s.cut,s.overflow],[[],false],label+' top: no cut board text, no page overflow');
    assert.ok(synced(s),label+' top: --board-height and nav follow the board '+JSON.stringify(s));
    // UX-MOBILE-01 I-1 batch 2 (approved 2026-12-12): the 12px mobile floor makes the board labels taller; 54% -> 53%.
    if(width===390&&fontSize==='medium')assert.ok(s.share>=0.53,`${label}: expanded content share ${(s.share*100).toFixed(1)}% >= 53%`);
    const expandedHeight=s.height;
    await wheelUntil(p,h=>document.getElementById('board').classList.contains('is-collapsed'));await frames(p);
    s=await look(p);
    assert.ok(s.y>4&&s.shown&&s.expanded==='false'&&s.height<expandedHeight/2,label+' scrolled: collapsed '+JSON.stringify(s));
    assert.ok(s.size[0]>=44&&s.size[1]>=44,label+' toggle >= 44px');
    assert.equal(s.ovr,s.boardOvr,label+' toggle shows the board 総合');
    assert.deepEqual([s.cut,s.overflow],[[],false],label+' collapsed: no cut text, no page overflow');
    assert.ok(synced(s),label+' collapsed: --board-height and nav follow '+JSON.stringify(s));
    // Manual expand by click; the content stays in place (Chromium scroll anchoring).
    const anchor=()=>p.evaluate(()=>{const nav=document.getElementById('main-nav').getBoundingClientRect().bottom;const row=[...document.querySelectorAll('#act .abrow')].find(r=>r.getBoundingClientRect().top>=nav);return row?[row.querySelector('.nm')?.textContent??row.textContent.slice(0,8),row.getBoundingClientRect().top]:null;});
    const before=await anchor();
    await tap(p);await frames(p);s=await look(p);
    assert.ok(!s.collapsed&&s.expanded==='true'&&s.focus==='board-collapse'&&s.shown,label+' click: expanded, focus stays on the toggle '+JSON.stringify(s));
    const after=await p.evaluate(name=>{const row=[...document.querySelectorAll('#act .abrow')].find(r=>(r.querySelector('.nm')?.textContent??r.textContent.slice(0,8))===name);return row.getBoundingClientRect().top;},before[0]);
    assert.ok(Math.abs(after-before[1])<=2,`${label} click: content stays in place (${before[1]} -> ${after})`);
    assert.ok(synced(s),label+' expanded: --board-height follows');
    assert.ok(Math.abs(s.height-expandedHeight)<0.6,`${label} the shown toggle keeps the expanded height (${expandedHeight} -> ${s.height})`);
    // Focus is on the toggle (not "inside" for the rule); move it into the board menu: no re-collapse. preventScroll keeps
    // this about the rule: a keyboard focus on any sticky header control scrolls Chromium to the top (checked below).
    await p.evaluate(()=>document.getElementById('board-menu-toggle').focus({preventScroll:true}));await p.mouse.wheel(0,120);await frames(p);await p.mouse.wheel(0,120);await frames(p);
    assert.equal((await look(p)).collapsed,false,label+' focus inside the board: no re-collapse');
    await p.evaluate(()=>document.activeElement.blur());
    await wheelUntil(p,()=>document.getElementById('board').classList.contains('is-collapsed'),30);
    // Keyboard: Tab from the name reaches the toggle. Chromium scrolls a focused sticky control to the top (the ☰ toggle
    // did so before this change too); the focused toggle must stay visible there, and Enter/Space toggle it.
    {const nb=await p.locator('#bd-name').boundingBox();await p.mouse.click(nb.x+4,nb.y+nb.height/2);}
    await p.keyboard.press('Tab');await frames(p);s=await look(p);
    assert.ok(s.focus==='board-collapse'&&s.shown,label+' Tab: the focused toggle stays visible '+JSON.stringify(s));
    const key=async(k,want)=>{await p.keyboard.press(k);await frames(p);const t=await look(p);assert.ok(t.expanded===want&&t.collapsed===(want==='false')&&t.focus==='board-collapse'&&t.shown,`${label} ${k}: aria-expanded ${want}, focus kept `+JSON.stringify(t));};
    await key('Enter',s.expanded==='true'?'false':'true');await key('Space',s.expanded);
    await p.evaluate(()=>document.activeElement.blur());
    await p.evaluate(()=>scrollTo(0,0));await frames(p);s=await look(p);
    assert.ok(!s.collapsed&&s.hidden,label+' back at the top: expanded, toggle hidden');
    await ctx.close();cases++;
  }
  // No scroll anchoring (e.g. older iOS Safari): the module shifts scrollY itself so the content stays in place.
  {const {ctx,p}=await open({width:390,height:844});await p.addStyleTag({content:'html{overflow-anchor:none}'});
    await wheelUntil(p,()=>document.getElementById('board').classList.contains('is-collapsed'));await frames(p);
    const top=()=>p.evaluate(()=>document.querySelectorAll('#act .abrow')[3].getBoundingClientRect().top);
    const t0=await top();await tap(p);await frames(p);const t1=await top();
    assert.ok(Math.abs(t1-t0)<=2,`no anchoring: expand keeps the content in place (${t0} -> ${t1})`);
    await tap(p);await frames(p);const t2=await top();
    assert.ok(Math.abs(t2-t0)<=2,`no anchoring: collapse keeps the content in place (${t0} -> ${t2})`);
    await ctx.close();cases++;}
  // Desktop shell never collapses; a short wide window is the mobile layout and does.
  {const {ctx,p}=await open({width:1280,height:800});
    // The desktop shell itself does not scroll the window; add page height so the window scroll the module listens to
    // really moves far past the board, and the desktop guard (not the top rule) is what keeps the board open.
    await p.evaluate(()=>{const spacer=document.createElement('div');spacer.style.height='4000px';document.body.append(spacer);scrollTo(0,2000);});await frames(p);const s=await look(p);
    assert.ok(s.y>1000&&!s.collapsed&&!s.shown,'1280x800 desktop shell: scrolled window, never collapses, no toggle '+JSON.stringify(s));await ctx.close();cases++;}
  // A modal dialog fixes the body (scrollY reads 0) and restores the position on close: the collapsed board stays
  // collapsed and the content stays in place, also after focus returns to ☰ inside the board.
  {const {ctx,p}=await open({width:390,height:844});
    await wheelUntil(p,()=>document.getElementById('board').classList.contains('is-collapsed'));await frames(p);
    const row=()=>p.evaluate(()=>[scrollY,document.querySelectorAll('#act .abrow')[3].getBoundingClientRect().top]);const before=await row();
    {const b=await p.locator('#board-menu-toggle').boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);}
    await p.locator('#board-help').click();await p.locator('#information-help').waitFor({state:'visible'});await frames(p);
    assert.equal((await look(p)).collapsed,true,'dialog open: board stays collapsed');
    await p.keyboard.press('Escape');await p.locator('#information-help').waitFor({state:'hidden'});await frames(p);
    const after=await row(),s=await look(p);
    assert.ok(s.collapsed&&Math.abs(after[1]-before[1])<=2&&after[0]===before[0],`dialog closed: still collapsed, content in place ${JSON.stringify([before,after,s.focus])}`);
    await p.mouse.wheel(0,120);await frames(p);
    assert.equal((await look(p)).collapsed,true,'after the dialog: scrolling keeps the board collapsed');
    await ctx.close();cases++;}
  // Leaving ホーム saves its page position and coming back restores it (decision-presentation.js navigate). The board
  // comes back as it was then: at the top of 選手 it expands, and restoring under the expanded board let scroll anchoring
  // pull the position back by the height change once the board collapsed (allocation 844x390 CI: 261 -> 132), and made
  // the return alignment measure the expanded header. Expanded (not pinned), collapsed and pinned-open boards are checked,
  // with and without scroll anchoring; tapping ホーム while on it must not jump back to the position saved earlier.
  for(const anchoring of [true,false]){const {ctx,p}=await open({width:390,height:844});
    if(!anchoring)await p.addStyleTag({content:'html{overflow-anchor:none}'});
    const click=async selector=>{const b=await p.locator(selector).boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);};
    const view=()=>p.evaluate(()=>({y:scrollY,row:document.querySelectorAll('#act .abrow')[3].getBoundingClientRect().top,collapsed:document.getElementById('board').classList.contains('is-collapsed')}));
    const roundTrip=async label=>{
      const before=await view();await click('[data-main-view="player"]');await p.locator('#view-home').waitFor({state:'hidden'});
      await p.evaluate(()=>scrollTo(0,0));await frames(p);await frames(p);
      assert.equal((await look(p)).collapsed,false,label+': the board expands at the top of 選手');
      await click('[data-main-view="home"]');await p.locator('#view-home').waitFor({state:'visible'});for(let i=0;i<3;i++)await frames(p);
      const after=await view();
      assert.ok(after.y===before.y&&after.collapsed===before.collapsed&&Math.abs(after.row-before.row)<=1,`${label}: ホーム comes back at the same position and board ${JSON.stringify({before,after})}`);
      return after;
    };
    // An ordinary expanded board (above its own height) comes back unpinned: it still collapses only past its height.
    const h=(await look(p)).height,y1=Math.round(h*.3),y2=y1+40;assert.ok(y1>4&&y2<h-1,'expanded case fits under the board height '+h);
    await p.evaluate(y=>scrollTo(0,y),y1);await frames(p);await frames(p);
    assert.equal((await roundTrip('expanded')).collapsed,false);
    await p.evaluate(y=>scrollTo(0,y),y2);await frames(p);await frames(p);
    assert.equal((await look(p)).collapsed,false,'after the return: an unpinned expanded board still waits for its own height');
    await wheelUntil(p,()=>document.getElementById('board').classList.contains('is-collapsed'));await p.mouse.wheel(0,120);await frames(p);
    assert.equal((await roundTrip('collapsed')).collapsed,true);
    await p.mouse.wheel(0,120);await frames(p);await frames(p);const here=await view();
    await click('[data-main-view="home"]');for(let i=0;i<3;i++)await frames(p);
    assert.deepEqual(await view(),here,'tapping ホーム while on it keeps the page and the board');
    await tap(p);await frames(p);const pinned=await look(p);
    assert.ok(!pinned.collapsed&&pinned.y>pinned.height,'pinned open below the expanded board height '+JSON.stringify(pinned));
    assert.equal((await roundTrip('pinned open')).collapsed,false);
    await p.mouse.wheel(0,120);await frames(p);await p.mouse.wheel(0,120);await frames(p);
    assert.equal((await look(p)).collapsed,true,'after the return: scrolling on collapses the pinned board again');
    await ctx.close();cases++;}
  {const {ctx,p}=await open({width:1280,height:640});
    await wheelUntil(p,()=>document.getElementById('board').classList.contains('is-collapsed'));const s=await look(p);
    assert.ok(s.shown&&s.expanded==='false'&&synced(s),'1280x640 (mobile layout): collapses');await ctx.close();cases++;}
  // After a choice the game focuses the new card's heading and scrolls it under the header (decision-presentation.js
  // scrollIntoView, html scroll-padding-top = --game-header-height). Where that scroll collapses the board, the heading
  // must sit under the collapsed header exactly as when the board was already collapsed (at the page end it may only
  // sit lower). First a control choice made collapsed, then the player expands the board before each choice, up to a
  // new-season choice (社会人野球へ / 続ける). Re-rendering choices collapsed the board in the same frame as that scroll
  // and left the heading at the expanded height (NPBドラフトへ: 137px, 社会人野球へ: 160px, control -7px). The page-end
  // check cannot see that, so the run must check NPBドラフトへ with the page still scrollable; if a content change moves
  // it to the page end, this fails and needs another re-rendering choice. UI-LAYOUT-COMBO-01 batch 2: with the taller
  // note cards no single run reaches both, so 320x568 large checks NPBドラフトへ and 375x667 large the new-season choice.
  for(const run of [{width:320,height:568,fontSize:'large',need:'draft'},{width:375,height:667,fontSize:'large',need:'season'}]){const {ctx,p}=await open(run);
    const pick=()=>p.evaluateHandle(()=>{const rows=[...document.querySelectorAll('#act .abrow')].filter(e=>e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('capped')),buttons=[...document.querySelectorAll('#act button:not([data-fa-sort])')].filter(e=>!e.disabled&&!/元に戻す|すべてリセット/.test(e.innerText));return buttons.find(e=>e.innerText.trim().startsWith('通常投球'))||rows[0]||buttons.find(e=>/配分を確定|配分完了|次へ|完了/.test(e.innerText))||buttons.find(e=>/NPBドラフト|プロ志望|オファーを受ける|契約を結|指名を受け|入団/.test(e.innerText))||buttons[0]||null;});
    // The new card settles over a few frames; read the heading once its position holds for 3 frames.
    const settled=async()=>{let last=null,same=0;for(let i=0;i<90&&same<3;i++){await frames(p);const r=await p.evaluate(()=>{const a=document.activeElement,nav=document.getElementById('main-nav').getBoundingClientRect().bottom;return a?.tagName==='H4'?{gap:Math.round(a.getBoundingClientRect().top-nav),free:scrollY<document.documentElement.scrollHeight-innerHeight-1,collapsed:document.getElementById('board').classList.contains('is-collapsed')}:null;});same=JSON.stringify(r)===JSON.stringify(last)?same+1:0;last=r;}return last;};
    let control=null,pinnedCollapses=0,freeChecks=0,draftFree=false,seasonChecked=false;
    for(let step=0;step<300&&!(run.need==='draft'?draftFree:seasonChecked);step++){
      const el=(await pick()).asElement();assert.ok(el,'choice alignment: an action is available at step '+step);
      const text=(await el.evaluate(e=>e.innerText||e.textContent)).trim();
      await el.scrollIntoViewIfNeeded();await frames(p);
      const pinned=control!==null&&await p.evaluate(()=>document.getElementById('board-collapse').getAttribute('aria-expanded')==='false');
      if(pinned){await tap(p);await frames(p);}
      // The board state when the click lands. The click is dispatched on the element: Playwright's own click scrolls
      // first, which on a slow CPU (CI) re-collapsed the board the run had just expanded, so the new-season choice
      // was never checked (Full 2026-12-12, run 48910450062). The choice is already in view (scrollIntoViewIfNeeded).
      await p.evaluate(()=>{window.__boardAtClick=null;document.addEventListener('click',()=>{window.__boardAtClick=document.getElementById('board').classList.contains('is-collapsed');},{capture:true,once:true});});
      await el.evaluate(e=>e.click());const before=await p.evaluate(()=>window.__boardAtClick);await el.dispose();
      assert.equal(typeof before,'boolean','choice alignment: board state recorded at the click, step '+step);
      assert.ok(!pinned||before===false,'choice alignment: the board the run expanded is still expanded at the click, step '+step);
      const r=await settled();
      if(!r)continue; // not a choice card
      if(control===null){if(before&&r.collapsed&&r.free)control=r.gap;continue;}
      if(before||!r.collapsed)continue;
      // At the page end the heading cannot scroll higher; it may only sit lower, never above the control position.
      assert.ok(r.free?Math.abs(r.gap-control)<=2:r.gap>=control-2,`choice alignment: "${text.split('\n')[0]}" collapsed the board, heading ${r.gap}px from the header${r.free?'':' at the page end'} (collapsed before the choice: ${control}px)`);
      pinnedCollapses++;if(r.free){freeChecks++;if(/^NPBドラフトへ$/.test(text.split('\n')[0]))draftFree=true;}
      if(/^社会人野球(へ|を続ける)/.test(text))seasonChecked=true;
    }
    // The scrollable gate is NPBドラフトへ (batch 1 plan §5.1): new-season choices mostly land at the page end and their
    // scrollable count varies with timing, so the season run only has to reach one with a control gap.
    assert.ok(control!==null&&(run.need==='draft'?pinnedCollapses>=2&&freeChecks>=1&&draftFree:seasonChecked),`choice alignment reached (${run.width}x${run.height} ${run.need}): control ${control}, ${pinnedCollapses} collapsing choices (${freeChecks} scrollable), NPBドラフトへ scrollable ${draftFree}, new-season choice ${seasonChecked}`);
    await ctx.close();cases++;}
  assert.deepEqual(errors,[],'console errors / failed JS-CSS');
  console.log(`board-collapse-e2e: ${cases} contexts PASS (4 themes x 390/375/320 x medium/large, 320 long name, no-anchoring, 1280x800, home return x2 (anchoring/none), 1280x640, dialog, choice alignment).`);
}finally{await browser.close();server.close();}
