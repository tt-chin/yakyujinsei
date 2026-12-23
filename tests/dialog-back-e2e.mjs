// UX-MOBILE-01 I-1 batch 3: the browser back gesture closes the open <dialog> as Escape does.
// Every dialog closes on history.back() with its own cleanup; other ways of closing take the
// extra history entry back; the ☰ menu hands its entry over; confirmations resolve after the
// entry is gone (the seed URL survives a confirmed new career); <details> adds no entry.
// No project dependency: pass --playwright=<installed package directory> when needed.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const arg=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const root=fileURLToPath(new URL('../',import.meta.url));
const pw=createRequire(import.meta.url)(arg('playwright')||'playwright');

const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json'};
// The bug report dialog asks its API for availability; answer as the unconfigured worker does.
const server=createServer(async(req,res)=>{try{
  if(req.url==='/api/bug-reports/config'){res.setHeader('Content-Type','application/json');res.end('{"available":false}');return;}
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(rel.split('/').includes('..'))throw Error('path');
  const body=await readFile(path.join(root,'docs',rel));
  res.setHeader('Content-Type',types[path.extname(rel)]||'application/octet-stream');res.end(body);
}catch(e){res.statusCode=404;res.end(String(e));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/`;
const SEED='dialog-back-e2e';

let browser,checks=0;const errors=[];
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const settled=async p=>{await p.evaluate(()=>import('/src/ui/dialog-history.js').then(m=>m.afterDialogHistory()));await frames(p);};
const openIds=p=>p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id));
// Mark the entry the page is on before a dialog opens, so returning to it is observable.
let marks=0;
const mark=async p=>{const id=++marks;await p.evaluate(id=>history.replaceState({e2eBase:id},''),id);return id;};
const entry=p=>p.evaluate(()=>({state:history.state,length:history.length,search:location.search}));
const back=async(p,id)=>{
  await p.evaluate(()=>history.back());
  const closed=await p.waitForFunction(id=>!document.getElementById(id)?.open,id,{timeout:5000}).then(()=>true,()=>false);
  assert(closed,id+': history.back() closes the dialog');await settled(p);
};
const pops=p=>p.evaluate(()=>window.__pops);
const countPops=()=>{window.__pops=0;addEventListener('popstate',()=>window.__pops++);};
const viaMenu=async(p,item)=>{await p.click('#board-menu-toggle');await p.click('#'+item);};

// Each opener leaves exactly one entry; back closes the dialog with its own cleanup and returns to the marked entry.
const dialogs=[
  {id:'board-menu-panel',open:p=>p.click('#board-menu-toggle'),after:p=>p.evaluate(()=>[document.getElementById('board-menu-toggle').getAttribute('aria-expanded'),document.getElementById('board-menu-panel').hidden,document.activeElement?.id]),expect:['false',true,'board-menu-toggle']},
  {id:'display-preferences',open:p=>viaMenu(p,'board-preferences'),after:p=>p.evaluate(()=>[document.body.classList.contains('display-preferences-open'),document.activeElement?.id]),expect:[false,'board-menu-toggle']},
  {id:'seed-share',open:p=>viaMenu(p,'board-share'),after:p=>p.evaluate(()=>[document.body.classList.contains('seed-share-open'),document.activeElement?.id]),expect:[false,'board-menu-toggle']},
  {id:'information-help',open:p=>viaMenu(p,'board-help'),after:p=>p.evaluate(()=>[document.documentElement.style.overflow,document.activeElement?.id]),expect:['','board-menu-toggle']},
  {id:'bug-report',open:p=>viaMenu(p,'board-bug-report'),after:p=>p.evaluate(()=>[document.documentElement.style.overflow,document.activeElement?.id]),expect:['','board-menu-toggle']},
  {id:'confirmation-dialog',open:p=>viaMenu(p,'btn-restart'),after:p=>p.evaluate(()=>[document.getElementById('board').style.display,document.documentElement.style.overflow,location.pathname]),expect:['','','/']},
  {id:'jersey-dialog',open:p=>p.evaluate(()=>{window.__jersey='pending';import('/src/ui/jersey-dialog.js').then(m=>m.chooseJerseyNumber({title:'背番号の変更',summary:'E2E',note:'E2E',selected:18,confirmLabel:'変更する'})).then(v=>{window.__jersey=v;});}),after:async p=>{await p.waitForFunction(()=>window.__jersey!=='pending');return p.evaluate(()=>[window.__jersey,document.documentElement.style.overflow]);},expect:[null,'']},
];

try{
  browser=await pw.chromium.launch({channel:arg('browser')||'chrome',headless:true});
  for(const [label,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}]]){
    const context=await browser.newContext(options);await context.addInitScript(countPops);const page=await context.newPage();
    page.on('pageerror',e=>errors.push(`${label} pageerror: ${e.message}`));
    page.on('console',m=>{if(m.type()==='error'&&m.location().url!==base+'favicon.ico')errors.push(`${label} console: ${m.text()} @ ${m.location().url}`);});
    page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(`${label} ${r.status()} ${r.url()}`);});

    // Title: toggling <details> (its open attribute) adds no history entry.
    await page.goto(base+'guide.html',{waitUntil:'domcontentloaded'});
    await page.goto(base+'?seed='+SEED,{waitUntil:'domcontentloaded'});await page.waitForSelector('#btn-start:enabled');
    let before=await entry(page);
    await page.click('#home-settings summary');await page.click('#home-settings summary');await settled(page);
    assert.deepEqual(await entry(page),before,label+': <details> toggles add no history entry');checks++;

    // No save yet: start directly.
    await page.click('#btn-start');await page.waitForSelector('#board-menu-toggle',{state:'visible'});
    assert.equal(new URL(page.url()).searchParams.get('seed'),SEED,label+': started career keeps the seed URL');

    for(const dialog of dialogs){
      const id=await mark(page);before=await entry(page);const popsBefore=await pops(page);
      await dialog.open(page);await page.waitForFunction(id=>document.getElementById(id)?.open,dialog.id);await settled(page);
      assert.equal(await pops(page),popsBefore,`${label} ${dialog.id}: opening traverses no history (the ☰ menu hands its entry over)`);
      assert.deepEqual(await openIds(page),[dialog.id],`${label} ${dialog.id}: only this dialog is open`);
      const opened=await entry(page);
      assert.deepEqual(opened.state,{dialogHistory:1},`${label} ${dialog.id}: opening adds the dialog entry`);
      assert.equal(opened.search,before.search,`${label} ${dialog.id}: the URL is unchanged`);
      await back(page,dialog.id);
      assert.deepEqual(await openIds(page),[],`${label} ${dialog.id}: back closes it`);
      assert.deepEqual(await dialog.after(page),dialog.expect,`${label} ${dialog.id}: the same cleanup as Escape`);
      const after=await entry(page);
      // One back reaches the marked entry, so the ☰ menu handed its entry over instead of adding a second.
      assert.deepEqual(after.state,{e2eBase:id},`${label} ${dialog.id}: back returns to the entry before the dialog`);
      assert.equal(after.search,'?seed='+SEED,`${label} ${dialog.id}: seed URL kept`);checks++;
    }

    // Other ways of closing take the dialog entry back.
    const closers=[
      ['close button',async()=>{await page.click('#board-menu-toggle');await page.click('#board-menu-close');},'board-menu-panel'],
      ['Escape',async()=>{await viaMenu(page,'board-preferences');await page.waitForFunction(()=>document.getElementById('display-preferences').open);await page.keyboard.press('Escape');},'display-preferences'],
      ['confirmation cancel',async()=>{await viaMenu(page,'btn-restart');await page.click('#confirmation-cancel');},'confirmation-dialog'],
      ['backdrop',async()=>{
        await page.click('#board-menu-toggle');
        const point=await page.evaluate(()=>{const r=document.getElementById('board-menu-panel').getBoundingClientRect();const w=innerWidth,h=innerHeight;
          return [[4,h-4],[w-4,h-4],[4,4]].find(([x,y])=>x<r.left||x>r.right||y<r.top||y>r.bottom)||null;});
        assert(point,label+': a backdrop point outside the menu exists');await page.mouse.click(...point);},'board-menu-panel'],
    ];
    for(const [how,close,dialogId] of closers){
      const id=await mark(page);
      await close();await page.waitForFunction(id=>!document.getElementById(id).open,dialogId);await settled(page);
      assert.deepEqual((await entry(page)).state,{e2eBase:id},`${label} ${how}: the dialog entry is taken back`);checks++;
    }

    // Repeated open/close leaves no entries behind: one back from the game reaches the guide page.
    for(let i=0;i<5;i++){await page.click('#board-menu-toggle');await settled(page);await page.click('#board-menu-close');await settled(page);}
    for(let i=0;i<3;i++){await viaMenu(page,'board-preferences');await settled(page);await page.keyboard.press('Escape');await settled(page);}
    // The back leaves the page, so it starts after evaluate() has returned (else: "Execution context was destroyed", Tests #448).
    await Promise.all([page.waitForURL(base+'guide.html'),page.evaluate(()=>{setTimeout(()=>history.back(),0);})]);checks++;

    // A save now exists: a confirmed new career starts with the seed URL on the page's own entry.
    await page.goto(base,{waitUntil:'domcontentloaded'});await page.click('#save-new');await page.waitForSelector('#btn-start:enabled');
    await mark(page);
    await page.click('#btn-start');await page.waitForFunction(()=>document.getElementById('confirmation-dialog')?.open);
    let popsBefore=await pops(page);
    await page.click('#confirmation-ok');await page.waitForSelector('#board-menu-toggle',{state:'visible'});await settled(page);
    assert.equal(await pops(page),popsBefore+1,label+': the confirmation entry was taken back (one popstate)');
    const started=await entry(page);
    assert.equal(started.state,null,label+': the career entry replaced the base entry (no dialog entry left)');
    assert.match(started.search,/^\?seed=[^&]+$/,label+': confirmed new career keeps its seed URL');checks++;

    // Back in a confirmation is a cancel: the career stays.
    await viaMenu(page,'btn-restart');await page.waitForFunction(()=>document.getElementById('confirmation-dialog').open);
    await back(page,'confirmation-dialog');await page.waitForTimeout(300);
    assert.equal(new URL(page.url()).search,started.search,label+': cancelled restart stays in the career');checks++;

    // Confirmed restart reaches the title.
    await viaMenu(page,'btn-restart');await page.waitForFunction(()=>document.getElementById('confirmation-dialog').open);
    await Promise.all([page.waitForURL(base),page.click('#confirmation-ok')]);
    await page.waitForFunction(()=>document.getElementById('start')?.style.display!=='none'&&document.getElementById('board').style.display==='none');checks++;

    // Reload with a dialog open: the entry before it was left manual by the old page; arriving there turns it back to auto.
    await page.click('.start-information [data-open-preferences]');await page.waitForFunction(()=>document.getElementById('display-preferences')?.open);await settled(page);
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.getElementById('start')?.style.display!=='none');await settled(page);
    await page.evaluate(()=>history.back());await page.waitForTimeout(300);
    const restored=await page.waitForFunction(()=>history.scrollRestoration==='auto',null,{timeout:2000}).then(()=>true,()=>false);
    assert(restored,label+': an entry left manual before a reload is automatic again on arrival');checks++;

    // Storage unavailable: 「セーブせずに始める」 starts right after the confirmation resolves,
    // so the seed URL depends on the dialog entry being gone first.
    {
      const unsaved=await browser.newContext(options);
      await unsaved.addInitScript(()=>Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){throw new DOMException('injected denied','SecurityError');}}}));
      await unsaved.addInitScript(countPops);
      const p=await unsaved.newPage();p.on('pageerror',e=>errors.push(`${label} unsaved pageerror: ${e.message}`));
      p.on('console',m=>{if(m.type()==='error'&&m.location().url!==base+'favicon.ico')errors.push(`${label} unsaved console: ${m.text()} @ ${m.location().url}`);});
      p.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(`${label} unsaved ${r.status()} ${r.url()}`);});
      await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForSelector('#btn-start:enabled');
      assert.equal(await p.locator('#btn-start').innerText(),'セーブせずに始める',label+': storage is unavailable');
      await mark(p);
      await p.click('#btn-start');await p.waitForFunction(()=>document.getElementById('confirmation-dialog')?.open);
      const popsBefore=await pops(p);
      await p.click('#confirmation-ok');await p.waitForSelector('#board-menu-toggle',{state:'visible'});await settled(p);await p.waitForTimeout(300);
      assert.equal(await pops(p),popsBefore+1,label+': the unsaved confirmation entry was taken back (one popstate)');
      const now=await entry(p);
      assert.equal(now.state,null,label+': unsaved career entry replaced the base entry');
      assert.match(now.search,/^\?seed=[^&]+$/,label+': unsaved career keeps its seed URL');checks++;
      await unsaved.close();
    }

    // Mobile: closing by back keeps the background scroll position.
    if(label==='mobile'){
      await page.click('#save-continue');await page.waitForSelector('#board-menu-toggle',{state:'visible'});
      // A few choices lengthen the log so the window itself scrolls.
      for(let i=0;i<6;i++){const button=await page.$('#act button:not([disabled])');if(!button)break;await button.click();await page.waitForTimeout(300);}
      const y=await page.evaluate(()=>{scrollTo(0,document.documentElement.scrollHeight);return scrollY;});
      assert(y>=40,label+': page scrolls enough to observe the position ('+y+')');
      await page.evaluate(()=>{const t=document.getElementById('board-menu-toggle');t.click();});
      await page.waitForFunction(()=>document.getElementById('board-menu-panel').open);await settled(page);
      await back(page,'board-menu-panel');
      assert.equal(await page.evaluate(()=>scrollY),y,label+': background scroll position kept (menu, back)');checks++;
      // A background-locking dialog scrolls the page to 0 before its entry is pushed; the take-back must not restore that 0.
      // WebKit reads the restoration mode after popstate, so it must still be manual for listeners after ours.
      await page.evaluate(()=>{window.__modes=[];addEventListener('popstate',()=>window.__modes.push(history.scrollRestoration));});
      for(const how of ['button','back']){
        await page.evaluate(()=>{window.__modes=[];});
        await page.evaluate(()=>document.getElementById('board-updates').click());
        await page.waitForFunction(()=>document.getElementById('information-updates')?.open);await settled(page);
        assert.equal(await page.evaluate(()=>scrollY),0,label+': the background lock is in place');
        if(how==='back')await back(page,'information-updates');
        else{await page.locator('#information-updates button').first().click();await page.waitForFunction(()=>!document.getElementById('information-updates').open);await settled(page);}
        assert.equal(await page.evaluate(()=>scrollY),y,`${label}: background scroll position kept (locking dialog, ${how})`);
        const modes=await page.evaluate(()=>window.__modes);
        assert(modes.length>0&&modes.every(mode=>mode==='manual'),`${label}: restoration stays manual through popstate (${how}): ${modes}`);
        const auto=await page.waitForFunction(()=>history.scrollRestoration==='auto',null,{timeout:2000}).then(()=>true,()=>false);
        assert(auto,`${label}: scroll restoration is automatic again (${how})`);checks++;
      }
    }
    await context.close();
  }
  assert.deepEqual(errors,[],'no page errors, console errors or failed local requests');
  console.log(`dialog-back-e2e: ${checks} checks PASS (desktop/mobile: 7 dialogs closed by back, 4 other closers, menu hand-over, no residue, confirmed start keeps ?seed=, back cancels, <details>)`);
}finally{await browser?.close();server.close();}
