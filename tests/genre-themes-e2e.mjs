// UI-THEME-STYLE-01: the genre themes (GENRES below) change shapes in their own stylesheets (theme-<id>.css).
// 1. Board and buttons at the first dice allocation, with the widest values: cells neither overlap nor cut text, label
//    and value never collide, 年俸 keeps a 44px target without covering the next cell, the disabled 確定 label is
//    readable, warning buttons keep their edge (hovered too), and the settings dialog gets the theme outline.
// 2. Isolation: with a stylesheet on or off, no element of any other theme changes a computed style, and switching to
//    a genre theme and back restores every one. The theme itself must differ (the comparison sees the stylesheet).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {closeTestBrowser} from './support/browser-cleanup.mjs';
import {contrastRatio,composite} from './support/theme-colors.mjs';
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
// edge: dialog outline; level: cards never tilt, not even while they appear; pills: label and value share one line in each cell; overall: 総合 size by font scale;
// content: least share of a 390x844 screen left below the tabs (the POC windows took it down to 64%).
const GENRES={slowlife:{edge:'3px',pills:true,overall:{medium:24,xlarge:31.2}},manga:{edge:'4px',pills:false,level:true},rpg:{edge:'2px',pills:false,level:true,content:.69}};
const errors=[];
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const open=async({width,height,theme,fontSize='medium',pos='IF'})=>{
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'}),p=await ctx.newPage();
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.addInitScript(([theme,fontSize])=>localStorage.setItem('yakyujinsei.display.v1',JSON.stringify({schemaVersion:1,theme,fontSize,density:'standard'})),[theme,fontSize]);
  await p.goto(local+'/?seed=board-collapse-01');await p.waitForFunction(()=>document.querySelector('#btn-start')?.disabled===false);
  await p.locator(`#seg-pos [data-v="${pos}"]`).click();await p.locator('#in-name').fill('前田博光');await p.locator('#btn-start').click();await p.locator('#log .card').first().waitFor();
  return {ctx,p};
};
const allocate=async p=>{await p.locator('#act button').filter({hasText:'トレーニング成果を割り振る'}).click();await p.locator('#act .abrow').first().waitFor();await p.evaluate(()=>scrollTo(0,0));await frames(p);};
const rgb=s=>({rgb:s.match(/[\d.]+/g).slice(0,3).map(v=>v/255),alpha:1});
let cases=0,failure;
try{
  await Promise.all(Object.entries(GENRES).map(async([theme,{edge,pills,level,content,overall}])=>{for(const [width,height] of [[390,844],[360,740],[320,568],[1280,800]])for(const fontSize of ['medium','xlarge'])for(const pos of ['IF','P']){
    const label=`${theme} ${width}x${height} ${fontSize} ${pos}`,{ctx,p}=await open({width,height,theme,fontSize,pos});await allocate(p);
    // The widest values: a three-digit overall, a late-career salary, a full risk and a full TJ gauge.
    await p.evaluate(()=>{document.querySelector('#bd-ovr').textContent='100';document.querySelector('#bd-sal').textContent='123,456,789';document.querySelector('#bd-risk').textContent='100%';const tj=document.querySelector('#bd-tj-gauge');if(tj.textContent)tj.textContent='100.0 / 100';});await frames(p);
    const s=await p.evaluate(pills=>{
      const cells=[...document.querySelectorAll('#bd-grid .bd-cell:not([hidden])')],rects=cells.map(e=>e.getBoundingClientRect()),board=document.querySelector('#board').getBoundingClientRect(),overlap=[];
      rects.forEach((a,i)=>rects.slice(i+1).forEach((b,j)=>{if(a.right>b.left+.5&&b.right>a.left+.5&&a.bottom>b.top+.5&&b.bottom>a.top+.5)overlap.push([i,i+1+j]);}));
      document.querySelectorAll('#al-btm .btn.warn').forEach(e=>e.disabled=false);
      const text=e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect();};
      const cut=cells.flatMap((c,i)=>[...c.querySelectorAll('b,span')].filter(e=>{const r=text(e);return r.width&&(r.left<rects[i].left-.5||r.right>rects[i].right+.5||r.top<rects[i].top-1.5||r.bottom>rects[i].bottom+1.5);}).map(e=>e.id||e.textContent));
      const inner=cells.slice(pills?1:0).filter(c=>{const v=text(c.querySelector('b')),l=text(c.querySelector('span'));return pills?v.left<l.right-.5:Math.min(v.bottom,l.bottom)-Math.max(v.top,l.top)>2;}).length;
      const t=document.querySelector('#salary-detail-trigger'),r=t.getBoundingClientRect(),x=r.left+r.width/2;let top=r.top,bottom=r.bottom;
      const hit=y=>document.elementFromPoint(x,y)?.closest('#salary-detail-trigger')===t;while(hit(top-1))top--;while(hit(bottom))bottom++;
      const risk=document.querySelector('#bd-risk').closest('.bd-cell'),q=risk.getBoundingClientRect();
      const main=document.querySelector('#al-btm .main'),m=getComputedStyle(main),reset=[...document.querySelectorAll('#al-btm .btn.warn')],probe=document.createElement('i');probe.style.color='var(--warning-edge)';document.body.append(probe);const warning=getComputedStyle(probe).color;probe.remove();
      return {overallSize:parseFloat(getComputedStyle(document.querySelector('#bd-ovr')).fontSize),count:cells.length,overlap,cut,inner,target:bottom-top,risk:[q.top+1,q.top+q.height/2].every(y=>risk.contains(document.elementFromPoint(q.left+q.width/2,y))),outside:rects.some(a=>a.right>board.right||a.left<board.left),
        page:document.documentElement.scrollWidth>innerWidth,disabled:main.disabled,color:m.color,bg:m.backgroundColor,opacity:+m.opacity,behind:getComputedStyle(document.querySelector('#al-btm')).backgroundColor,warn:reset.length&&reset.every(e=>e.disabled||getComputedStyle(e).borderTopColor===warning),
        below:1-document.querySelector('#main-nav').getBoundingClientRect().bottom/innerHeight,ground:getComputedStyle(document.querySelector('#board')).backgroundColor,inks:[...document.querySelectorAll('#bd-name,#bd-year,.lamp.on,#save-live p,#bd-grid .bd-cell:not([hidden]) :is(b,span)')].map(e=>[e.id||e.textContent,getComputedStyle(e).color])};
    },pills);
    if(overall)assert.ok(Math.abs(s.overallSize-overall[fontSize])<.05,label+' 総合 follows font scale: '+s.overallSize);
    assert.equal(s.count,pos==='P'?4:3,label+' board cells');
    assert.deepEqual([s.overlap,s.cut,s.inner,s.outside,s.page],[[],[],0,false,false],label+' board layout '+JSON.stringify(s));
    assert.ok(s.target>=44&&s.risk,label+' 年俸 target '+JSON.stringify(s));
    assert.ok(s.disabled&&contrastRatio(composite({...rgb(s.color),alpha:s.opacity},rgb(s.behind)),composite({...rgb(s.bg),alpha:s.opacity},rgb(s.behind)))>=4.5,label+' disabled 確定 is readable '+JSON.stringify(s));
    for(const [name,color] of s.inks)assert.ok(contrastRatio(rgb(color),rgb(s.ground))>=4.5,`${label} board text ${name}: ${color} on ${s.ground}`);
    if(content&&width===390&&fontSize==='medium')assert.ok(s.below>=content,label+' content share '+s.below);
    if(level){await p.emulateMedia({reducedMotion:'no-preference'});assert.deepEqual(await p.evaluate(()=>[...new Set([...document.querySelectorAll('#log .card')].map(e=>getComputedStyle(e).animationName))]),['pop'],label+' cards appear without a tilt');await p.emulateMedia({reducedMotion:'reduce'});}
    assert.ok(s.warn,label+' warning buttons keep the warning edge');
    if(width>=500){
      const warnings=p.locator('#al-btm .btn.warn');
      for(const button of await warnings.all()){
        await button.hover();
        await button.evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished)));
        assert.ok(await button.evaluate(e=>{const probe=document.createElement('i');probe.style.color='var(--warning-edge)';document.body.append(probe);const color=getComputedStyle(probe).color;probe.remove();return e.matches(':hover')&&getComputedStyle(e).borderTopColor===color;}),label+' hovered warning keeps the warning edge');
      }
    }
    await p.evaluate(()=>document.querySelector('#board-preferences').click());await p.locator('#display-preferences[open]').waitFor();
    assert.equal(await p.locator('#display-preferences').evaluate(e=>getComputedStyle(e).borderTopWidth),edge,label+' dialog outline');
    cases++;await ctx.close();
  }}));
  // Every dialog gets the theme outline, whatever ids its own stylesheet uses.
  await Promise.all(Object.entries(GENRES).map(async([theme,{edge}])=>{
    const {ctx,p}=await open({width:390,height:844,theme}),got=await p.evaluate(()=>[...document.querySelectorAll('dialog')].map(d=>[d.id||d.className,getComputedStyle(d).borderTopWidth]));
    assert.ok(got.length>=3,theme+' dialogs present');for(const [name,width] of got)assert.equal(width,edge,`${theme} dialog ${name} outline`);
    cases++;await ctx.close();
  }));
  // rpg: a single command is filled; a choice list is borderless with one ▶ on the first or focused choice; warnings keep
  // their edge; focus rings reach 3:1 on what is around them (the night page or a window).
  {
    const {ctx,p}=await open({width:390,height:844,theme:'rpg'});
    const look=()=>p.evaluate(()=>[...document.querySelectorAll('#act>.btn')].map(b=>{const s=getComputedStyle(b),c=getComputedStyle(b,'::before');return {bg:s.backgroundColor,edge:s.borderTopColor,cursor:c.content.includes('▶')&&c.opacity==='1'};}));
    const [single]=await look();assert.deepEqual([single.bg,single.cursor],['rgb(35, 40, 71)',false],'single command stays filled');
    await p.evaluate(()=>{const act=document.querySelector('#act');act.dataset.decisionKind='CHOICE';act.querySelector('.btn').insertAdjacentHTML('afterend','<button class="btn">B</button><button class="btn warn">C</button>');});
    let list=await look();assert.deepEqual(list.map(b=>b.cursor),[true,false,false],'cursor starts on the first choice');
    assert.deepEqual(list.map(b=>b.edge==='rgba(0, 0, 0, 0)'),[true,true,false],'only the warning choice is outlined');
    await p.keyboard.press('Tab');await p.locator('#act>.btn').nth(1).focus();list=await look();assert.deepEqual(list.map(b=>b.cursor),[false,true,false],'cursor follows the focus');
    const ring=async(selector,around)=>{await p.evaluate(s=>{const e=document.querySelector(s);if(e.tabIndex<0)e.tabIndex=0;e.focus();},selector);const s=await p.locator(selector).first().evaluate(e=>[e.matches(':focus-visible'),getComputedStyle(e).outlineColor,getComputedStyle(e).outlineStyle]);
      assert.ok(s[0]&&s[2]==='solid'&&contrastRatio(rgb(s[1]),around)>=3,`rpg focus ring ${selector} ${s}`);};
    const night=rgb('rgb(35, 40, 71)'),paper=rgb('rgb(251, 247, 234)');
    await ring('#act>.btn',paper);await p.locator('#main-nav button').nth(1).click();await p.keyboard.press('Tab');
    await ring('#decision-return',night);await ring('#player-content',night);
    cases++;await ctx.close();
  }
  // rpg: never two cursors. Keyboard focus wins over hover, hover over the first enabled choice; disabled choices neither
  // take the cursor nor hide it.
  {
    const {ctx,p}=await open({width:1280,height:800,theme:'rpg'}),buttons=p.locator('#act>.btn');
    await p.evaluate(()=>{const act=document.querySelector('#act');act.dataset.decisionKind='CHOICE';act.querySelector('.btn').insertAdjacentHTML('afterend','<button class="btn">B</button><button class="btn">C</button>');});
    const cursors=()=>buttons.evaluateAll(list=>list.map(b=>{const c=getComputedStyle(b,'::before');return c.content.includes('▶')&&c.opacity==='1';}));
    const state=()=>buttons.evaluateAll(list=>list.map(b=>[b.matches(':hover'),b.matches(':focus-visible')]));
    const away=async()=>{await p.mouse.move(1,1);await p.evaluate(()=>document.activeElement.blur());};
    await away();assert.deepEqual(await cursors(),[true,false,false],'rpg cursor starts on the first choice');
    await buttons.nth(2).hover();assert.deepEqual(await cursors(),[false,false,true],'rpg cursor follows the pointer');
    await p.keyboard.press('Tab');await buttons.nth(1).focus();
    assert.deepEqual(await state(),[[false,false],[false,true],[true,false]],'rpg hover and keyboard focus are on different choices');
    assert.deepEqual(await cursors(),[false,true,false],'rpg keyboard focus wins over hover');
    await away();await buttons.nth(0).evaluate(b=>{b.disabled=true;});assert.deepEqual(await cursors(),[false,true,false],'rpg cursor skips a disabled first choice');
    await buttons.nth(0).hover({force:true});assert.equal((await state())[0][0],true,'rpg disabled choice is hovered');
    assert.deepEqual(await cursors(),[false,true,false],'rpg hovering a disabled choice keeps the cursor');
    cases++;await ctx.close();
  }
  // rpg at 320 px with the largest text: the content area stays within 1.5 points of standard (measured 50.7% / 51.6%),
  // and a long event text and long choices are complete: nothing clipped, no sideways overflow, and every line can be scrolled clear of the sticky board.
  await Promise.all(['IF','P'].map(async pos=>{
    const share={};
    for(const theme of ['standard','rpg']){
      const {ctx,p}=await open({width:320,height:568,theme,fontSize:'xlarge',pos});await allocate(p);
      share[theme]=await p.evaluate(()=>1-document.querySelector('#main-nav').getBoundingClientRect().bottom/innerHeight);await ctx.close();
    }
    assert.ok(share.rpg>=share.standard-.015,`rpg 320 xlarge ${pos} content share ${JSON.stringify(share)}`);
    const {ctx,p}=await open({width:320,height:568,theme:'rpg',fontSize:'xlarge',pos});
    const long=await p.evaluate(()=>{
      const text='シーズン最後の本拠地戦、先発マウンドを託された。1回を投げ終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力の一球一球をありがとう」と手書きした横断幕が掲げられていた。',act=document.querySelector('#act');
      // A copy of a real card, so the heading size, period line and details are the production ones.
      const real=document.querySelector('#log .card[data-reader-card]'),card=real.cloneNode(true),body=card.querySelector('[data-reader-body]');card.dataset.long='';card.classList.add('gold');
      card.querySelector('h4').textContent=text.slice(0,48);body.innerHTML=`<p>${text.repeat(2)}</p>`;for(let d=body.closest('details');d;d=d.parentElement.closest('details'))d.open=true;real.before(card);
      act.dataset.decisionKind='CHOICE';act.querySelector('.btn').insertAdjacentHTML('afterend',`<button class="btn" data-long>${text.slice(0,60)}<small>${text.slice(0,90)}</small></button><button class="btn warn" data-long>${text.slice(0,60)}<small>${text.slice(0,90)}</small></button>`);
      return [...document.querySelectorAll('[data-long]')].map(e=>{
        e.scrollIntoView({block:'center'});const box=e.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(e);
        const lines=[...g.getClientRects()].filter(r=>r.width),parts=[e,...e.querySelectorAll('h4,p,small,summary,[data-reader-body]')];
        const cut=lines.filter(r=>r.left<box.left-.5||r.right>box.right+.5||r.top<box.top-.5||r.bottom>box.bottom+.5||r.left<0||r.right>innerWidth+.5).length;
        // Each line in turn: scrolled to the middle of the area below the tabs, it must be on top.
        const covered=lines.filter((r,i)=>{const now=()=>[...g.getClientRects()].filter(r=>r.width)[i],nav=()=>document.querySelector('#main-nav').getBoundingClientRect().bottom;
          for(let n=0;n<2;n++){const q=now();scrollBy(0,q.top+q.height/2-(nav()+innerHeight)/2);}
          const q=now();return !e.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2));}).length;
        return {name:e.className,covered,lines:lines.length,cut,clipped:parts.filter(x=>{const c=getComputedStyle(x);return c.webkitLineClamp!=='none'||c.textOverflow!=='clip'||c.display!=='inline'&&(x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1);}).map(x=>x.tagName),heading:e.matches('.card')?parseFloat(getComputedStyle(e.querySelector('h4')).fontSize):null,page:document.documentElement.scrollWidth>innerWidth};
      });
    });
    assert.equal(long.length,3);
    for(const e of long)assert.ok(e.lines>3&&!e.cut&&!e.clipped.length&&(e.heading===null||e.heading>20)&&!e.page&&!e.covered,`rpg 320 xlarge ${pos} long text ${JSON.stringify(e)}`);
    cases++;await ctx.close();
  }));
  // Isolation, on the log, the allocation and the open settings dialog.
  const snapshot=p=>p.evaluate(()=>[...document.querySelectorAll('html,body,body *')].flatMap(e=>[null,'::before','::after'].map(pseudo=>{
    const c=getComputedStyle(e,pseudo);if(pseudo&&c.content==='none')return pseudo;
    return [...c].filter(n=>!n.startsWith('--')).map(n=>n+':'+c.getPropertyValue(n)).join(';');})));
  const count=(a,b)=>{assert.equal(a.length,b.length);return a.filter((v,i)=>v!==b[i]).length;};
  const sheet=(p,genre,on)=>p.evaluate(([genre,on])=>{document.querySelector(`link[href$="theme-${genre}.css"]`).disabled=!on;},[genre,on]);
  await Promise.all(Object.keys(GENRES).flatMap(genre=>[[390,844],[1280,800]].map(size=>[genre,...size])).map(async([genre,width,height])=>{
    const {ctx,p}=await open({width,height,theme:'standard'});
    for(const stage of ['log','allocation','settings']){
      if(stage==='allocation')await allocate(p);
      if(stage==='settings'){await p.evaluate(()=>document.querySelector('#board-preferences').click());await p.locator('#display-preferences[open]').waitFor();}
      const set=async theme=>{await p.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);await frames(p);};
      for(const theme of THEME_IDS){
        await set(theme);const on=await snapshot(p);await sheet(p,genre,false);await frames(p);const off=await snapshot(p);await sheet(p,genre,true);await frames(p);
        const changed=count(on,off);
        if(theme===genre)assert.ok(changed>20,`${genre} ${width} ${stage}: the comparison sees the stylesheet (${changed})`);
        else assert.equal(changed,0,`${genre} ${width} ${stage} ${theme}: stylesheet leaks into another theme`);
      }
      await set('standard');const before=await snapshot(p);await set(genre);await set('standard');
      assert.equal(count(before,await snapshot(p)),0,`${genre} ${width} ${stage}: switching away restores standard`);cases++;
    }
    await ctx.close();
  }));
  assert.deepEqual(errors,[]);
  console.log(`genre-themes-e2e: ${cases} cases PASS.`);
}catch(e){failure=e;}
finally{await closeTestBrowser(browser);server.close();}
if(failure)throw failure;
