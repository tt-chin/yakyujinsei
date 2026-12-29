// UX-MOBILE-01 I-1 batch 1: <meta name="theme-color"> follows the display theme.
// Game page: initial load, every theme switch through the real preference inputs, reload from storage.
// Guide page: stored theme on load. Expected colours come from themes.css via the Node resolver; rpg paints the game page
// (not the guide, which does not load theme-rpg.css) in its night colour, and theme-color must equal that background.
// No project dependency: pass --playwright=<installed package directory> when needed.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
import {PREFERENCES_STORAGE_KEY} from '../docs/src/ui/preferences.js';
import {themeColors} from './support/theme-colors.mjs';

const arg=n=>process.argv.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const root=fileURLToPath(new URL('../',import.meta.url));
const pw=createRequire(import.meta.url)(arg('playwright')||'playwright');
const colors=themeColors(await readFile(path.join(root,'docs/styles/themes.css'),'utf8'));
const expected=Object.fromEntries(THEME_IDS.map(theme=>[theme,colors.hex(theme,'--bg')]));
const game={...expected,rpg:'#232847'};
for(const set of [expected,game])assert.equal(new Set(Object.values(set)).size,THEME_IDS.length,'every theme has its own colour, so a stale colour cannot pass');

const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';if(rel.split('/').includes('..'))throw Error('path');
  const body=await readFile(path.join(root,'docs',rel));
  res.setHeader('Content-Type',types[path.extname(rel)]||'application/octet-stream');res.end(body);
}catch(e){res.statusCode=404;res.end(String(e));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}/`;

let browser,checks=0;const errors=[];
const meta=p=>p.evaluate(()=>[...document.querySelectorAll('meta[name="theme-color"]')].map(m=>m.content));
const css=hex=>`rgb(${[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')})`;
const ground=p=>p.evaluate(()=>getComputedStyle(document.querySelector('#app')||document.body).backgroundColor);
const store=(p,theme)=>p.evaluate(([key,theme])=>localStorage.setItem(key,JSON.stringify({schemaVersion:1,theme,fontSize:'medium',density:'standard'})),[PREFERENCES_STORAGE_KEY,theme]);
const ready=async p=>{await p.waitForSelector('#btn-start:enabled');await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
try{
  browser=await pw.chromium.launch({channel:arg('browser')||'chrome',headless:true});
  for(const [label,options] of [['desktop',{viewport:{width:1280,height:800}}],['mobile',{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}]]){
    const context=await browser.newContext(options),page=await context.newPage();
    page.on('pageerror',e=>errors.push(`${label} pageerror: ${e.message}`));
    // guide.html has no icon link, so the browser's own /favicon.ico probe 404s (existing, outside this test).
    page.on('console',m=>{if(m.type()==='error'&&m.location().url!==base+'favicon.ico')errors.push(`${label} console: ${m.text()} @ ${m.location().url}`);});
    page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(`${label} ${r.status()} ${r.url()}`);});

    await page.goto(base,{waitUntil:'domcontentloaded'});await ready(page);
    assert.deepEqual(await meta(page),[game.standard],label+': default theme on first load');checks++;

    // Switch through every theme with the real preference inputs, ending on a non-default one.
    for(const theme of [...THEME_IDS.slice(1),'standard',THEME_IDS.at(-1)]){
      await page.evaluate(theme=>{const input=document.querySelector(`#display-preferences input[name="theme"][value="${theme}"]`);input.checked=true;input.dispatchEvent(new Event('change',{bubbles:true}));},theme);
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme,label+': theme applied');
      assert.deepEqual(await meta(page),[game[theme]],`${label}: theme-color after switching to ${theme}`);checks++;
      if(theme==='rpg'){assert.equal(await ground(page),css(game.rpg),label+': rpg theme-color equals the page background');checks++;}
    }

    // Reload: the stored theme drives the colour before any interaction.
    await page.reload({waitUntil:'domcontentloaded'});await ready(page);
    assert.deepEqual(await meta(page),[game[THEME_IDS.at(-1)]],label+': stored theme after reload');checks++;

    // Guide page reads the same stored preference.
    for(const theme of THEME_IDS){
      await store(page,theme);
      await page.goto(base+'guide.html',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
      assert.deepEqual(await meta(page),[expected[theme]],`${label}: guide theme-color for ${theme}`);checks++;
      assert.equal(await ground(page),css(expected[theme]),`${label}: guide theme-color equals the page background for ${theme}`);checks++;
    }
    await context.close();
  }
  assert.deepEqual(errors,[],'no page errors, console errors or failed local requests');
  console.log(`theme-color-e2e: ${checks} checks PASS (desktop/mobile x ${THEME_IDS.length} themes: load, switch, reload, guide)`);
}finally{await browser?.close();server.close();}
