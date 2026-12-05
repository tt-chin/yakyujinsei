import assert from 'node:assert/strict';
import fs from 'node:fs';
import {leagueTables} from '../docs/src/engine/league-catalog.js';
import {BUCKET_LEVELS,leagueTotalRows,leagueTotalsHTML,intlTotalsHTML,retirementYearlyModel} from '../docs/src/ui/retirement-stats-view.js';
import {totalColumns,intlColumns,yearlyColumns,formatStat} from '../docs/src/ui/stat-columns.js';
import {levelLabel} from '../docs/src/ui/career-record.js';

// UI-STAT-LAYOUT-01 batch 2 (plan E3-E6/E8): retirement-screen and share-image stat models. DOM/canvas are covered by E2E.
let pass=0;const test=(id,fn)=>{fn();pass++;console.log('PASS '+id);};
const LG_N={MLB:'MLB',NPB:'NPB',KBO:'KBO',CPBL:'台湾プロ野球',MINOR:'マイナー／二軍'};
const blank=o=>({yr:0,G:0,PA:0,AB:0,H:0,HR:0,RBI:0,SB:0,BB:0,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,AS:0,DEF:0,...o});

test('BUCKET_LEVELS equals league-catalog statBucket for the five retirement leagues (top level first)',()=>{
  const levels=leagueTables().levels,byBucket={};
  // endGame's 通算成績 covers these five buckets only (IND/CORP never had a league table).
  for(const [lv,def] of Object.entries(levels))if(['MLB','NPB','KBO','CPBL','MINOR'].includes(def.statBucket))(byBucket[def.statBucket]||=[]).push(lv);
  assert.deepEqual(Object.keys(BUCKET_LEVELS).sort(),Object.keys(byBucket).sort());
  for(const [bucket,lvs] of Object.entries(BUCKET_LEVELS))assert.deepEqual([...lvs].sort(),[...byBucket[bucket]].sort(),bucket);
  assert.deepEqual(BUCKET_LEVELS.NPB,['NPB1','NPB2','NPB_DEV']);assert.deepEqual(BUCKET_LEVELS.MINOR,['A3','A2','A1','R']);
});
test('league rows: played levels only, top first; league total fallback; none when unplayed',()=>{
  const S={pos:'IF',stats:{NPB:blank({yr:3}),MLB:blank({yr:1})},statsByLevel:{NPB1:blank({yr:1,G:10}),NPB2:blank({yr:2,G:90}),NPB_DEV:null,MLB:null}};
  assert.deepEqual(leagueTotalRows(S,'NPB',LG_N).map(r=>[r.label,r.st]),[[levelLabel('NPB1'),S.statsByLevel.NPB1],[levelLabel('NPB2'),S.statsByLevel.NPB2]]);
  assert.deepEqual(leagueTotalRows(S,'MLB',LG_N),[{label:'MLB通算',st:S.stats.MLB}],'old save: league total, labelled 通算');
  assert.deepEqual(leagueTotalRows(S,'KBO',LG_N),[]);
  assert.deepEqual(leagueTotalRows({pos:'IF',stats:{NPB:blank({yr:1})}},'NPB',LG_N),[{label:'NPB通算',st:blank({yr:1})}],'no statsByLevel at all');
});
test('totals HTML: header, cells from formatStat, scroll wrapper, オールスター line kept',()=>{
  const S={pos:'P',stats:{NPB:blank({yr:2,AS:3})},statsByLevel:{NPB1:blank({yr:2,G:40,IP:100,ER:30,H:90,BB:20,W:8,L:5,SO:90})}};
  const html=leagueTotalsHTML(S,'NPB',LG_N),cols=totalColumns(true);
  assert.ok(html.startsWith('<p class="retire-league"><b>NPB</b> · オールスター 3回選出</p><div class="career-table-scroll"><table class="fin career-table ui-retire-totals">'));
  for(const {key,label} of cols){assert.ok(html.includes(`data-stat="${key}">${label}</th>`),key);assert.ok(html.includes(`data-stat="${key}">${formatStat(key,S.statsByLevel.NPB1)}</td>`),key);}
  assert.equal(leagueTotalsHTML(S,'KBO',LG_N),'');
});
test('international HTML: table.st, Japanese names, rates last; none without tournaments',()=>{
  const IS={G:6,PA:20,AB:18,H:5,HR:1,RBI:3,IP:0,SO:0,ER:0,W:0,SV:0};
  const html=intlTotalsHTML({pos:'IF',intlCount:2,intlStat:IS});
  assert.equal(html,`<h4 class="intl-heading">国際大会通算（日本代表・2大会）</h4><table class="st"><tr>${intlColumns(false).map(c=>`<th data-stat="${c.key}">${c.label}</th>`).join('')}</tr><tr>${intlColumns(false).map(c=>`<td data-stat="${c.key}">${formatStat(c.key,IS)}</td>`).join('')}</tr></table>`);
  assert.equal(intlTotalsHTML({pos:'P',intlCount:0}),'');
});
test('chronology model: professional rows only, yearly cells, injured flag, no events',()=>{
  const st=blank({G:20,IP:50,ER:20,era:3.456,WHIP:1.2,H:40,BB:10,W:3,L:2,SO:40});
  const S={pos:'P',jerseyHistory:[],log:[{y:2030,age:18,tm:'高校',line:'a'},{y:2031,age:19,tm:'東京',line:'b',st},{y:2032,age:20,tm:'東京',line:'全休',inj:true,st:blank({})}]};
  const model=retirementYearlyModel(S);
  assert.equal(model.yearlyColumns,yearlyColumns(true));assert.equal(model.events,undefined);
  assert.deepEqual(model.yearly.map(r=>[r.year,r.summary,r.injured,r.stats===null]),[[2031,'b',false,false],[2032,'全休',true,true]]);
  assert.equal(model.yearly[0].stats.cells.find(c=>c.key==='era').value,'3.46','stored season ERA (E8)');
  assert.ok(Object.isFrozen(model)&&model.yearly.every(Object.isFrozen));
});
test('read-only module: no state writes, RNG or storage',()=>{
  const src=fs.readFileSync(new URL('../docs/src/ui/retirement-stats-view.js',import.meta.url),'utf8').replace(/^\s*\/\/.*$/gm,'');
  assert.doesNotMatch(src,/getState|\bS\.[\w.]+\s*=[^=]|\bR\(|Math\.random|localStorage/);
});
console.log(`retirement-stats-view: ${pass} PASS`);
