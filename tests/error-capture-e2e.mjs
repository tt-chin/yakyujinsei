// QA-REPLAY-01 2b: an uncaught error asks once per page load before opening a prefilled bug report.
// Local browser only; the report endpoint is stubbed and nothing is sent.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {instrumentRng} from './support/rng-instrument.mjs';

const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const {chromium}=createRequire(import.meta.url)(arg('playwright')||'playwright');
const root=path.resolve(fileURLToPath(new URL('../docs/',import.meta.url)));
let reportPosts=0;
const EXPECTED=/E2E_CAPTURE|CHOICE_ACTION_FAILED/;
const hook=`\nwindow.__errorProbe={get:()=>JSON.stringify({state:S,calls:window.__rngCalls||0}),settle:()=>browserSave?.settled(),steps:()=>choiceRecorder.snapshot()?.steps.join(' '),choiceError:()=>choose('診断の検証',[{t:'確認',f:()=>{throw Error('E2E_CAPTURE');}}])};`;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://local');
    if(url.pathname.startsWith('/api/bug-reports')&&req.method!=='GET'){reportPosts++;res.statusCode=500;return res.end();}
    if(url.pathname==='/api/bug-reports/config'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({challenge:'e2e'}));}
    if(url.pathname==='/favicon.ico'){res.statusCode=204;return res.end();}
    const file=path.resolve(root,'.'+url.pathname+(url.pathname==='/'?'index.html':''));if(!file.startsWith(root+path.sep))throw Error('path');
    let body=await readFile(file);
    if(url.pathname==='/src/engine/game.js')body=instrumentRng(body.toString())+hook;
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':'text/html; charset=utf-8');res.end(body);
  }catch(error){res.statusCode=404;res.end(String(error));}
});
const storage=p=>p.evaluate(async()=>{
  const values=[];for(const {name}of await indexedDB.databases()){
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    for(const store of db.objectStoreNames){const read=method=>new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store)[method]();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      const keys=await read('getAllKeys'),rows=await read('getAll');values.push([name,store,keys.map((key,i)=>[key,rows[i]])]);}db.close();
  }return JSON.stringify([values,{...localStorage},{...sessionStorage}]);
});
// The career store's progress entry (UX-MOBILE-01 I-2) apart from the rest of the storage.
const splitProgress=json=>{const [values,...rest]=JSON.parse(json);let progress=null;
  const kept=values.map(([name,store,rows])=>[name,store,rows.filter(([key,value])=>!(name==='yakyujinsei-career'&&store==='career'&&key==='progress'&&(progress=value,true)))]);
  return {kept:JSON.stringify([kept,...rest]),progress};};
const frames=(p,n=2)=>p.evaluate(n=>new Promise(r=>{const f=k=>k?requestAnimationFrame(()=>f(k-1)):r();f(n);}),n);
const active=p=>p.evaluate(()=>{const e=document.activeElement;return e?.closest('[data-reader-error]')&&e.tagName==='H4'?'error-card':e?.id||e?.tagName;});
let browser,cases=0;const errors=[];
const check=(ok,message)=>{assert.ok(ok,message);cases++;};

async function start(width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<900});
  await context.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
  const p=await context.newPage();
  p.on('pageerror',e=>{if(!EXPECTED.test(e.message))errors.push(e.message);});
  p.on('console',m=>{if(m.type()==='error'&&!EXPECTED.test(m.text()))errors.push(m.text());});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await p.goto(base+'/?seed=jp3-infielder-01');await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled);
  await p.locator('#seg-pos [data-v="IF"]').click();await p.locator('#btn-start').click();
  await p.waitForFunction(()=>window.__errorProbe&&document.querySelector('#act button'));await p.evaluate(()=>window.__errorProbe.settle());
  return {context,p};
}
// Order of the error card's focus and the prompt, recorded in the page.
const recordOrder=p=>p.evaluate(()=>{
  window.__order=[];
  document.addEventListener('focusin',e=>{if(e.target.closest('[data-reader-error]')&&e.target.tagName==='H4')window.__order.push('error-card');});
  const showModal=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){window.__order.push('modal:'+this.id);return showModal.call(this);};
});

await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
try{
  browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});
  for(const [width,height]of [[1280,900],[390,844]]){
    console.log('Checking error capture '+width+'x'+height);
    // A choice error (E4): the error card draws and takes focus, then the prompt; OK opens the prefilled report.
    {
      const {context,p}=await start(width,height);const before=await p.evaluate(()=>window.__errorProbe.get()),saved=await storage(p);
      await recordOrder(p);await p.evaluate(()=>window.__errorProbe.choiceError());await frames(p);
      await p.locator('#act button').filter({hasText:'確認'}).click();
      await p.locator('#confirmation-dialog[open]').waitFor();
      check(JSON.stringify(await p.evaluate(()=>window.__order))===JSON.stringify(['error-card','modal:confirmation-dialog']),'error card takes focus before the prompt: '+await p.evaluate(()=>JSON.stringify(window.__order)));
      check(await p.locator('[data-reader-error]').last().textContent().then(t=>t.includes('もう一度選択せず')),'existing error card shown');
      check(await p.locator('#confirmation-title').textContent()==='不具合報告','prompt title');
      check(await p.locator('#confirmation-message').textContent()==='エラーが発生しました。不具合報告を開きますか？エラーの内容は本文に入力されます。送信前に確認・編集できます。','prompt message');
      check(await p.locator('#confirmation-ok').textContent()==='報告を開く'&&await p.locator('#confirmation-cancel').textContent()==='キャンセル','prompt buttons');
      check(await active(p)==='confirmation-cancel','prompt focuses キャンセル');
      const box=await p.locator('#confirmation-dialog').boundingBox();check(box.x>=-1&&box.x+box.width<=width+1&&box.y>=-1&&box.y+box.height<=height+1,'prompt fits '+width);
      await p.locator('#confirmation-ok').click();await p.locator('#bug-report[open]').waitFor();
      check(await p.locator('#bug-report-description').inputValue()==='エラー：Error: E2E_CAPTURE\n\n','report body prefilled with the first line');
      check(!(await p.locator('#bug-report-attach').isChecked()),'the choice record is never ticked for the player');
      check(await active(p)==='bug-report-title','report opens like the menu item');
      await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
      // The native close() refocuses the previous element first; the report's close handler then moves focus to the menu button.
      check(await p.waitForFunction(()=>document.activeElement?.id==='board-menu-toggle',null,{timeout:5000}).then(()=>true,()=>false),'closing returns focus to the menu button');
      // Once per page load: a second error shows only the error card.
      await p.evaluate(()=>window.__errorProbe.choiceError());await frames(p);await p.locator('#act button').filter({hasText:'確認'}).click();
      await frames(p,4);await p.waitForTimeout(200);
      check(await p.locator('dialog[open]').count()===0,'no second prompt in the same page load');
      check(await active(p)==='error-card','second error card keeps focus');
      check(await p.evaluate(()=>window.__errorProbe.get())===before,'complete S and RNG draw count unchanged');
      // UX-MOBILE-01 I-2: the recorder keeps a clicked step even when its action fails (QA-REPLAY replays the failure) and
      // writes each recorded step to the progress entry; the year-start save and all other storage stay unchanged.
      await p.evaluate(()=>window.__errorProbe.settle());
      {const now=splitProgress(await storage(p)),was=splitProgress(saved),steps=await p.evaluate(()=>window.__errorProbe.steps());
        check(now.kept===was.kept,'IndexedDB and browser storage unchanged apart from the progress entry');
        check(was.progress===null&&steps==='c0 c0'&&now.progress?.steps===steps,'progress entry holds the recorded steps: '+JSON.stringify([steps,now.progress?.steps]));}
      await context.close();
    }
    // An unhandled rejection; キャンセル opens nothing and gives focus back.
    {
      const {context,p}=await start(width,height);const before=await p.evaluate(()=>window.__errorProbe.get()),saved=await storage(p);
      // A real ResizeObserver loop notice (an error event without an error object) is not a fault: no prompt, and the
      // one prompt is still available for the rejection below.
      const loops=await p.evaluate(async()=>{let seen=0;const count=e=>{if(/^ResizeObserver loop/.test(e.message)&&e.error==null)seen++;};addEventListener('error',count);
        const box=document.createElement('div');box.style.width='10px';document.body.append(box);let n=0;const ro=new ResizeObserver(()=>{if(n++<3)box.style.width=(20+n*10)+'px';});ro.observe(box);
        for(let i=0;i<6;i++)await new Promise(r=>requestAnimationFrame(r));ro.disconnect();box.remove();removeEventListener('error',count);return seen;});
      await frames(p,4);await p.waitForTimeout(200);
      check(loops>0,'the page saw a ResizeObserver loop notice ('+loops+')');
      check(await p.locator('dialog[open]').count()===0,'a ResizeObserver loop notice opens no prompt');
      const opener=await p.evaluate(()=>{const b=document.querySelector('#act button');b.focus();return b.textContent;});
      await p.evaluate(()=>{Promise.reject(new TypeError('E2E_CAPTURE rejected'));});
      await p.locator('#confirmation-dialog[open]').waitFor();await p.locator('#confirmation-cancel').click();
      await p.waitForFunction(()=>!document.querySelector('dialog[open]'));await frames(p,4);await p.waitForTimeout(200);
      check(await p.locator('dialog[open]').count()===0,'キャンセル opens no report');
      check(await p.evaluate(()=>document.activeElement.textContent)===opener,'キャンセル returns focus to the focused control');
      await p.locator('#board-menu-toggle').click();await p.locator('#board-bug-report').click();await p.locator('#bug-report[open]').waitFor();
      check(await p.locator('#bug-report-description').inputValue()==='','a cancelled prompt leaves the report empty');
      await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('dialog[open]'));
      check(await p.evaluate(()=>window.__errorProbe.get())===before,'complete S and RNG draw count unchanged (cancel)');
      check(await storage(p)===saved,'IndexedDB and browser storage unchanged (cancel)');
      await context.close();
    }
  }
  check(reportPosts===0,'nothing sent: no report request reached the server');
  assert.deepEqual(errors,[],'no other page errors, console errors or failed requests');
  console.log(`PASS ${cases} error capture browser assertions (local browser, report endpoint stubbed)`);
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
