// META-DAILY-01: 「今日のシード」 fills the seed field with the Japan date; starting with it equals typing the same seed.
// Local browser only, fixed clock.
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
const hook=`\nwindow.__dailyProbe={get:()=>JSON.stringify({state:S,calls:window.__rngCalls||0}),settle:()=>browserSave?.settled()};`;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://local');
    if(url.pathname==='/api/bug-reports/config'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({challenge:'e2e'}));}
    if(url.pathname==='/favicon.ico'){res.statusCode=204;return res.end();}
    const file=path.resolve(root,'.'+url.pathname+(url.pathname==='/'?'index.html':''));if(!file.startsWith(root+path.sep))throw Error('path');
    let body=await readFile(file);
    if(url.pathname==='/src/engine/game.js')body=instrumentRng(body.toString())+hook;
    res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':file.endsWith('.webmanifest')?'application/manifest+json':'text/html; charset=utf-8');res.end(body);
  }catch(error){res.statusCode=404;res.end(String(error));}
});
const storage=p=>p.evaluate(async()=>{
  const values=[];for(const {name}of await indexedDB.databases()){
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    for(const store of db.objectStoreNames){const rows=await new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});values.push([name,store,rows]);}db.close();
  }return JSON.stringify([values,{...localStorage},{...sessionStorage}]);
});
let browser,cases=0;const errors=[];
const check=(ok,message)=>{assert.ok(ok,message);cases++;};
// 23:59:30 on 12/13 in Japan, then 00:00:01 on 12/14.
const BEFORE_MIDNIGHT=new Date('2026-12-13T14:59:30Z'),AFTER_MIDNIGHT=new Date('2026-12-13T15:00:01Z');

async function open(width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<900});
  await context.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({contentType:'text/css',body:''}));
  const p=await context.newPage();await p.clock.setFixedTime(BEFORE_MIDNIGHT);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await p.goto(base+'/');await p.waitForFunction(()=>!document.querySelector('#btn-start').disabled&&window.__dailyProbe);
  await p.locator('#seg-pos [data-v="IF"]').click();await p.locator('#in-name').fill('山田太郎');
  await p.locator('#home-settings summary').click();
  return {context,p};
}
const startCareer=async p=>{
  await p.locator('#btn-start').click();
  await p.waitForFunction(()=>document.querySelector('#act button'));await p.evaluate(()=>window.__dailyProbe.settle());
  return JSON.parse(await p.evaluate(()=>window.__dailyProbe.get()));
};
const comparable=({state,calls})=>JSON.stringify({state,calls});

await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
try{
  browser=await chromium.launch({channel:arg('browser')||'chrome',headless:true});
  for(const [width,height]of [[1280,900],[390,844]]){
    console.log('Checking daily seed '+width+'x'+height);
    let daily;
    {
      const {context,p}=await open(width,height);
      const link=p.locator('#seed-daily');
      check(await link.textContent()==='今日のシード（12/13）','entry shows the Japan date');
      const box=await link.boundingBox();check(box&&box.height>=44,'entry is at least 44px tall at '+width);
      check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width);
      check(await p.evaluate(()=>getComputedStyle(document.getElementById('seed-daily')).color===getComputedStyle(document.getElementById('seed-re')).color),'entry styled like 新しいシード');
      const typed=await p.locator('#seed-show').inputValue(),url=p.url(),calls=await p.evaluate(()=>window.__rngCalls||0),saved=await storage(p);
      check(typed.length>0&&!typed.startsWith('daily-'),'default seed stays random');
      await link.click();
      check(await p.locator('#seed-show').inputValue()==='daily-2026-12-13','pressing fills today\'s seed');
      check(await p.evaluate(()=>{const i=document.getElementById('seed-show');return i.scrollWidth<=i.clientWidth;}),'the whole daily seed is visible in the field at '+width);
      check(await p.evaluate(()=>{const range=document.createRange();range.selectNodeContents(document.querySelector('.seed-daily-group').firstChild);const dot=range.getBoundingClientRect(),link=document.getElementById('seed-daily').getBoundingClientRect(),mid=(dot.top+dot.bottom)/2;return dot.width>0&&mid>link.top&&mid<link.bottom;}),'the separator stays on the entry\'s line at '+width);
      check(p.url()===url,'no navigation or URL change');
      check(await p.evaluate(()=>window.__rngCalls||0)===calls,'pressing draws nothing');
      check(await storage(p)===saved,'pressing writes no storage');
      await p.clock.setFixedTime(AFTER_MIDNIGHT);await link.click();
      check(await p.locator('#seed-show').inputValue()==='daily-2026-12-14','the date is taken when pressed (after midnight)');
      check(await link.textContent()==='今日のシード（12/14）','label follows the pressed date');
      daily=await startCareer(p);
      check(daily.state.seed==='daily-2026-12-14','career starts with the daily seed');
      check(new URL(p.url()).searchParams.get('seed')==='daily-2026-12-14'&&new URL(p.url()).search==='?seed=daily-2026-12-14','share URL is seed-only');
      await context.close();
    }
    // Typing the same seed gives the same career: state, RNG state and draw count.
    {
      const {context,p}=await open(width,height);await p.clock.setFixedTime(AFTER_MIDNIGHT);
      await p.locator('#seed-show').fill('daily-2026-12-14');
      const typed=await startCareer(p);
      check(comparable(typed)===comparable(daily),'same S, rngState and draw count as typing the seed');
      check(typed.calls>0,'the comparison covers RNG draws ('+typed.calls+')');
      await context.close();
    }
  }
  assert.deepEqual(errors,[],'no page errors, console errors or failed requests');
  console.log(`PASS ${cases} daily seed browser assertions (local browser, fixed clock)`);
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
