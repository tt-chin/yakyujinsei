import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CareerPresenter} from '../docs/src/ui/career-presenter.js';
import {yearlyColumns,keyColumns,formatStat} from '../docs/src/ui/stat-columns.js';
import {fmtIP} from '../docs/src/ui/stat-format.js';

// UI-STAT-LAYOUT-01 年度別: CareerPresenter.career() yearly stats model (plan D5/D6/D8). The DOM view is covered by E2E.
let pass=0;const test=(id,fn)=>{fn();pass++;console.log('PASS '+id);};
const presenterFor=state=>new CareerPresenter({getState:()=>state,labels:{ABL:{},POS_AB:{P:[],IF:[]},POSN:{},DPN:{}},TEAM_COLOR:{},fmtMoney:x=>'¥'+x,fmtIP,displayTrait:k=>k,teamNick:t=>t,roleN:()=>'',playerType:()=>'',ovr:()=>0,tjCap:()=>50});
const cellsOf=(cols,st)=>cols.map(({key,label})=>({key,label,value:formatStat(key,st)}));

const pSeason=(over={})=>({G:50,PA:0,AB:0,H:60,HR:0,RBI:0,SB:0,BB:20,W:4,L:3,SV:20,HLD:5,IP:55.3,SO:60,ER:18,avg:0,era:2.95,WHIP:1.44,...over});
const zero={G:0,PA:0,AB:0,H:0,HR:0,RBI:0,SB:0,BB:0,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,avg:0,era:0,WHIP:0,DEF:0};
const pitcher=()=>({pos:'P',stage:'PRO',lv:'NPB1',year:2035,
  log:[{y:2030,age:18,tm:'高校',line:'甲子園出場'},
       {y:2031,age:19,tm:'東京グランズ',p:'',line:'x',st:pSeason({era:3.10})},
       {y:2032,age:20,tm:'東京グランズ→大阪ブルズ',p:'',line:'y',st:pSeason()},
       {y:2033,age:21,tm:'大阪ブルズ',p:'',line:'怪我でシーズン全休',st:pSeason({G:0,IP:0,W:0,L:0,SO:0})},
       {y:2034,age:22,tm:'大阪ブルズ',p:'',line:'リハビリ年・シーズン全休',st:{...zero}},
       {y:2035,age:23,tm:'社会人',line:'リハビリ年・シーズン全休',st:null}],
  statsByLevel:{NPB1:null}});

test('pitcher yearly rows: stats for played PRO seasons only (D8)',()=>{
  const state=pitcher(),before=structuredClone(state),career=presenterFor(state).career();
  assert.equal(career.yearlyColumns,yearlyColumns(true));
  assert.deepEqual(career.yearly.map(row=>row.stats===null),[true,false,false,true,true,true]);
  const traded=career.yearly[2];
  assert.equal(traded.team.startsWith('東京グランズ→大阪ブルズ'),true,'traded season keeps tm "A→B"');
  assert.deepEqual(traded.stats.cells,cellsOf(yearlyColumns(true),state.log[2].st));
  assert.deepEqual(traded.stats.keyCells,cellsOf(keyColumns(true),state.log[2].st));
  assert.deepEqual(traded.stats.keyCells.map(c=>c.value),['2.95','4勝3敗','60']);
  assert.equal(career.yearly[1].stats.cells.find(c=>c.key==='era').value,'3.10','season keeps its stored ERA');
  assert.deepEqual(career.yearly.slice(3).map(row=>row.summary),['怪我でシーズン全休','リハビリ年・シーズン全休','リハビリ年・シーズン全休']);
  assert.deepStrictEqual(state,before,'S unchanged');
});
test('existing yearly fields are unchanged',()=>{
  const state=pitcher(),career=presenterFor(state).career();
  assert.deepEqual(career.yearly.map(({year,age,summary})=>[year,age,summary]),
    [[2030,18,'甲子園出場'],[2031,19,'x'],[2032,20,'y'],[2033,21,'怪我でシーズン全休'],[2034,22,'リハビリ年・シーズン全休'],[2035,23,'リハビリ年・シーズン全休']]);
  assert.deepEqual(career.yearly.map(row=>Object.keys(row)),Array(6).fill(['year','age','team','summary','stats','injured']));
});
test('hitter columns, AB 0 season shows — (D8)',()=>{
  const st={G:3,PA:4,AB:0,H:0,HR:0,RBI:0,SB:1,BB:4,W:0,L:0,SV:0,IP:0,SO:0,ER:0,avg:0,era:0,DEF:0};
  const career=presenterFor({pos:'IF',stage:'PRO',lv:'NPB2',log:[{y:2040,age:22,tm:'東京グランズ',line:'z',st}]}).career();
  assert.equal(career.yearlyColumns,yearlyColumns(false));
  const values=Object.fromEntries(career.yearly[0].stats.cells.map(c=>[c.key,c.value]));
  assert.deepEqual([values.avg,values.obp,values.slg,values.ops],['—','1.000','—','—']);
  assert.deepEqual(career.yearly[0].stats.keyCells.map(c=>[c.key,c.label,c.value]),[['avg','打率','—'],['HR','本塁打','0'],['RBI','打点','0']]);
});
test('injured flag follows S.log[].inj (batch 2)',()=>{
  const state=pitcher();state.log[3].inj=true;state.log[0].inj=true;
  assert.deepEqual(presenterFor(state).career().yearly.map(row=>row.injured),[true,false,false,true,false,false]);
});
test('stats model is frozen',()=>{
  const {stats}=presenterFor(pitcher()).career().yearly[1];
  assert.ok(Object.isFrozen(stats)&&Object.isFrozen(stats.cells)&&Object.isFrozen(stats.keyCells)&&stats.cells.every(Object.isFrozen)&&stats.keyCells.every(Object.isFrozen));
});
test('read-only view module: no state or RNG access',()=>{
  const src=fs.readFileSync(new URL('../docs/src/ui/yearly-stats-view.js',import.meta.url),'utf8').replace(/^\s*\/\/.*$/gm,'');
  assert.deepEqual([...src.matchAll(/^import .* from '(.+)';$/gm)].map(m=>m[1]),['./career-event-history.js','./stat-columns.js']);
  assert.doesNotMatch(src,/getState|\bS\.|\bR\(|Math\.random|localStorage/);
});
console.log(`yearly-stats: ${pass} PASS`);
