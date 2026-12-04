import assert from 'node:assert/strict';
import {CareerPresenter} from '../docs/src/ui/career-presenter.js';
import {levelLabel,careerRecordModel} from '../docs/src/ui/career-record.js';
import {summaryColumns,formatStat} from '../docs/src/ui/stat-columns.js';
import {fmtIP} from '../docs/src/ui/stat-format.js';

// UI-STAT-LAYOUT-01 C1: CareerPresenter.statSummary() (plan D1/D3/D8, proposal §8-4) and career-record levelLabel.
let pass=0;const test=(id,fn)=>{fn();pass++;console.log('PASS '+id);};
const presenterFor=state=>new CareerPresenter({getState:()=>state,labels:{ABL:{},POS_AB:{P:[],IF:[]},POSN:{},DPN:{}},TEAM_COLOR:{},fmtMoney:x=>x,fmtIP,displayTrait:k=>k,teamNick:t=>t,roleN:()=>'',playerType:()=>'',ovr:()=>0,tjCap:()=>50});
const values=model=>model.cells.map(c=>c.value);
const keys=model=>model.cells.map(c=>[c.key,c.label]);

const pSeason=(over={})=>({G:50,PA:0,AB:0,H:60,HR:0,RBI:0,SB:0,BB:20,W:4,L:3,SV:20,HLD:5,IP:55.3,SO:60,ER:18,avg:0,era:2.95,WHIP:1.44,...over});
const pitcher=()=>({pos:'P',stage:'PRO',lv:'NPB1',
  log:[{y:2030,age:18,tm:'高校',line:'甲子園出場'},
       {y:2031,age:19,tm:'東京グランズ',p:'',line:'x',st:pSeason({era:3.10})},
       {y:2032,age:20,tm:'東京グランズ→大阪ブルズ',p:'',line:'y',st:pSeason()}],
  statsByLevel:{NPB1:{yr:2,G:100,PA:0,AB:0,H:120,HR:0,RBI:0,SB:0,BB:40,W:8,L:6,SV:40,HLD:10,IP:110.6,SO:120,ER:36,AS:0,DEF:0},MLB:null}});

test('levelLabel covers every statsByLevel key and matches careerRecordModel',()=>{
  const all={NPB1:'NPB一軍',NPB2:'NPB二軍',NPB_DEV:'NPB育成',KBO1:'KBO一軍',KBO2:'KBOフューチャース',CPBL1:'台湾プロ野球一軍',CPBL2:'台湾プロ野球二軍',MLB:'MLB',A3:'3A',A2:'2A',A1:'1A',R:'ルーキーリーグ',IND:'独立リーグ',CORP:'社会人野球'};
  for(const [key,label] of Object.entries(all))assert.equal(levelLabel(key),label,key);
  for(const key of [undefined,null,'HS','U','PRO','NPB','toString'])assert.equal(levelLabel(key),null,String(key));
  const record=careerRecordModel({statsByLevel:Object.fromEntries(Object.keys(all).map(k=>[k,{G:1}]))});
  assert.deepEqual(Object.fromEntries(record.groups.flatMap(g=>g.levels.map(l=>[l.key,l.label]))),all);
});
test('no summary outside PRO (HS/U/CORP/IND never accumulate statsByLevel)',()=>{
  for(const [stage,lv] of [['HS',undefined],['HS','HS'],['U','U'],['CORP','CORP'],['IND','IND']])assert.equal(presenterFor({...pitcher(),stage,lv}).statSummary(),null,stage);
  // Released to CORP/IND after PRO seasons: still no panel, even with a stale PRO season and an NPB1 total.
  assert.equal(presenterFor({...pitcher(),stage:'CORP',lv:'CORP',statsByLevel:{...pitcher().statsByLevel,CORP:{yr:1,G:1}}}).statSummary(),null);
  assert.notEqual(presenterFor(pitcher()).statSummary(),null);
});
test('pitcher: latest season row and current level total (D1, §8-4)',()=>{
  const state=pitcher(),before=structuredClone(state),model=presenterFor(state).statSummary();
  assert.equal(model.isPitcher,true);
  assert.deepEqual(keys(model.total),summaryColumns(true).map(c=>[c.key,c.label]));
  assert.equal(model.latest.label,'2032年 東京グランズ→大阪ブルズ');    // traded season keeps tm "A→B" (D8)
  assert.equal(model.latest.fullRest,null);
  assert.deepEqual(values(model.latest),['50','4勝3敗','2.95','55.1','60','1.44']);
  assert.equal(model.total.label,'NPB一軍通算');
  assert.deepEqual(values(model.total),['100','8勝6敗',(36*9/110.6).toFixed(2),'110.2','120',(160/110.6).toFixed(2)]);
  assert.deepStrictEqual(state,before,'S unchanged');
  assert.ok(Object.isFrozen(model)&&Object.isFrozen(model.latest)&&Object.isFrozen(model.total)&&Object.isFrozen(model.total.cells)&&model.total.cells.every(Object.isFrozen));
});
test('player() carries the same statSummary',()=>{
  // ability()/traits() need the full career state (covered by career-presenter.test); stub them here.
  class Stubbed extends CareerPresenter{ability(){return 'A';}traits(){return 'T';}}
  const state=pitcher(),player=new Stubbed({getState:()=>state,labels:{},fmtIP}).player();
  assert.deepEqual(Object.keys(player),['ability','traits','statSummary']);
  assert.deepEqual(player.statSummary,presenterFor(state).statSummary());
});
test('hitter columns and values',()=>{
  const st={G:120,PA:500,AB:450,H:135,HR:20,RBI:80,SB:10,BB:50,W:0,L:0,SV:0,IP:0,SO:0,ER:0,avg:.3,era:0,DEF:2};
  const model=presenterFor({pos:'IF',stage:'PRO',lv:'KBO1',log:[{y:2040,age:30,tm:'光州',line:'z',st}],statsByLevel:{KBO1:{yr:1,...st}}}).statSummary();
  assert.equal(model.isPitcher,false);
  assert.deepEqual(keys(model.latest),summaryColumns(false).map(c=>[c.key,c.label]));
  assert.deepEqual(values(model.latest),summaryColumns(false).map(c=>formatStat(c.key,st)));
  assert.equal(model.latest.cells[1].value,'.300');
  assert.equal(model.total.label,'KBO一軍通算');
});
test('full-rest latest season shows its line (D8)',()=>{
  const state=pitcher();state.log.push({y:2033,age:21,tm:'大阪ブルズ',p:'',line:'怪我でシーズン全休',st:pSeason({G:0,IP:0,W:0,L:0,SO:0,era:0,WHIP:0})});
  const model=presenterFor(state).statSummary();
  assert.equal(model.latest.label,'2033年 大阪ブルズ');assert.equal(model.latest.fullRest,'怪我でシーズン全休');
  state.log.push({y:2034,age:22,tm:'大阪ブルズ',p:'',line:'リハビリ年・シーズン全休',st:{G:0,PA:0,AB:0,H:0,HR:0,RBI:0,SB:0,BB:0,W:0,L:0,SV:0,HLD:0,IP:0,SO:0,ER:0,avg:0,era:0,WHIP:0,DEF:0}});
  assert.equal(presenterFor(state).statSummary().latest.fullRest,'リハビリ年・シーズン全休');
});
test('rows without st are skipped; no pro row gives latest null',()=>{
  const state=pitcher();state.log.push({y:2033,age:21,tm:'社会人',line:'リハビリ年・シーズン全休',st:null},{y:2034,age:22,tm:'大学',line:'a'});
  assert.equal(presenterFor(state).statSummary().latest.label,'2032年 東京グランズ→大阪ブルズ');
  const rookie=presenterFor({pos:'P',stage:'PRO',lv:'NPB2',log:[{y:2030,age:18,tm:'高校',line:'b'}],statsByLevel:{NPB2:null}}).statSummary();
  assert.equal(rookie.latest,null);assert.equal(rookie.total.label,'NPB二軍通算');
});
test('current level without a total shows — in every cell (§8-4)',()=>{
  for(const [statsByLevel,lv,label] of [[{NPB1:{G:1},MLB:null},'MLB','MLB通算'],[undefined,'A3','3A通算'],[{},'KBO2','KBOフューチャース通算']]){
    const state={...pitcher(),lv,statsByLevel},model=presenterFor(state).statSummary();
    assert.equal(model.total.label,label);assert.deepEqual(values(model.total),Array(6).fill('—'),lv);
    assert.equal(model.latest.label,'2032年 東京グランズ→大阪ブルズ','latest season can be from another level');
  }
});
console.log(`stat-summary: ${pass} PASS`);
