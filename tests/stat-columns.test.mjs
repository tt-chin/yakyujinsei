import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ESTIMATE_NOTE,yearlyColumns,summaryColumns,keyColumns,totalColumns,intlColumns,formatStat} from '../docs/src/ui/stat-columns.js';
import {fmtIP,slgOf} from '../docs/src/ui/stat-format.js';
import {CareerPresenter} from '../docs/src/ui/career-presenter.js';

// UI-STAT-LAYOUT-01 batch 1: shared column table (proposal §4, plan D1/D6/D7/D8) and read-only formatting.
let pass=0;const test=(id,fn)=>{fn();pass++;console.log('PASS '+id);};
const shape=cols=>cols.map(c=>[c.key,c.label,c.rate]);

test('yearly columns: counts first, rates after, exact labels',()=>{
  assert.deepEqual(shape(yearlyColumns(false)),[['G','試合',false],['PA','打席',false],['AB','打数',false],['H','安打',false],['HR','本塁打',false],['RBI','打点',false],['SB','盗塁',false],['BB','四球',false],
    ['avg','打率',true],['obp','出塁率',true],['slg','長打率',true],['ops','OPS',true],['DEF','守備貢献（推定）',false]]);
  assert.deepEqual(shape(yearlyColumns(true)),[['G','登板',false],['W','勝利',false],['L','敗戦',false],['SV','セーブ',false],['HLD','ホールド',false],['IP','投球回',false],['SO','奪三振',false],['BB','与四球',false],
    ['era','防御率',true],['whip','WHIP',true]]);
});
test('summary columns (D1) and C2 key columns (D6)',()=>{
  assert.deepEqual(shape(summaryColumns(false)),[['AB','打数',false],['avg','打率',true],['HR','本塁打',false],['RBI','打点',false],['SB','盗塁',false],['ops','OPS',true]]);
  assert.deepEqual(shape(summaryColumns(true)),[['G','登板',false],['WL','勝敗',false],['era','防御率',true],['IP','投球回',false],['SO','奪三振',false],['whip','WHIP',true]]);
  assert.deepEqual(shape(keyColumns(false)),[['avg','打率',true],['HR','本塁打',false],['RBI','打点',false]]);
  assert.deepEqual(shape(keyColumns(true)),[['era','防御率',true],['WL','勝敗',false],['SO','奪三振',false]]);
  assert.equal(ESTIMATE_NOTE,'長打率・OPSは二塁打・三塁打を記録しないための推定値');
});
test('column tables are frozen and shared',()=>{
  for(const fn of [yearlyColumns,summaryColumns,keyColumns,totalColumns,intlColumns])for(const p of [true,false]){
    const cols=fn(p);assert.ok(Object.isFrozen(cols));assert.ok(cols.every(Object.isFrozen));assert.equal(fn(p),cols);
  }
});

const hitterSeason=Object.freeze({G:130,PA:520,AB:470,H:134,HR:18,RBI:70,SB:12,BB:50,W:0,L:0,SV:0,IP:0,SO:0,ER:0,avg:134/470,era:0,DEF:-3});
const pitcherSeason=Object.freeze({G:25,PA:0,AB:0,H:150,HR:0,RBI:0,SB:0,BB:45,W:11,L:7,SV:0,IP:160.7,SO:140,ER:60,avg:0,era:3.41,WHIP:1.25});
// statsByLevel totals (season-stats.js blankStat + addStatTotal): no avg/era/WHIP keys.
const pitcherTotal=Object.freeze({yr:2,G:50,PA:0,AB:0,H:300,HR:0,RBI:0,SB:0,BB:90,W:20,L:15,SV:0,HLD:0,IP:321.3,SO:280,ER:130,AS:0,DEF:0});
const hitterTotal=Object.freeze({yr:2,G:260,PA:1040,AB:940,H:260,HR:30,RBI:140,SB:20,BB:100,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,AS:0,DEF:5});

test('rates match the current season statLine display',()=>{
  const presenter=state=>new CareerPresenter({getState:()=>state,labels:{ABL:{},POS_AB:{},POSN:{},DPN:{}},TEAM_COLOR:{},fmtMoney:x=>x,fmtIP,displayTrait:k=>k,teamNick:t=>t,roleN:()=>'',playerType:()=>'',ovr:()=>0});
  const hit=presenter({pos:'1B'}).statLine(hitterSeason);
  assert.ok(hit.includes(`打率 ${formatStat('avg',hitterSeason)}｜出塁率 ${formatStat('obp',hitterSeason)}｜長打率 ${formatStat('slg',hitterSeason)}｜OPS ${formatStat('ops',hitterSeason)}`),hit);
  assert.ok(hit.includes(`本塁打 18｜打点 70｜四球 50｜盗塁 12｜守備 ${formatStat('DEF',hitterSeason)}`),hit);
  const pit=presenter({pos:'P',role:'SP'}).statLine(pitcherSeason);
  assert.ok(pit.includes(`投球回 ${formatStat('IP',pitcherSeason)}｜${formatStat('WL',pitcherSeason)}｜奪三振 140｜四球 45｜ERA ${formatStat('era',pitcherSeason)}｜WHIP ${formatStat('whip',pitcherSeason)}`),pit);
});
test('season rows keep the stored rate; totals compute from counts',()=>{
  assert.equal(formatStat('era',pitcherSeason),'3.41');           // ER*9/IP would be 3.36
  assert.equal(formatStat('whip',pitcherSeason),'1.25');          // (H+BB)/IP would be 1.21
  assert.equal(formatStat('era',pitcherTotal),(130*9/321.3).toFixed(2));
  assert.equal(formatStat('whip',pitcherTotal),(390/321.3).toFixed(2));
  assert.equal(formatStat('avg',{...hitterSeason,avg:.3}),'.300');
  assert.equal(formatStat('avg',hitterTotal),'.277');
  assert.equal(formatStat('obp',hitterTotal),'.346');
  assert.equal(formatStat('slg',hitterTotal),slgOf(hitterTotal).toFixed(3).replace(/^0/,''));
  assert.equal(formatStat('ops',hitterTotal),((360/1040)+slgOf(hitterTotal)).toFixed(3).replace(/^0/,''));
});
test('zero denominators show — (D8)',()=>{
  const empty={G:0,PA:0,AB:0,H:0,HR:0,RBI:0,SB:0,BB:0,W:0,L:0,SV:0,IP:0,SO:0,ER:0,avg:0,era:0,WHIP:0,DEF:0};
  for(const key of ['avg','obp','slg','ops','era','whip'])assert.equal(formatStat(key,empty),'—',key);
  assert.equal(formatStat('obp',{PA:3,AB:0,H:0,BB:3}),'1.000');
  assert.equal(formatStat('avg',{PA:3,AB:0,H:0,BB:3}),'—');
  assert.equal(formatStat('ops',{AB:3,PA:0,H:1,HR:0,BB:0}),'.333');   // PA=0 contributes no OBP instead of dividing by zero
  assert.equal(formatStat('slg',{AB:3,PA:3,H:1,BB:0}),'—');           // slgOf yields NaN without HR: never print 'NaN'
  assert.equal(formatStat('ops',{AB:3,PA:3,H:1,BB:0}),'—');
});
test('counts, W-L, innings and DEF sign',()=>{
  assert.equal(formatStat('WL',pitcherSeason),'11勝7敗');
  assert.equal(formatStat('WL',{}),'0勝0敗');
  assert.equal(formatStat('HLD',pitcherSeason),'0');               // starters' season rows have no HLD key
  assert.equal(formatStat('SO',pitcherSeason),'140');
  assert.equal(formatStat('IP',{IP:6.7}),'6.2');
  assert.equal(formatStat('IP',{}),'0.0');
  assert.equal(formatStat('DEF',{DEF:4}),'+4');
  assert.equal(formatStat('DEF',{DEF:-3}),'-3');
  assert.equal(formatStat('DEF',{DEF:0}),'0');
  assert.equal(formatStat('DEF',{}),'0');
});
test('every listed column formats; unknown keys throw',()=>{
  for(const fn of [yearlyColumns,summaryColumns,keyColumns])for(const p of [true,false])for(const {key} of fn(p)){
    assert.equal(typeof formatStat(key,p?pitcherTotal:hitterTotal),'string',key);
  }
  assert.throws(()=>formatStat('XYZ',hitterTotal),/unknown stat column: XYZ/);
});
test('read-only module: no DOM, state or RNG access',()=>{
  const src=fs.readFileSync(new URL('../docs/src/ui/stat-columns.js',import.meta.url),'utf8').replace(/^\s*\/\/.*$/gm,'');
  assert.deepEqual([...src.matchAll(/^import .* from '(.+)';$/gm)].map(m=>m[1]),['./stat-format.js']);
  assert.doesNotMatch(src,/document|window|getState|\bS\.|\bR\(|Math\.random/);
});
// Batch 2 (plan E4/E6/E8): level totals and international totals for the retirement screen and share image.
test('total columns: 年数 then the yearly columns (hitters keep 打数/四球)',()=>{
  for(const p of [true,false])assert.deepEqual(shape(totalColumns(p)),[['yr','年数',false],...shape(yearlyColumns(p))]);
  assert.ok(shape(totalColumns(false)).some(([k,l])=>k==='AB'&&l==='打数')&&shape(totalColumns(false)).some(([k,l])=>k==='BB'&&l==='四球'));
  assert.equal(formatStat('yr',{yr:12}),'12');assert.equal(formatStat('yr',{}),'0');
});
test('international columns: existing fields only, rates last, no WHIP/OBP (S.intlStat has no BB)',()=>{
  assert.deepEqual(shape(intlColumns(false)),[['G','出場',false],['PA','打席',false],['H','安打',false],['HR','本塁打',false],['RBI','打点',false],['avg','打率',true]]);
  assert.deepEqual(shape(intlColumns(true)),[['G','出場',false],['IP','投球回',false],['W','勝利',false],['SV','セーブ',false],['SO','奪三振',false],['era','防御率',true]]);
  const intl={G:6,PA:20,AB:18,H:5,HR:1,RBI:3,IP:20.1,SO:25,ER:4,W:2,SV:1};
  assert.deepEqual(intlColumns(false).map(c=>formatStat(c.key,intl)),['6','20','5','1','3',(5/18).toFixed(3).replace(/^0/,'')]);
  assert.deepEqual(intlColumns(true).map(c=>formatStat(c.key,intl)),['6',fmtIP(20.1),'2','1','25',(4*9/20.1).toFixed(2)]);
});
console.log(`stat-columns: ${pass} PASS`);
