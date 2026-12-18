import assert from 'node:assert/strict';
import {expandBoard} from './support/board-collapse.mjs';
import {harness} from './support/stage6-browser.mjs';
import {injectOverlayHook} from './support/overlay-hook.mjs';

const hook=`
let npbUiOutcomes=[];
reportFlowOutcome=value=>npbUiOutcomes.push(value);
window.__npbUi={
 fixture:async v=>{
  actClear();S={rngState:0};seedInit(SEED);S=newState('登録検証',v.pos);
  const {initialNpbRegistration}=await import('./npb-fa-policy.js');
  Object.assign(S,{stage:'PRO',org:'NPB',lv:'NPB1',orgTeamId:listByOrg('NPB')[0].teamId,year:2040,age:30,role:v.pos==='P'?'MR':null,dpos:v.pos==='IF'?'SS':null,seasonFactor:1,lastD:3,marketInjury:'HEALTHY',currentSalary:20000000,faUsed:!!v.used,faElig:true,faType:v.used?'OVERSEAS':null});
  S.npbRegistration={...initialNpbRegistration(),lifetimeDays:v.total*145,sinceExerciseDays:(v.used?v.progress:v.total)*145,hasExercised:!!v.used};
  S.serviceTime.NPB=v.total;S.npbFaSeasons=v.used?v.progress:v.total;
  S.ct=createContract({contractId:'NPB-UI',org:'NPB',teamId:S.orgTeamId,signedYear:2039,startYear:2040,years:1,annualSalary:S.currentSalary});S.ct=markSalaryPaid(S.ct,2040).contract;
  for(const k of POS_AB[S.pos])S.ab[k]=40;
  S.traits.genius=true;npbUiOutcomes=[];board(2);
 },
 open:()=>careerMovement.faFlow(40),
 probe:()=>({state:JSON.parse(JSON.stringify(S)),draws:window.__stage6.get().rng,outcomes:npbUiOutcomes,stage:contractStageFor('NPB'),type:playerType()}),
 candidate:()=>salaryCandidate({targetLevel:'MLB',transferType:'TRANSFER'}).postingEligible,
 board:()=>board(2)
};`;
const h=await harness('npb-fa-registration');
try{
 for(const pos of ['P','IF'])for(const width of [390,844,1280])await h.test(pos+'-'+width,{pos,width},async()=>{
  const p=await h.page(width,pos,'npb-registration-'+pos,{beforeLoad:async page=>{
   await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({body:'',contentType:'text/css'}));
   await page.route('**/src/engine/game.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:injectOverlayHook(await response.text(),hook)});});
  }});
  try{
   if(width===844)await p.setViewportSize({width:844,height:390});
   const fixture=async value=>p.evaluate(v=>window.__npbUi.fixture(v),{pos,...value});
   const probe=()=>p.evaluate(()=>window.__npbUi.probe());
   for(const used of [false,true]){
    await fixture({used,total:used?12:8,progress:4});
    await expandBoard(p);
    const header=await p.locator('#bd-name').innerText();assert.ok(!header.includes('発展途上型'));assert.ok(header.includes('★'));assert.ok(!/[·・]\s*★/.test(header));
    const before=await probe();assert.equal(before.type,'発展途上型');assert.equal(before.stage,'FA');
    await p.evaluate(()=>window.__npbUi.open());
    await p.getByRole('button',{name:'国内FAを宣言',exact:true}).waitFor();
    const text=await p.locator('#act').innerText();assert.ok(text.includes('通算登録'+(used?12:8)+'シーズン'));
    if(used)assert.ok(text.includes('前回行使後：4シーズン'));
    assert.equal(await p.evaluate(()=>window.__npbUi.candidate()),!used,'posting eligibility shares current overseas FA rights');
    assert.equal(await p.getByRole('button',{name:'海外FAを宣言',exact:true}).count(),used?1:0);
    const shown=await probe();assert.deepEqual(shown.state,before.state,'FA heading does not mutate S');assert.deepEqual(shown.draws,before.draws,'FA heading consumes no RNG');
    await p.getByRole('button',{name:'国内FAを宣言',exact:true}).click();
    const declared=await probe();assert.equal(declared.state.npbRegistration.sinceExerciseDays,0);
    await p.getByRole('button',{name:'FA宣言を取り消して戻る',exact:true}).click();
    const cancelled=await probe();assert.deepEqual(cancelled.state.npbRegistration,before.state.npbRegistration);assert.equal(cancelled.stage,'FA');
    assert.deepEqual(cancelled.draws,declared.draws,'cancel does not reroll');
    const read=await probe();await p.evaluate(()=>window.__npbUi.board());assert.deepEqual(await probe(),read,'header repaint is read-only');
    const button=p.getByRole('button',{name:'国内FAを宣言',exact:true});await button.scrollIntoViewIfNeeded();
    assert.equal(await button.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;}),true,'declaration button is clickable');
   }
   for(const progress of [1,3]){await fixture({used:true,total:8+progress,progress});assert.equal((await probe()).stage,'CONTROL');assert.equal(await p.evaluate(()=>window.__npbUi.candidate()),true,'stale overseas type cannot bypass reacquisition');await p.evaluate(()=>window.__npbUi.open());assert.equal(await p.getByRole('button',{name:/^(国内|海外)FAを宣言$/}).count(),0);}
  }finally{await p.close();}
 });
}finally{const result=await h.finish();if(result.fail||result.errors.length)process.exitCode=1;}
