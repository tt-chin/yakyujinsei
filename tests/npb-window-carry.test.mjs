import assert from 'node:assert/strict';
import {CareerMovement} from '../docs/src/engine/career-movement.js';
import {leagueTables} from '../docs/src/engine/league-catalog.js';
import {getContractStage} from '../docs/src/engine/control-period-policy.js';
import {npbFaStatus} from '../docs/src/engine/npb-fa-policy.js';

// D1 (PR #162, 2.3.6): before 2.3.4 the NPB1 season-end faElig also held the offer window (league change or 5th top
// season), and a KBO／CPBL signing from that season end read it. 2.3.4 kept NPB on its registration rule but also
// overwrote the value carried abroad. Native CareerMovement: the window reaches a KBO／CPBL signing from that same
// season end only; NPB itself, MLB routes, other years and other states are unchanged. No draw is added.
const {levels:LV,paths:PATHS}=leagueTables();
const contractStageFor=s=>org=>getContractStage({org,serviceYears:s.serviceTime?.[org]||0,faEligible:Boolean(s.faElig),npbState:org==='NPB'?s:undefined});
function setup(patch={},{overall=55,chance=()=>true}={}){
  const s={stage:'PRO',org:'NPB',lv:'NPB1',year:2040,age:28,pos:'IF',traits:{},svc:1,svcOrg:'KBO',npbYears:1,
    serviceTime:{NPB:0,MLB:0,KBO:1,CPBL:0},faElig:false,ct:{remainingYears:0},seasonFactor:1,lastD:2,
    lastSt:{PA:500,H:150,BB:50,HR:20,SB:5,RBI:80},teamYears:0,...patch};
  const calls=[],menus=[];let draws=0;let movement;let current=s;
  const stage=org=>contractStageFor(current)(org);
  const deps={getState:()=>current,LV,PATHS,careerSession:{},ovr:()=>overall,slgOf:()=>.5,teamNick:String,displayTrait:String,escapeHTML:String,
    contractStageFor:stage,serviceYearsFor:org=>s.serviceTime?.[org]||0,migrateSalaryV130State:()=>{},migrateSalaryV140State:()=>{},
    card:()=>{},board:()=>{},traitCard:()=>{},removeTrait:()=>{},applyPromotionSalary:()=>{},applyDemotionSalary:()=>{},
    crossOffers:o=>movement.crossOffers(o),faMarket:(o,d)=>movement.faMarket(o,d),currentMarketRating:()=>6,dpMult:()=>1,salaryFor:()=>10_000_000,markClubInitiatedRenewal:()=>calls.push(['control']),
    renewAndAdvance:(_m,_a,kind)=>calls.push(['renew',kind]),arbitrationFlow:()=>calls.push(['arbitration']),extensionOffer:()=>calls.push(['extension']),
    reportFlowOutcome:v=>calls.push(['outcome',v.kind]),ageGateJP:()=>1,fmtMoney:String,
    salaryCandidate:v=>({annualSalary:40_000_000,targetLevel:v.targetLevel,signingTerms:{signingBonus:0}}),
    listByOrg:org=>[{teamId:org+'-T',name:org+'球団'}],pickRecord:list=>{draws++;return list[0];},teamRec:id=>({teamId:id,name:id}),
    signTo:(org,lv,...rest)=>calls.push(['signTo',org,lv,rest[3],current.faElig,stage(org)]),
    choose:(title,opts)=>menus.push(opts),
    rng:{chance:p=>{draws++;return chance(p);},R:()=>{draws++;return .5;},ri:a=>{draws++;return a;}}};
  movement=new CareerMovement(deps);
  return {s,calls,menus,movement,draws:()=>draws,swap:next=>{current=next;}};
}
const pick=(menus,prefix)=>{const opt=menus.at(-1).find(x=>x.t.startsWith(prefix));assert.ok(opt,'option '+prefix+' in '+JSON.stringify(menus.at(-1).map(x=>x.t)));opt.f();};
const signed=calls=>calls.filter(c=>c[0]==='signTo');
let cases=0;

// Window by league change (back in NPB1 from KBO, svc 1): KBO／CPBL overseas offers sign as FA, like before 2.3.4.
for(const [org,prefix] of [['KBO','韓国プロ野球'],['CPBL','台湾プロ野球']]){
  const r=setup();r.movement.movement();
  assert.equal(r.s.faElig,false,'NPB season end keeps the NPB registration rule');
  const before=r.draws();pick(r.menus,prefix);
  assert.deepEqual(signed(r.calls),[['signTo',org,org+'1','OVERSEAS',true,'FA']]);
  assert.equal(r.draws(),before+1,'the carry adds no draw (only the existing contract-years ri)');cases++;
}
// Window by the 5th top season (svc 4 -> 5), no league change.
{const r=setup({svc:4,svcOrg:'NPB'});r.movement.movement();pick(r.menus,'韓国プロ野球');assert.deepEqual(signed(r.calls).map(c=>c.slice(4)),[[true,'FA']]);cases++;}
// No window (svc 1 -> 2, always NPB): the KBO signing stays CONTROL, as before 2.3.4.
{const r=setup({svc:1,svcOrg:'NPB'});r.movement.movement();pick(r.menus,'韓国プロ野球');assert.deepEqual(signed(r.calls).map(c=>c.slice(4)),[[false,'CONTROL']]);cases++;}
// Staying in NPB: faElig remains the NPB registration status; the window only opens the menu.
{const r=setup();r.movement.movement();pick(r.menus,'現在の球団に残留');assert.equal(r.s.faElig,npbFaStatus(r.s).domestic);assert.equal(r.s.faElig,false);
 assert.deepEqual(r.calls.filter(c=>c[0]==='renew'),[['renew','CONTROL']]);assert.equal(signed(r.calls).length,0);cases++;}
// Active contract (crossOffers path, no renewal due): the same window reaches the overseas offer.
{const r=setup({ct:{remainingYears:2}});r.movement.movement();pick(r.menus,'台湾プロ野球');assert.deepEqual(signed(r.calls).map(c=>c.slice(1,3).concat(c.slice(4))),[['CPBL','CPBL1',true,'FA']]);cases++;}
// Demotion from NPB1 with the CPBL1 offer (chance 70): the window reaches that signing too.
for(const svcOrg of ['KBO','NPB']){
  const r=setup({svcOrg,lastD:-7,lastSt:null},{overall:50});r.movement.movement();pick(r.menus,'台湾プロ野球からのオファー');
  assert.deepEqual(signed(r.calls).map(c=>c.slice(1,3).concat(c.slice(4))),[['CPBL','CPBL1',svcOrg==='KBO',svcOrg==='KBO'?'FA':'CONTROL']]);cases++;
}
// The carry is bound to the season end that computed it: another year or another state object does not receive it.
{const r=setup();r.movement.movement();const option=r.menus.at(-1).find(x=>x.t.startsWith('韓国プロ野球'));r.s.year++;option.f();assert.deepEqual(signed(r.calls).map(c=>c.slice(4)),[[false,'CONTROL']]);cases++;}
{const r=setup();r.movement.movement();const option=r.menus.at(-1).find(x=>x.t.startsWith('韓国プロ野球'));
 const other=structuredClone(r.s);r.swap(other);option.f();assert.deepEqual(signed(r.calls).map(c=>c.slice(4)),[[false,'CONTROL']]);assert.equal(r.s.faElig,false);cases++;}
// NPB2 source: no window (NPB1 only). Demotion to NPB_DEV with the CPBL1 offer signs CONTROL even after a league change.
{const r=setup({lv:'NPB2',svcOrg:'KBO',lastD:-7,lastSt:null},{overall:45});r.movement.movement();pick(r.menus,'台湾プロ野球からのオファー');
 assert.deepEqual(signed(r.calls).map(c=>c.slice(1,3).concat(c.slice(4))),[['CPBL','CPBL1',false,'CONTROL']]);cases++;}
// Overseas FA declared at the window year (exercise clears faElig), then the FA market: KBO／CPBL clubs sign as FA
// as before 2.3.4; NPB and MLB clubs do not receive the carry.
for(const [team,org,level,faElig,stage] of [['KBO-T','KBO','KBO1',true,'FA'],['CPBL-T','CPBL','CPBL1',true,'FA'],['NPB-T','NPB','NPB1',false,'CONTROL'],['MiLB-T','MiLB','MLB',false,'CONTROL']]){
  const r=setup({svc:9,svcOrg:'NPB',npbYears:9,serviceTime:{NPB:9,MLB:0,KBO:0,CPBL:0},npbFaSeasons:9,seed:'carry',marketInjury:'HEALTHY',salaryEvaluationHistory:[],role:'SS'},{overall:65});
  r.movement.movement();assert.equal(r.s.faElig,true,'9 registration seasons: domestic and overseas FA');
  pick(r.menus,'海外FAを宣言');assert.equal(r.s.faUsed,true);
  pick(r.menus,team+'（');
  assert.deepEqual(signed(r.calls).map(c=>[c[1],c[2],c[3],c[4]]),[[org,level,'FA',faElig]]);
  if(org!=='MiLB')assert.equal(signed(r.calls)[0][5],stage);cases++;
}
console.log(`PASS ${cases} native NPB1 window carry cases: KBO/CPBL overseas offers, active contract, demotion CPBL offer, overseas-FA market KBO/CPBL vs NPB/MLB, stay/no-window/other-year/other-state controls; no added draw`);
