// UI-STAT-LAYOUT-01 batch 2 (plan tasks/STAT_LAYOUT_BATCH2_PLAN.md §7): the retirement screen's tables move to a read-only UI module,
// so endGame must leave complete S and every RNG value identical to the pre-change career-retirement.js.
// Fixtures reach the RNG sites: HOF ballot (P, retireScene), 第二の人生 (IF, S.age<25) and the fan board (both).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {harness} from './support/stage6-browser.mjs';
import {injectOverlayHook} from './support/overlay-hook.mjs';
import {totalColumns,intlColumns,yearlyColumns,formatStat} from '../docs/src/ui/stat-columns.js';
import {levelLabel} from '../docs/src/ui/career-record.js';

const baseline='1e7d62de8193e7996f0e97f12b762424d58fd278'; // dev before batch 2 (2.6.1)
const oldRetirement=execFileSync('git',['show',baseline+':docs/src/engine/career-retirement.js'],{encoding:'utf8'});

const blank=()=>({yr:0,G:0,PA:0,AB:0,H:0,HR:0,RBI:0,SB:0,BB:0,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,AS:0,DEF:0});
const stat=fields=>({...blank(),...fields});
// Season rows keep simulated rates; era 3.456 with ER rounded from it shows 3.46 stored vs 3.42 recomputed (plan E8).
const pitcherSeason=(IP,era,extra={})=>{const H=Math.round(IP*0.85),BB=Math.round(IP*0.25);return stat({G:28,IP,ER:Math.round(era*IP/9),era,H,BB,WHIP:+((H+BB)/IP).toFixed(2),W:12,L:7,SO:Math.round(IP*0.95),...extra});};
const hitterSeason=(AB,H,extra={})=>stat({G:120,PA:AB+50,AB,H,BB:45,HR:12,RBI:55,SB:8,avg:AB>0?H/AB:0,DEF:-2,...extra});
const fixtures={
 P:{age:38,year:2046,lv:'NPB1',intlCount:2,intlStat:{G:6,PA:0,AB:0,H:5,HR:0,RBI:0,IP:20.1,SO:25,ER:4,W:2,SV:1},
  log:[
   {y:2027,age:19,tm:'高校',line:'夏の地方大会：ベスト8'},
   {y:2040,age:32,tm:'東京',p:'先発',line:'12勝7敗',inj:false,st:pitcherSeason(100,3.456)},
   {y:2041,age:33,tm:'東京→大阪',p:'先発',line:'10勝8敗',inj:false,st:pitcherSeason(180.3333333,2.875,{SV:2,HLD:5})},
   {y:2042,age:34,tm:'大阪',p:'先発',line:'全休（故障）',inj:true,st:stat({})},
  ],
  stats:{NPB:stat({yr:17,G:560,IP:3750,W:263,L:142,SV:35,HLD:40,SO:3540,BB:810,H:3040,ER:1070,AS:10}),
   // League total with no level totals (old saves): shown as 「{league}通算」, not as a first-team row (plan E3).
   MLB:stat({yr:1,G:30,IP:60,W:3,L:4,SO:55,BB:20,H:58,ER:30})},
  // NPB1 career score 8035: HOF tier 0 but below first ballot (×1.12), so the ballot draws ri(2,6) and R().
  statsByLevel:{NPB1:stat({yr:16,G:540,IP:3700,W:260,L:140,SV:35,HLD:40,SO:3500,BB:800,H:3000,ER:1050,AS:10}),NPB2:stat({yr:1,G:20,IP:50,W:3,L:2,SO:40,BB:10,H:40,ER:20})}},
 IF:{age:23,year:2031,lv:'NPB2',intlCount:0,
  log:[
   {y:2026,age:18,tm:'高校',line:'春季大会：準優勝'},
   {y:2027,age:19,tm:'東京',p:'遊撃',line:'打率.250',inj:false,st:hitterSeason(400,100)},
   {y:2028,age:20,tm:'東京',p:'遊撃',line:'代打のみ',inj:false,st:hitterSeason(0,0,{G:5,PA:3,BB:3,HR:0,RBI:0,SB:0})},
   {y:2029,age:21,tm:'東京→3A',p:'二塁',line:'打率.200',inj:false,st:hitterSeason(250,50,{DEF:3})},
  ],
  stats:{NPB:stat({yr:3,G:245,PA:800,AB:650,H:150,HR:24,RBI:110,SB:16,BB:93,DEF:1}),MINOR:stat({yr:1,G:60,PA:220,AB:200,H:44,HR:4,RBI:20,SB:6,BB:18,DEF:-1})},
  statsByLevel:{NPB1:stat({yr:2,G:125,PA:453,AB:400,H:100,HR:12,RBI:55,SB:8,BB:48,DEF:-2}),NPB2:stat({yr:1,G:120,PA:347,AB:250,H:50,HR:12,RBI:55,SB:8,BB:45,DEF:3}),A3:stat({yr:1,G:60,PA:220,AB:200,H:44,HR:4,RBI:20,SB:6,BB:18,DEF:-1})}},
};

const hook=`window.__statLayoutRetire={
 load:input=>{
  actClear();S={rngState:0};seedInit(SEED);S=newState('引退成績検証',input.pos);
  Object.assign(S,{stage:'PRO',lv:input.lv,age:input.age,year:input.year,log:input.log,stats:input.stats,statsByLevel:input.statsByLevel,intlCount:input.intlCount});
  if(input.intlStat)S.intlStat=input.intlStat;
  board(2);
 },
 get:()=>{const {state,rng}=window.__stage6.get();return {state,rng};},
 retire:()=>endGame('引退成績の表示確認'),
 image:async()=>{
  const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText,drawn=[];
  proto.fillText=function(t,...args){drawn.push(String(t));return fill.call(this,t,...args);};
  const out=document.createElement('div');document.body.append(out);
  try{await shareImage([],out);return {drawn,src:out.querySelector('img')?.src||null};}finally{proto.fillText=fill;out.remove();}
 },
};`;

const routes=(old)=>async page=>{
 await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 if(old)await page.route('**/src/engine/career-retirement.js',r=>r.fulfill({body:oldRetirement,contentType:'text/javascript'}));
 await page.route('**/src/engine/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:injectOverlayHook(await response.text(),hook)});});
};

async function run(h,width,pos,old){
 const p=await h.page(width,pos,'stat-layout-retire-'+pos,{beforeLoad:routes(old)});
 try{
  await p.evaluate(input=>window.__statLayoutRetire.load(input),{pos,...fixtures[pos]});
  const loaded=await p.evaluate(()=>window.__statLayoutRetire.get());
  await p.evaluate(()=>window.__statLayoutRetire.retire());
  const retired=await p.evaluate(()=>window.__statLayoutRetire.get());
  // Card titles without the UI-LAYOUT-COMBO-01 batch 2 ★ tag of gold headings (note-layout-e2e covers the tag).
  const cards=await p.locator('#log .card h4').evaluateAll(hs=>hs.map(h=>{const c=h.cloneNode(true);c.querySelector(':scope>.event-important')?.remove();return c.textContent;}));
  const view=old?null:await p.evaluate(()=>{const card=title=>[...document.querySelectorAll('#log .card')].find(c=>c.querySelector(':scope>h4')?.textContent===title);
   const totalsCard=card('通算成績'),yearly=card('キャリア年表（プロ成績）')?.querySelector('[data-retire-yearly]');
   const tables=[...totalsCard.querySelectorAll('table.ui-retire-totals')].map(t=>({league:t.closest('.career-table-scroll').previousElementSibling?.textContent,
     head:[...t.rows[0].cells].map(c=>c.textContent),rows:[...t.rows].slice(1).map(r=>[...r.cells].map(c=>c.textContent)),
     // Every number stays on one line (decision 8): one client rect per cell text.
     wrapped:[...t.querySelectorAll('td')].filter(td=>{const range=document.createRange();range.selectNodeContents(td);return range.getClientRects().length>1;}).length}));
   const intl=totalsCard.querySelector('table.st');
   return {tables,intl:intl&&[...intl.rows].map(r=>[...r.cells].map(c=>c.textContent)),layout:yearly?.dataset.yearlyLayout,
     seasons:yearly?(yearly.dataset.yearlyLayout==='table'?yearly.querySelectorAll('tbody>tr').length:yearly.querySelectorAll('.ui-yearly-card').length):0,
     injured:yearly?[...yearly.querySelectorAll('tbody>tr,.ui-yearly-card')].map(n=>n.classList.contains('ui-yearly-injured')):[],
     injuredColor:(()=>{const n=yearly?.querySelector('.ui-yearly-injured');return n?getComputedStyle(n).color+'|'+getComputedStyle(n).fontWeight:null;})(),
     bad:getComputedStyle(document.documentElement).getPropertyValue('--bad').trim()};});
  const image=old?null:await p.evaluate(()=>window.__statLayoutRetire.image());
  if(image?.src&&width===1280)await writeFile(`${h.output}/share-${pos}.png`,Buffer.from(image.src.split(',')[1],'base64'));
  const afterImage=old?null:await p.evaluate(()=>window.__statLayoutRetire.get());
  if(view)for(const [title,tag] of [['通算成績','totals'],['キャリア年表（プロ成績）','yearly']])
   await p.locator('#log .card').filter({has:p.locator(':scope>h4',{hasText:title})}).last().screenshot({path:`${h.output}/retire-${pos}-${width}-${tag}.png`});
  return {loaded,retired,cards,view,image,afterImage};
 }finally{await p.close();}
}

const h=await harness('stat-layout-retirement');
try{
 for(const pos of ['P','IF'])for(const width of [390,1280])await h.test(pos+'-'+width,{pos,width,baseline},async()=>{
  const now=await run(h,width,pos,false),before=await run(h,width,pos,true);
  assert.deepEqual(now.loaded,before.loaded,'identical complete S/every RNG value before retirement');
  const draws=now.retired.rng.length-now.loaded.rng.length;
  // Reach: each RNG site this fixture targets must actually run, or the comparison proves nothing for it.
  assert.ok(draws>0,'endGame draws RNG');
  if(pos==='P'){assert.ok(now.retired.state.hofInfo?.length>0,'P fixture reaches the HOF ballot');assert.ok(now.retired.state.hofInfo[0].yr>1,'P ballot is not first-ballot, so ri(2,6) runs');assert.ok(now.cards.includes('殿堂入り投票'));}
  else assert.ok(now.cards.includes('第二の人生'),'IF fixture reaches 第二の人生 (S.age<25)');
  assert.ok(now.cards.includes('キャリア年表（プロ成績）')&&now.cards.includes('通算成績'));
  assert.deepEqual(now.retired,before.retired,'endGame leaves complete S and every RNG value equal to the pre-change module');
  // Batch 2 tables (plan E1-E6/E8), from the retired state.
  const S=now.retired.state,isP=pos==='P',cols=totalColumns(isP),v=now.view;
  const expected=Object.entries({MLB:['MLB'],NPB:['NPB1','NPB2','NPB_DEV'],MINOR:['A3','A2','A1','R']}).filter(([b])=>S.stats[b]).map(([b,levels])=>{
   const played=levels.filter(lv=>S.statsByLevel[lv]?.yr>0);
   return played.length?played.map(lv=>[levelLabel(lv),...cols.map(c=>formatStat(c.key,S.statsByLevel[lv]))]):[[null,...cols.map(c=>formatStat(c.key,S.stats[b]))]];});
  assert.equal(v.tables.length,expected.length,'one totals table per league');
  v.tables.forEach((t,i)=>{assert.deepEqual(t.head,['',...cols.map(c=>c.label)]);
   const want=expected[i].map(r=>r[0]===null?[t.league.split(' · ')[0]+'通算',...r.slice(1)]:r);assert.deepEqual(t.rows,want,'level rows / league fallback row');
   assert.equal(t.wrapped,0,`${width}px: no number splits across lines`);});
  if(isP)assert.ok(v.tables.some(t=>t.rows.some(r=>r[0].endsWith('通算'))),'old-save league fallback row is shown');
  else assert.ok(cols.some(c=>c.key==='AB')&&cols.some(c=>c.key==='BB'),'hitter totals include 打数/四球');
  if(S.intlCount>0)assert.deepEqual(v.intl,[intlColumns(isP).map(c=>c.label),intlColumns(isP).map(c=>formatStat(c.key,S.intlStat))]);
  assert.equal(v.layout,width>=1100?'table':'cards','chronology layout follows the width');
  assert.equal(v.seasons,S.log.filter(r=>r.st).length,'one chronology row/card per professional season');
  // Share image (E7): same column names and values as the web tables; generating it leaves S/RNG unchanged.
  assert.ok(now.image.src?.startsWith('data:image/png'),'share PNG generated');
  assert.deepEqual(now.afterImage,now.retired,'share image leaves complete S and every RNG value unchanged');
  const drawn=new Set(now.image.drawn);
  for(const t of v.tables)for(const r of t.rows)if(t.league.split(' · ')[0]!=='マイナー／二軍')for(const text of r)assert.ok(drawn.has(text),'share totals draw '+text);
  for(const c of [...cols,...yearlyColumns(isP)])assert.ok(drawn.has(c.label),'share draws column '+c.label);
  if(S.intlCount>0)for(const c of intlColumns(isP))assert.ok(drawn.has(c.label)&&drawn.has(formatStat(c.key,S.intlStat)),'share intl '+c.label);
  // User decision (b): injured seasons keep the red bold row of the former chronology.
  assert.deepEqual(v.injured,S.log.filter(r=>r.st).map(r=>!!r.inj),'injured rows marked');
  if(v.injured.includes(true))assert.match(v.injuredColor,/\|700$/,'injured row is bold');
 });
}finally{const result=await h.finish();if(result.fail||result.errors.length)process.exitCode=1;}
