import {markInjurySeasonStart,recordInjuryCheck} from '../docs/src/engine/injury-risk-policy.js';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {CareerPresenter} from '../docs/src/ui/career-presenter.js';
import {yearlyColumns} from '../docs/src/ui/stat-columns.js';
import {formatRehabStatus} from '../docs/src/ui/condition-view-model.js';
import {contractTypeLabel} from '../docs/src/ui/contract-labels.js';
import {removedTraitLabel} from '../docs/src/engine/trait-policy.js';

// OOP plan §2g: CareerPresenter must return exactly what the game.js builders of 097e212 returned (values and freezing).
const old=execFileSync('git',['show','097e2121f9d97649333b638856bc8f667966a555:docs/src/engine/game.js'],{encoding:'utf8',maxBuffer:20e6}).replace(/\r\n/g,'\n');
const start=old.indexOf('\nfunction statSummary('),end=old.indexOf('\n',old.indexOf('\nfunction buildCareerViewModel(')+1);
assert.ok(start>0&&end>start);const oldBuilders=old.slice(start,end);
// COPY-KBO-FUTURES-01 (approved 2026-12-19): the KBO2 label was corrected from KBOフューチャース to KBOフューチャーズ.
// Apply that one approved change to the old builders, exactly once; every other value is still compared verbatim.
const KBO2_OLD="['KBO2','KBOフューチャース']";
assert.equal(oldBuilders.split(KBO2_OLD).length,2,'the old KBO2 label must occur exactly once in the 097e212 builders');
// COPY-02 batch 4 E3 (approved 2026-12-24): the career total uses the profile's term, 重傷. Applied the same way.
const INJURY_OLD="label:'大きな故障（通算）'";
assert.equal(oldBuilders.split(INJURY_OLD).length,2,'the old injury label must occur exactly once in the 097e212 builders');
const builders=oldBuilders.replace(KBO2_OLD,"['KBO2','KBOフューチャーズ']").replace(INJURY_OLD,"label:'重傷（通算）'");
const labels=vm.runInNewContext(['ABL','POS_AB','POSN'].map(n=>old.match(new RegExp('^const '+n+'=.*$','m'))[0]).join('\n')+';({ABL,POS_AB,POSN})');
// Argument-revealing stand-ins, identical for both sides, so a miswired dependency changes the output.
const helpers={fmtMoney:y=>'¥'+y,fmtIP:ip=>'IP'+ip,displayTrait:key=>'T:'+key,teamNick:team=>'N:'+team};
function oldModels(S){
  const ctx=vm.createContext({S,...labels,...helpers,formatRehabStatus,removedTraitLabel,contractTypeLabel});
  return vm.runInContext(builders+'\n({player:buildPlayerViewModel(),career:buildCareerViewModel(),ability:buildAbilityViewModel(),traits:buildTraitsViewModel(),record:buildRecordViewModel()})',ctx);
}
// Cross-realm safe: JSON values plus the frozen flag of every object/array node.
const shape=v=>v&&typeof v==='object'?{frozen:Object.isFrozen(v),value:Array.isArray(v)?Array.from(v,shape):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,shape(x)]))}:v===undefined?'<undefined>':v;
let pass=0;const test=(id,fn)=>{fn();pass++;console.log('PASS '+id);};

const stats={G:30,IP:120.1,W:9,L:7,SO:110,PA:410,AB:360,H:101,HR:12,RBI:55};
const fixtures={
  'P minimal':{pos:'P',ab:{sta:40,vel:41,ctl:42,brk:43},year:2030,log:[],traits:{},age:22,injNext:0},
  'P full':{pos:'P',age:30,ab:{sta:61,vel:1,ctl:1,brk:1},pot:{sta:80,vel:54},seasonFactor:.5,injNext:3,tmpInj:2,bigInj:5,rehab:1,skipMid:true,tj:13.47,tjCount:1,traits:{rubber:true,glass:false,mrteam:true},removed:['ジャーニーマン','yips',{name:'clutch'}],
    statsByLevel:{NPB1:stats,NPB_DEV:{G:55,IP:301.1,W:18,L:25,SO:167},A3:stats},log:[{y:2030,age:22,tm:'東京',line:'x'},{y:2031,age:23,tm:'大阪'}],intlCount:2,year:2032,honors:['2031 新人王'],
    ct:{startYear:2031,endYear:2033,contractType:'ROOKIE',remainingYears:2,guaranteedTotal:120000000,postingFee:5000000,annualSchedule:[{year:2031,amount:40000000,paid:true},{year:2032,amount:40000000}]},
    salaryDecisionHistory:[{salaryYear:2031,finalSalary:40000000},{decisionYear:2032,finalSalary:0},{}],currentSalary:40000000,careerSigningBonus:1e8,careerDevelopmentStipend:0,careerOutsideIncome:5,yearOutsideIncome:1,corpIncome:2,incomeLedger:[{year:2031,amountYen:3}],careerEarnings:9},
  'IF contract without schedule':{pos:'IF',age:25,injNext:0,ab:{sta:50,con:60,pow:55,spd:45,eye:52,rng:48,fld:50,arm:47},statsByLevel:{KBO2:{PA:0,AB:0},CORP:stats,IND:null},ct:{contractType:'NORMAL',annualSchedule:[]},year:2040,traits:{},removed:[]},
  'OF rehab season':{pos:'OF',traits:{},age:28,injNext:0,ab:{},pot:{con:70},rehab:2,skipMid:true,seasonFactor:0,ct:null,log:null},
};
for(const [name,state] of Object.entries(fixtures))test(name+': presenter equals 097e212 builders',()=>{
  const presenter=new CareerPresenter({getState:()=>state,labels,...helpers});
  const expected=oldModels(structuredClone(state));
  // The only approved ability difference is the TJ label value. Independently
  // enumerate the legacy fixture oracles; all remaining model fields stay exact.
  const tjExpected={'P minimal':'0.0 / 50','P full':'13.5 / 100'};
  if(tjExpected[name])for(const model of [expected.ability,expected.player.ability]){
    const row=model.condition.find(r=>r.label==='TJゲージ');
    // VM builders freeze each row, so create a replacement retaining freezing.
    const rows=model.condition.map(r=>r===row?Object.freeze({...r,value:tjExpected[name]}):r);
    const replacement=Object.freeze({...model,condition:rows});
    if(model===expected.ability)expected.ability=replacement;
    else expected.player=Object.freeze({...expected.player,ability:replacement});
  }
  const values=[['pay','年俸・報酬',Number(state.careerBaseSalary||0)+Number(state.corpIncome||0)],['incentive','出来高',Number(state.careerIncentive||0)],['signing','契約金・支度金',Number(state.careerSigningBonus||0)+Number(state.careerDevelopmentStipend||0)],['buyout','契約解除補償金',Number(state.careerBuyout||0)],['outside','スポンサー収入',Number(state.careerOutsideIncome||0)],['total','生涯総収入',Number(state.careerEarnings||0)]];
  expected.career=Object.freeze({...expected.career,contract:Object.freeze({...expected.career.contract,incomeRows:Object.freeze(values.map(([key,label,value])=>Object.freeze({key,label,value:helpers.fmtMoney(value)})))})});
  // EVT-01 E3 (1.16.12): career() adds events; these fixtures have no processedEventIDs, so it is the missing-record model
  // (content is covered by career-event-history.test). Every other career field stays exact.
  expected.career=Object.freeze({...expected.career,events:Object.freeze({status:'missing',afterRow:Object.freeze({}),current:Object.freeze([])})});
  // INT-01: career() adds international (played tournaments); these fixtures have no intlTraitResults (content in international-history.test).
  expected.career=Object.freeze({...expected.career,international:Object.freeze([])});
  // INJ-UI-01: ability().condition inserts the health check risk row after シーズン稼働率 (breakdown content in
  // injury-risk-policy.test). These states never passed phasePre in this session, so the stale tmpInj counts as reset.
  // The fixtures gained traits/age/injNext only where missing; the 097e212 builders do not read them.
  // P full and OF rehab season have rehab>0 before phasePre, so the season has no health check.
  const riskValue={'P minimal':'15%','P full':'今季は健康診断なし（リハビリ中）','IF contract without schedule':'15%','OF rehab season':'今季は健康診断なし（リハビリ中）'}[name];
  const riskRow=presenter.ability().condition[1];
  assert.equal(riskRow.label,'健康診断時の故障リスク');assert.equal(riskRow.value,riskValue);
  if(/%$/.test(riskValue))assert.equal(riskRow.breakdown.rows.at(-1).value,riskValue);else assert.equal(riskRow.breakdown,undefined);
  for(const model of [expected.ability,expected.player.ability]){
    const rows=[...model.condition];rows.splice(1,0,riskRow);
    const replacement=Object.freeze({...model,condition:rows});
    if(model===expected.ability)expected.ability=replacement;
    else expected.player=Object.freeze({...expected.player,ability:replacement});
  }
  // UI-STAT-LAYOUT-01: player() adds statSummary; these fixtures have no S.lv, so it is null (content in stat-summary.test).
  expected.player=Object.freeze({...expected.player,statSummary:null});
  // UI-STAT-LAYOUT-01 年度別: yearly rows add stats (null: these fixture rows have no st) and career() adds the column table.
  const pitcherFixture={'P minimal':true,'P full':true,'IF contract without schedule':false,'OF rehab season':false}[name];
  // Batch 2: rows add injured (S.log[].inj; these fixture rows are not injured).
  expected.career=Object.freeze({...expected.career,yearly:expected.career.yearly.map(row=>Object.freeze({...row,stats:null,injured:false})),yearlyColumns:yearlyColumns(pitcherFixture)});
  for(const method of ['player','career','ability','traits','record'])assert.deepEqual(shape(presenter[method]()),shape(expected[method]),method);
});
// EVT-01 E3 (1.16.12): career().events uses the injected ABL labels and fmtMoney (wiring check; content in career-event-history.test).
test('career events use the injected ABL and fmtMoney',()=>{
  const state={log:[{y:2031,age:22,tm:'A',line:'x'}],processedEventIDs:{'2031:1:1':{cardID:1,mode:'bold',success:true,category:'endorsement',year:2031,abilityDelta:2,target:'pow',statDelta:0,injuryAdded:0,incomeYen:5000000}}};
  const events=new CareerPresenter({getState:()=>state,labels,...helpers}).career().events;
  assert.equal(events.status,'ok');
  assert.deepEqual(events.afterRow[0][0].effects,[labels.ABL.pow+'：+2','スポンサー収入：¥5000000']);
  assert.notEqual(labels.ABL.pow,'pow');
});
test('state is read on every call (new career after S is reassigned)',()=>{
  let S=fixtures['P minimal'];const presenter=new CareerPresenter({getState:()=>S,labels,...helpers});
  assert.equal(presenter.ability().positionLabel,labels.POSN.P);S=fixtures['IF contract without schedule'];assert.equal(presenter.ability().positionLabel,labels.POSN.IF);
});
// OOP plan §2ff: board() must return exactly what game.js boardModel of 9d25b096c1a7560d1ad32475bdaeab287aa74f90 returned. Every branch has a fixture.
const boardGame=execFileSync('git',['show','9d25b096c1a7560d1ad32475bdaeab287aa74f90:docs/src/engine/game.js'],{encoding:'utf8',maxBuffer:20e6}).replace(/\r\n/g,'\n');
const boardStart=boardGame.indexOf('\nfunction boardModel('),boardEnd=boardGame.indexOf('\nfunction actClear(');
assert.ok(boardStart>0&&boardEnd>boardStart);const oldBoard=boardGame.slice(boardStart,boardEnd);
const boardDeps={DPN:{SS:'DP:SS',CF:'DP:CF'},POSN:{P:'PN:P',IF:'PN:IF'},TEAM_COLOR:{red:'#AA0000',white:'#FFFFFF',shortWhite:'#fff'},roleN:role=>'R:'+role,playerType:()=>'TYPE',ovr:()=>77};
const {DPN,POSN,TEAM_COLOR,...boardHelpers}=boardDeps;
const boardState=over=>({name:'選手',pos:'IF',dpos:null,role:null,traits:{},stage:'PRO',stageYr:1,team:'高校',orgTeamId:null,age:20,year:2030,currentSalary:12345678,injNext:0,teamName:()=>'球団',...over});
const boardFixtures={
  ...Object.fromEntries([1,2,3].map(n=>['HS year '+n,{stage:'HS',stageYr:n}])),...Object.fromEntries([1,2,3,4].map(n=>['U year '+n,{stage:'U',stageYr:n}])),
  CORP:{stage:'CORP'},IND:{stage:'IND'},'amateur with team color':{stage:'CORP',orgTeamId:'red'},
  'PRO colored':{orgTeamId:'red'},'PRO white':{orgTeamId:'white'},'PRO short white':{orgTeamId:'shortWhite'},'PRO no color':{orgTeamId:'none'},
  'position label':{dpos:'SS'},'pitcher role':{pos:'P',role:'SP'},genius:{traits:{genius:true}},'no salary':{currentSalary:undefined},
};
// Approved UI-DESIGN-TOKENS-02 (DESIGN_SYSTEM_PLAN §8 D6): the inline styles become classes and
// --team-color; each old markup shape must match exactly one pattern, everything else stays strict.
function approvedTeamBadgeClasses(html){
  const plain=html.match(/^<span style="color:var\(--amber\);  font-weight:900;">([^<]*)<\/span>$/);
  if(plain)return `<span class="team-name">${plain[1]}</span>`;
  const badge=html.match(/^<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:([^;]+);margin-right:6px;vertical-align:middle;box-shadow:0 0 2px rgba\(0,0,0,0\.2\);"><\/span><span style="color:([^;]+); background:#ffffff; padding:2px 8px; border-radius:6px; box-shadow:0 2px 4px rgba\(0,0,0,0\.4\); font-weight:900;">([^<]*)<\/span>$/);
  assert.ok(badge,'unapproved board team markup: '+html);
  const [,dot,text,name]=badge;
  if(dot==='#cccccc'&&text==='#000000')return `<span class="team-badge-dot is-white"></span><span class="team-name team-badge is-white">${name}</span>`;
  assert.equal(dot,text,'team color must match between dot and label');
  return `<span class="team-badge-dot" style="--team-color:${dot}"></span><span class="team-name team-badge" style="--team-color:${dot}">${name}</span>`;
}
for(const [name,over] of Object.entries(boardFixtures))for(const phase of [0,1,2])test('board '+name+' phase '+phase,()=>{
  const state=boardState(over);
  const presenter=new CareerPresenter({getState:()=>state,labels:{...labels,POSN,DPN},TEAM_COLOR,...helpers,...boardHelpers});
  const expected=vm.runInContext(oldBoard+'\nboardModel(phase)',vm.createContext({S:boardState(over),phase,...boardDeps}));
  // Approved UI-BOARD-SHADOW-01: only the two invalid rgba separators change.
  expected.teamHtml=expected.teamHtml.replaceAll('rgba(0、0、0、0.4)','rgba(0,0,0,0.4)').replaceAll('rgba(0、0、0、0.2)','rgba(0,0,0,0.2)');
  expected.teamHtml=approvedTeamBadgeClasses(expected.teamHtml);
  // UI 2.0 adds read-only mobile summary fields; all existing board fields stay exact.
  expected.isAmateur=state.stage!=='PRO';expected.injuryRiskText='15%';expected.isPitcher=state.pos==='P';expected.tjGaugeText=state.pos==='P'?'0.0 / 50':null;
  // PLY-01 (J1/J6): board() adds the number badge text and the menu availability; these fixtures have no jerseyHistory.
  Object.assign(expected,{numberText:'',numberChangeEnabled:false});
  assert.deepEqual(shape(presenter.board(phase)),shape(expected));
});
assert.equal(Object.keys(boardFixtures).length,18);


for(const pos of ['P','IF'])test('header risk and TJ read-only '+pos,()=>{
 const state=boardState({pos,ab:{},age:33,injNext:10,tmpInj:5,tj:18.26});const presenter=new CareerPresenter({getState:()=>state,labels:{...labels,POSN,DPN},TEAM_COLOR,...helpers,...boardHelpers,tjCap:()=>73});
 assert.equal(presenter.board(0).injuryRiskText,'31%');markInjurySeasonStart(state);assert.equal(presenter.board(1).injuryRiskText,'36%');recordInjuryCheck(state);state.injNext=0;state.tmpInj=0;const before=JSON.stringify(state);assert.equal(presenter.board(2).injuryRiskText,'36%','recorded check survives cleared additions');assert.equal(JSON.stringify(state),before);
 assert.equal(presenter.board(1).tjGaugeText,pos==='P'?'18.3 / 73':null);if(pos==='P')assert.equal(presenter.ability().condition.find(x=>x.label==='TJゲージ').value,presenter.board(1).tjGaugeText);
 state.year++;state.rehab=1;state.skipMid=true;state.seasonFactor=0;markInjurySeasonStart(state);const rest=JSON.stringify(state);assert.equal(presenter.board(1).injuryRiskText,'-');assert.equal(presenter.board(1).tjGaugeText,pos==='P'?'18.3 / 73':null);assert.equal(JSON.stringify(state),rest);
});



for(const pos of ['P','IF'])for(const type of ['発展途上型','精密機械','剛腕'])for(const genius of [false,true])test('header type '+pos+'/'+type+'/'+genius,()=>{
 const state=boardState({pos,role:pos==='P'?'MR':null,traits:{genius}}),before=JSON.stringify(state),presenter=new CareerPresenter({getState:()=>state,labels:{...labels,DPN,POSN},...helpers,...boardDeps,playerType:()=>type});
 const header=presenter.board(0).nameHtml;
 assert.equal(header,'選手<small>'+POSN[pos]+(pos==='P'?'·R:MR':'')+(type==='発展途上型'?'':'·'+type)+(genius?' ★':'')+'</small>');
 assert.equal(JSON.stringify(state),before);
});

console.log(`career-presenter: ${pass} cases PASS.`);
