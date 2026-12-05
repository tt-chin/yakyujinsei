import assert from 'node:assert/strict';
import {harness} from './support/stage6-browser.mjs';
import {injectOverlayHook} from './support/overlay-hook.mjs';
import {formatAmateurResultLine} from '../docs/src/ui/amateur-result-format.js';
import {execFileSync} from 'node:child_process';
const baseline='8b36fd535ff91f0d15f635310c7df4a77aee89d6';
const oldRetirement=execFileSync('git',['show',baseline+':docs/src/engine/career-retirement.js'],{encoding:'utf8'});

const raw=[
 '夏の地方大会：ベスト8（能力点+5）、秋季地区大会：ベスト4（能力点+6）',
 '春季大会：準優勝(能力点なし)（再試合）、秋季大会：優勝(能力点+12)',
];
const hook=`window.__amateurReview={
 load:async input=>{
  actClear();S={rngState:0};seedInit(SEED);S=newState('回顧検証',input.pos);S.pool=17;
  const st={G:20,IP:30,W:0,L:2,SO:15,BB:4,SV:0,HLD:0,H:2,PA:30,AB:20,HR:0,RBI:1,SB:0,ER:10,era:3,WHIP:1.2,avg:.1,DEF:0};
  S.log=[{y:2024,age:14,tm:'高校',line:input.raw[0]},{y:2025,age:15,tm:'高校',line:input.raw[1]},{y:2026,age:16,tm:'球団',line:'プロ成績（能力点+99）',st}];
  const {createSaveEnvelope}=await import('./browser-save-codec.js');
  const {hydrateSavedState}=await import('./browser-save-runtime.js');
  const envelope=createSaveEnvelope(S,{careerId:'legacy-amateur',revision:0,checkpointReady:true});
  envelope.gameVersion='2.3.3';envelope.state.version='2.3.3';envelope.state.birthHighSchool.createdVersion='2.3.3';
  const saved=JSON.stringify(envelope);
  S=hydrateSavedState(JSON.parse(saved),{DATA,teamRec,teamDisplay,traitPresentation});
  if(JSON.stringify(envelope)!==saved)throw Error('LEGACY_ENVELOPE_MUTATED');
  board(2);card('info','国内大会',input.raw.join('<br>'));
 },
 get:()=>({state:JSON.parse(JSON.stringify(S)),rng:window.__stage6.get().rng}),
 retire:()=>endGame('回顧の表示確認'),
 refresh:()=>gameView.careerReview.render(true),
 image:async()=>{
  const proto=CanvasRenderingContext2D.prototype,measure=proto.measureText,fill=proto.fillText,measured=[],drawn=[];
  proto.measureText=function(t){measured.push(String(t));return measure.call(this,t);};
  proto.fillText=function(t,...args){drawn.push(String(t));return fill.call(this,t,...args);};
  const out=document.createElement('div');document.body.append(out);
  try{await shareImage([],out);return {measured,drawn,png:!!out.querySelector('img')?.src};}
  finally{proto.measureText=measure;proto.fillText=fill;out.remove();}
 }
};`;
const h=await harness('amateur-result-review');
try{
 for(const pos of ['P','IF'])for(const width of [390,1280])await h.test(pos+'-'+width,{pos,width},async()=>{
  const p=await h.page(width,pos,'amateur-review-'+pos,{beforeLoad:async page=>{
   await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
   await page.route('**/src/engine/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:injectOverlayHook(await response.text(),hook)});});
  }});
  try{
   await p.evaluate(input=>window.__amateurReview.load(input),{pos,raw});
   const get=()=>p.evaluate(()=>window.__amateurReview.get()),loaded=await get(),clean=raw.map(formatAmateurResultLine);
   assert.deepEqual(loaded.state.log.slice(0,2).map(x=>x.line),raw,'old save retains its original point annotations');
   await p.locator('[data-main-view="career"]').click();await p.locator('[data-career-tab="yearly"]').click();
   const yearly=await p.locator('#career-content').textContent();for(const line of clean)assert.ok(yearly.includes(line));assert.ok(!yearly.includes('プロ成績（能力点+99）'),'professional season is not shown as its line');
   // UI-STAT-LAYOUT-01 (2.5.0, plan D8): the professional season (st with G>0) shows its stat cells, table at 1280 and card key value at 390.
   const key=pos==='P'?'era':'avg',shown=await p.locator('#career-content').evaluate((root,key)=>[...root.querySelectorAll(`td[data-stat="${key}"],.ui-yearly-key[data-stat="${key}"] .ui-yearly-key-value`)].map(n=>n.textContent),key);
   assert.deepEqual(shown,[pos==='P'?'3.00':'.100'],'professional season shows its stored rate');
   assert.deepEqual(await get(),loaded,'yearly projection leaves complete S/RNG unchanged');
   await p.locator('[data-main-view="home"]').click();await p.evaluate(()=>window.__amateurReview.retire());
   const retired=await get();assert.deepEqual(retired.state.log,loaded.state.log);assert.equal(retired.state.pool,loaded.state.pool);
   const cells=await p.locator('#log .ama-line').allTextContents();assert.deepEqual(cells,clean,'retirement amateur table has every annotation removed');
   const moments=await p.locator('[data-career-review="retirement"] ol').textContent();assert.ok(moments.includes(clean[0]));assert.ok(!moments.includes('能力点'));
   const live=p.locator('#log .card').filter({has:p.locator('h4',{hasText:'国内大会'})});const liveText=await live.textContent();for(const original of raw)assert.ok(liveText.includes(original),'live tournament result still includes its point annotations');
   const image=await p.evaluate(()=>window.__amateurReview.image());assert.ok(image.png);
   for(const line of clean){assert.ok(image.measured.includes(line),'formatted before first width measurement');assert.ok(image.drawn.includes(line),'formatted complete line fits and is drawn');}
   assert.ok(!image.measured.some(t=>t.includes('能力点')),'unformatted annotations never reach canvas measurement/cropping');
   assert.deepEqual(await get(),retired,'PNG generation preserves complete state and every RNG draw');
   await p.evaluate(()=>window.__amateurReview.refresh());assert.deepEqual(await get(),retired,'review redraw preserves S/RNG');
   const old=await h.page(width,pos,'amateur-review-'+pos,{beforeLoad:async page=>{
    await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
    await page.route('**/src/engine/career-retirement.js',r=>r.fulfill({body:oldRetirement,contentType:'text/javascript'}));
    await page.route('**/src/engine/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:injectOverlayHook(await response.text(),hook)});});
   }});
   try{
    await old.evaluate(input=>window.__amateurReview.load(input),{pos,raw});
    assert.deepEqual(await old.evaluate(()=>window.__amateurReview.get()),loaded,'identical complete state/every RNG value before retirement');
    await old.evaluate(()=>window.__amateurReview.retire());
    assert.deepEqual(await old.evaluate(()=>window.__amateurReview.get()),retired,'native retirement state/every RNG value equals frozen pre-change retirement module');
   }finally{await old.close();}
  }finally{await p.close();}
 });
}finally{const result=await h.finish();if(result.fail||result.errors.length)process.exitCode=1;}
