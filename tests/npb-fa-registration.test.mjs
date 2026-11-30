import assert from 'node:assert/strict';
import {MovementGate} from '../docs/src/engine/movement-gate.js';
import {initialNpbRegistration,reconcileNpbRegistration,npbFaStatus,exerciseNpbFa,accrueNpbRegistration,npbFaTitle} from '../docs/src/engine/npb-fa-policy.js';
import {CareerContract} from '../docs/src/engine/career-contract.js';
import {CareerMovement} from '../docs/src/engine/career-movement.js';
import {leagueTables} from '../docs/src/engine/league-catalog.js';
import {getNpbFaRights} from '../docs/src/engine/control-period-policy.js';
import {execFileSync} from 'node:child_process';
import {Rng} from '../docs/src/engine/rng.js';
import {deterministicHash} from '../docs/src/engine/team-demand-policy.js';

// The old maximum revives eligibility and freezes the lifetime counter at 8.
const formerFa={stage:'PRO',org:'NPB',lv:'NPB1',year:2040,seasonFactor:1,
  serviceTime:{NPB:8,MLB:0,KBO:0,CPBL:0},npbFaSeasons:0,npbRosterDays:0,faUsed:true};
new MovementGate({getState:()=>formerFa,migrateSalaryV130State(){},
  amateurCareer:{seasonEndMovement:()=>false},accrueForeignFirstTeamSeason(){},
  contractStageFor:()=> 'CONTROL',careerMovement:{movement(){}},restorePendingChoice:()=>true}).movement();
assert.equal(formerFa.faElig,false,'one registration season after exercising FA cannot restore eligibility');
assert.equal(formerFa.serviceTime.NPB,9,'lifetime registration continues increasing after exercising FA');
console.log('PASS NPB exercised-FA registration regression');

const fixture=(seasons=0)=>({stage:'PRO',org:'NPB',lv:'NPB1',year:2034,pos:'P',role:'SP',age:28,traits:{},
  seasonFactor:1,faUsed:false,npbFaSeasons:seasons,npbRosterDays:0,serviceTime:{NPB:seasons,MLB:2,KBO:3,CPBL:4},
  npbRegistration:{...initialNpbRegistration(),lifetimeDays:seasons*145,sinceExerciseDays:seasons*145},
  rngState:123,serviceTimeAccruedYear:null,ct:{remainingYears:0},orgTeamId:'NPB0',lastD:0,currentSalary:10000000});
const year=(s,{factor=1,org='NPB',lv='NPB1'}={})=>{s.year++;s.org=org;s.lv=lv;s.seasonFactor=factor;accrueNpbRegistration(s);s.serviceTimeAccruedYear=s.year;};
for(const [seasons,domestic,overseas] of [[7,false,false],[8,true,false],[9,true,true]]){
 const s=fixture(seasons),before=structuredClone(s);
 assert.deepEqual(getNpbFaRights(s),{domestic,overseas});
 assert.equal(new CareerContract({getState:()=>s,rng:{}}).contractStageFor('NPB'),domestic?'FA':'CONTROL');
 assert.deepEqual(s,before,'qualification/presentation read is pure');
}
for(const pos of ['P','IF']){
 const s=fixture(8);s.pos=pos;exerciseNpbFa(s,'DOMESTIC');
 for(let n=1;n<=4;n++){
  year(s);assert.equal(s.serviceTime.NPB,8+n);assert.equal(npbFaStatus(s).domestic,n===4);
  assert.equal(npbFaStatus(s).overseas,n===4);assert.equal(new CareerContract({getState:()=>s,rng:{}}).contractStageFor('NPB'),n===4?'FA':'CONTROL');
  const before=structuredClone(s);accrueNpbRegistration(s);reconcileNpbRegistration(s);assert.deepEqual(s,before,'same-year retry does not accrue');
 }
 assert.equal(npbFaTitle(s),'FA権取得・通算登録12シーズン｜前回行使後：4シーズン');
 assert.equal(s.rngState,123);assert.deepEqual([s.serviceTime.MLB,s.serviceTime.KBO,s.serviceTime.CPBL],[2,3,4]);
}
{
 const s=fixture(7);s.npbRegistration.lifetimeDays+=144;s.npbRegistration.sinceExerciseDays+=144;
 year(s,{factor:.5});assert.equal(s.npbRegistration.lifetimeDays,7*145+217);assert.equal(s.npbRosterDays,72);
 exerciseNpbFa(s,'DOMESTIC');assert.equal(s.npbRosterDays,72,'lifetime carry survives exercise');
 year(s,{factor:.5});assert.equal(s.npbRegistration.sinceExerciseDays,73);assert.equal(s.npbFaSeasons,0,'prior carry is not re-used for reacquisition');
 year(s,{factor:.5});assert.equal(s.npbFaSeasons,1);assert.equal(s.npbRegistration.sinceExerciseDays%145,1);
}
{
 const s=fixture(8);const before=structuredClone(s.npbRegistration);
 for(const setting of [{lv:'NPB2'},{lv:'NPB_DEV'},{factor:0},{org:'MLB',lv:'MLB'},{org:'KBO',lv:'KBO1'}])year(s,setting);
 assert.equal(s.npbRegistration.lifetimeDays,before.lifetimeDays);assert.equal(s.npbRegistration.hasExercised,false);
 year(s);assert.equal(npbFaStatus(s).lifetimeSeasons,9);assert.equal(npbFaStatus(s).overseas,true,'return without exercising preserves original rights');
}
{
 const s=fixture(8);exerciseNpbFa(s,'DOMESTIC');year(s);year(s,{org:'MLB',lv:'MLB'});year(s,{lv:'NPB2'});year(s,{factor:0});
 assert.equal(npbFaStatus(s).sinceExerciseSeasons,1);year(s);year(s);assert.equal(npbFaStatus(s).domestic,false);year(s);assert.equal(npbFaStatus(s).domestic,true);
}
{
 const s={year:2040,faUsed:true,serviceTime:{NPB:8},npbFaSeasons:3,npbRosterDays:0,stats:{NPB:{yr:99}}};
 reconcileNpbRegistration(s);assert.equal(s.npbRegistration.lifetimeDays,8*145,'overlapping legacy counts are not added');
 assert.equal(s.npbRegistration.sinceExerciseDays,3*145-144,'exclude unprovable carry from before legacy exercise');
 assert.equal(npbFaStatus(s).domestic,false);assert.match(npbFaTitle(s),/以上（旧記録）/);
 const once=structuredClone(s);reconcileNpbRegistration(s);assert.deepEqual(s,once);
 assert.throws(()=>exerciseNpbFa(s,'DOMESTIC'),/NPB_FA_INELIGIBLE/);
}

// Connected CareerMovement choices, native market cache, declaration stay and cancel.
const {levels:LV,paths:PATHS}=leagueTables();
function flow(s,{o=40,Movement=CareerMovement,entry='faFlow'}={}){
 let choices=[],title='',draws=0,renewals=0,signs=0;const contract=new CareerContract({getState:()=>s,rng:{}});
 const rng=new Rng(()=>s,deterministicHash),values=[];rng.seed(s.seed||'npb-fixture');rng.onDraw=v=>{values.push(v);draws++;};
 const teams=Array.from({length:5},(_,i)=>({teamId:'NPB'+i,org:'NPB',name:'球団'+i,strength:'A'}));
 let movement;const deps={getState:()=>s,LV,PATHS,careerSession:{},ovr:()=>65,slgOf:()=>.5,teamNick:String,displayTrait:String,
  contractStageFor:org=>contract.contractStageFor(org),serviceYearsFor:org=>s.serviceTime[org],
  migrateSalaryV130State:()=>reconcileNpbRegistration(s),migrateSalaryV140State:()=>{},
  choose:(t,opts)=>{title=t;choices=opts;},card(){},board(){},traitCard(){},removeTrait(){},applyPromotionSalary(){},applyDemotionSalary(){},
  crossOffers(){},markClubInitiatedRenewal:()=>renewals++,renewAndAdvance:()=>renewals++,reportFlowOutcome(){},
  currentMarketRating:()=>3,dpMult:()=>1,listByOrg:()=>teams,teamRec:id=>teams.find(t=>t.teamId===id),salaryFor:()=>10000000,
  salaryCandidate:({targetLevel,marketSalary})=>({targetLevel,annualSalary:marketSalary??10000000,signingTerms:{signingBonus:0}}),fmtMoney:String,escapeHTML:String,
  faMarket:(...args)=>movement.faMarket(...args),signTo:()=>signs++,pickRecord:a=>a[Math.floor(rng.next()*a.length)],rng:{R:()=>rng.next(),ri:(a,b)=>a+Math.floor(rng.next()*(b-a+1)),chance:()=>false}};
 movement=new Movement(deps);if(entry==='movement')movement.movement();else movement.faFlow(o);
 return {movement,values,get choices(){return choices;},get title(){return title;},get draws(){return draws;},get renewals(){return renewals;},get signs(){return signs;}};
}
{
 const s=fixture(8),f=flow(s),before=structuredClone(s.npbRegistration);f.choices[0].f();
 assert.deepEqual(s.npbRegistration,before,'unexercised stay does not reset');assert.equal(f.renewals,1);
}
for(const seasons of [8,9,12]){
 const s=fixture(seasons);if(seasons===12){s.npbRegistration.hasExercised=true;s.npbRegistration.sinceExerciseDays=4*145;s.faUsed=true;}
 const f=flow(s),before=structuredClone(s),menuLabels=f.choices.map(x=>x.t),menu=f.choices;
 assert.equal(menuLabels.includes('海外FAを宣言'),seasons>=9);assert.match(f.title,new RegExp('通算登録'+seasons+'シーズン'));
 menu.find(x=>x.t==='国内FAを宣言').f();assert.equal(s.npbRegistration.sinceExerciseDays,0);assert.equal(s.npbRegistration.lifetimeDays,before.npbRegistration.lifetimeDays);
 const cached=s.lastFaMarket,draws=f.draws,marketRng=s.rngState;f.choices.find(x=>x.t==='FA宣言を取り消して戻る').f();
 const {lastFaMarket,faMarketKey,rngState,...rest}=s,{lastFaMarket:oldMarket,faMarketKey:oldKey,rngState:oldRng,...expected}=before;
 assert.equal(rngState,marketRng,'cancellation neither consumes nor rewinds market RNG');
 assert.deepEqual(rest,expected,'cancel restores full pre-declaration rights/progress, including field absence');
 assert.deepEqual(f.choices.map(x=>x.t),menuLabels);f.choices.find(x=>x.t==='国内FAを宣言').f();
 assert.equal(s.lastFaMarket,cached);assert.equal(f.draws,draws,'cancel/reopen does not reroll market');
 f.choices.find(x=>x.t.startsWith('宣言残留：')).f();assert.equal(f.signs,1);assert.equal(s.faUsed,true);assert.equal(s.npbRegistration.sinceExerciseDays,0);
}
for(const n of [1,3]){
 const s=fixture(8);exerciseNpbFa(s,'DOMESTIC');for(let i=0;i<n;i++)year(s);
 const f=flow(s);assert.ok(!f.choices.some(x=>x.t.includes('FAを宣言')));assert.equal(f.renewals,1);
 // The legacy five-year flag must not promote CONTROL to FA in movement().
 s.svc=99;s.svcOrg='MLB';s.faElig=true;f.movement.movement();assert.equal(s.faElig,false);
}
console.log('PASS NPB first8/9, repeated3/4, exact days/carry, stays/cancel/cache, overseas return, legacy lower bounds and native contract/choice gates');

// Fixed pre-fix implementation, not HEAD and not a regenerated golden. Resolve
// imports to their normal dependency modules; CareerMovement itself stays frozen.
const baseline='d2645a26593342f00853b4ecbc072ea6f306c756';
const frozen=execFileSync('git',['show',baseline+':docs/src/engine/career-movement.js'],{encoding:'utf8'}).replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>`from '${new URL('../docs/src/engine/'+p,import.meta.url).href}'`);
const {CareerMovement:BeforeMovement}=await import('data:text/javascript;base64,'+Buffer.from(frozen).toString('base64'));
for(const pos of ['P','IF'])for(const seasons of [7,8,9]){
 const original=fixture(seasons);original.pos=pos;original.seed='npb-before-eligibility-'+pos;original.lastD=3;
 const old=structuredClone(original),now=structuredClone(original),a=flow(old,{o:65,Movement:BeforeMovement}),b=flow(now,{o:65});
 assert.deepEqual(now,old,'complete S is equal before the first changed FA exercise: '+pos+'/'+seasons);
 assert.deepEqual(b.values,a.values,'every RNG value before affected qualification matches fixed baseline');
 assert.deepEqual(b.choices.map(x=>x.t),a.choices.map(x=>x.t),'same choice order before first exercise');
 if(seasons>=8){a.choices[0].f();b.choices[0].f();assert.deepEqual(now,old,'declining exercise preserves S');assert.deepEqual(b.values,a.values);}
}
for(const remainingYears of [1,3]){
 const s=fixture(12);s.ct.remainingYears=remainingYears;s.npbRegistration.hasExercised=true;s.npbRegistration.sinceExerciseDays=4*145;
 const ct=structuredClone(s.ct),f=flow(s,{entry:'movement'});assert.deepEqual(s.ct,ct,'valid multi-year contract is retained');assert.equal(f.choices.some(x=>x.t.includes('FAを宣言')),false);
}
{
 const s=fixture(5);s.svc=4;s.svcOrg='NPB';s.lastD=3;
 const ct=structuredClone(s.ct),f=flow(s,{entry:'movement'});
 assert.equal(s.faElig,false,'five-year overseas window is not FA eligibility');
 assert.ok(f.choices.some(x=>x.t==='ポスティングを申請'),'existing fifth-year overseas window remains available');
 assert.ok(!f.choices.some(x=>x.t.includes('FAを宣言')));assert.equal(f.renewals,0,'wait for stay selection before renewal');
 assert.deepEqual(s.ct,ct);f.choices.find(x=>x.t==='現在の球団に残留').f();assert.equal(f.renewals,1);
}
console.log('PASS fixed d2645a2 P/IF seeded pre-exercise full S/every RNG/choice order; active contracts preserved');

{
 const s=fixture(8);s.npbRegistration.hasExercised=true;s.npbRegistration.sinceExerciseDays=4*145;s.faUsed=true;
 assert.deepEqual(getNpbFaRights(s),{domestic:true,overseas:false},'overseas independently needs nine lifetime seasons even after four reacquisition seasons');
}
{
 const s=fixture(11);s.lastD=3;s.faUsed=true;s.faType='OVERSEAS';s.npbRegistration.hasExercised=true;s.npbRegistration.sinceExerciseDays=3*145;
 const f=flow(s,{o:65});assert.ok(f.title.includes('通算登録11シーズン｜前回行使後：3シーズン'));assert.ok(f.choices.some(x=>x.t==='ポスティングを申請'));assert.ok(!f.choices.some(x=>x.t.includes('MLBへの海外移籍')));assert.ok(!f.choices.some(x=>x.t.includes('FAを宣言')));
}
