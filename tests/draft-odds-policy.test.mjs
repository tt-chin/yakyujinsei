// UX-TELEGRAPH-01 (tasks/UX_TELEGRAPH_PLAN.md): the hints under the path and draft buttons.
// 1. draftOdds equals the nominated share of the 9 ri(-4,4) values when the real runDraftRule runs with each value.
// 2. Rendering the menus draws nothing; every hint is wrapped in <span data-telegraph> and avoids the words that test
//    button pickers and the fuzz retire check match.
// 3. The accept hint shows the signing terms the accept handler then uses: accept runs with a recording signTo and the
//    hint is rebuilt from the resulting state (level, salary, signing bonus / development stipend).
import assert from 'node:assert/strict';
import {AmateurCareer} from '../docs/src/engine/amateur-career.js';
import {draftOdds} from '../docs/src/engine/draft-odds-policy.js';

const LV={NPB2:{n:'NPB二軍'},NPB_DEV:{n:'NPB育成'},A1:{n:'1A'},R:{n:'ルーキーリーグ'}};
const fmtMoney=n=>n+'円';
function harness({overall,state={},scoreDraw=0,signTo}={}){
  const S={age:18,stage:'HS',stageYr:3,corpYears:0,indYears:0,entryRoute:'HS',year:2030,...state},menus=[],cards=[],draws=[],results=[];
  let first=true;
  const ri=(a,b)=>{draws.push(['ri',a,b]);if(first&&a===-4&&b===4){first=false;return scoreDraw;}return a;};
  const R=()=>{draws.push(['R']);return 0;};
  const career=new AmateurCareer({getState:()=>S,DATA:{universities:[{name:'U',tier:'B'}]},LV,ovr:()=>overall,fmtMoney,salaryFor:()=>0,
    listByOrg:()=>[{name:'Team',teamId:'T1'}],teamRec:()=>({name:'Team'}),signTo:signTo?(...args)=>signTo(S,...args):()=>{throw Error('signTo must not run on render');},
    choose:(title,opts)=>menus.push({title,opts}),card:(...args)=>cards.push(args),pickRecord:a=>{draws.push(['pick']);return a[0];},escapeHTML:String,
    salaryDecisionLink:()=>'',bindLatestSalaryDetailLink:()=>{},reportFlowOutcome:o=>results.push(o),setSchool:()=>{},setAmateur:()=>{},
    runDraft:(from,cb)=>career.runDraft(from,cb),rng:{R,ri}});
  return {S,career,menus,cards,draws,results};
}

// 1. Odds vs the real draft rule.
for(const age of [18,21,22,25])for(let overall=20;overall<=50;overall++){
  let nominated=0;
  for(let k=-4;k<=4;k++){
    const h=harness({overall,state:{age},scoreDraw:k});let result=null;
    h.career.runDraft(false,r=>{result=r;});
    if(h.menus.length){assert.equal(h.menus.at(-1).opts[0].t,'指名を受けて入団');nominated++;}
    else assert.equal(result,'fail',`not nominated: overall ${overall} age ${age} k ${k}`);
  }
  assert.equal(draftOdds({overall,age}),Math.round(nominated*100/9),`odds overall ${overall} age ${age}`);
}
assert.equal(draftOdds({overall:30,age:18}),67);assert.equal(draftOdds({overall:32,age:22}),0);assert.equal(draftOdds({overall:45,age:22}),100);

// 2. Menus: no draws on render, marked hints, picker-safe wording.
const wrapped=/^<span data-telegraph>([^<]+)<\/span>$/;
const unsafe=/NPBドラフト|入団|完了|次へ|確定|契約を結|オファーを受ける|プロ志望|指名を受け|現役引退|現役を引退|引退を選択|現役を退く|野球をやめる|引退記者会見|元に戻す|すべてリセット/;
const hints=(menu,expected)=>{
  const got=Object.fromEntries(menu.opts.map(o=>[o.t,o.s??null]));
  for(const [label,text] of Object.entries(expected)){
    const s=got[label];assert.ok(label in got,'missing '+label);
    if(text===null){assert.equal(s,null,label+' has no hint');continue;}
    const m=wrapped.exec(s);assert.ok(m,label+' hint is marked: '+s);assert.equal(m[1],text,label);assert.doesNotMatch(m[1],unsafe,label);
  }
  assert.equal(Object.keys(got).length,Object.keys(expected).length,'option count '+menu.title);
};
const UNI='大学で4年間プレー｜卒業時に再びドラフトへ',CORP='企業給与420万円〜900万円（能力次第）｜3年目終了後からドラフト再挑戦可',CORP_STAY='企業給与420万円〜900万円（能力次第）',IND='年俸は毎年の評価で決定｜毎年ドラフト再挑戦可',IND_STAY='年俸は毎年の評価で決定';
const odds=(overall,age)=>`指名確率 ${draftOdds({overall,age})}%（育成指名を含む）`;
{const h=harness({overall:55});h.career.pathChoiceHS();assert.deepEqual(h.draws,[]);
 const milb=h.menus[0].opts.find(o=>o.t==='米国プロ組織と契約する');assert.equal(milb.s,'MLB球団傘下の1Aから挑戦');
 hints({...h.menus[0],opts:h.menus[0].opts.filter(o=>o!==milb)},{'NPBドラフトへ':odds(55,18),'大学へ進学':UNI,'社会人野球へ':CORP,'独立リーグへ':IND});}
{const h=harness({overall:36});h.career.pathChoiceHS();assert.deepEqual(h.draws,[]);hints(h.menus[0],{'NPBドラフトへ':odds(36,18),'大学へ進学':UNI,'社会人野球へ':CORP,'独立リーグへ':IND});}
{const h=harness({overall:40,state:{age:22,stage:'U',stageYr:4}});h.career.pathChoiceU4();assert.deepEqual(h.draws,[]);hints(h.menus[0],{'NPBドラフトへ':odds(40,22),'社会人野球へ':CORP,'独立リーグへ':IND,'現役を退く':null});}
{const h=harness({overall:38,state:{age:21,stage:'CORP',corpYears:2}});h.career.seasonEndMovement();assert.deepEqual(h.draws,[]);assert.equal(h.S.corpYears,3);
 hints(h.menus[0],{'NPBドラフトへ再挑戦':odds(38,21),'社会人野球を続ける':CORP_STAY,'独立リーグへ移籍':IND,'現役を退く':null});}
{const h=harness({overall:38,state:{age:19,stage:'CORP',corpYears:0}});h.career.seasonEndMovement();assert.deepEqual(h.draws,[]);
 hints(h.menus[0],{'社会人野球を続ける':CORP_STAY,'独立リーグへ移籍':IND,'現役を退く':null});}
{const h=harness({overall:33,state:{age:20,stage:'IND',indYears:1}});h.career.seasonEndMovement();assert.deepEqual(h.draws,[]);
 hints(h.menus[0],{'NPBドラフトへ再挑戦':odds(33,20),'独立リーグに残留':IND_STAY,'社会人野球へ':CORP,'現役を退く':null});}
for(const [from,expected] of [['HS',{'大学へ進学':UNI,'社会人野球へ':CORP,'独立リーグへ':IND,'野球をやめる':null}],['CORP',{'社会人野球へ':CORP,'独立リーグへ':IND,'野球をやめる':null}]]){
  const h=harness({overall:30});h.career.draftFallback(from);assert.deepEqual(h.draws,[]);hints(h.menus[0],expected);}

// 3. Accept hint = signing terms (round 1 roster, round 2 roster, development), decline hint unchanged.
for(const [overall,expected] of [[62,'NPB二軍契約｜契約金80000000円｜新人年俸16000000円'],[57,'NPB二軍契約｜契約金50000000円｜新人年俸16000000円'],[49,'NPB二軍契約｜契約金25000000円｜新人年俸12000000円'],[38,'NPB育成契約｜育成支度金2900000円｜新人年俸3000000円']]){
  const signed=[];let result=null;
  const h=harness({overall,state:{age:22},signTo:(S,org,lv,teamId,years,mult,kind,opts)=>{signed.push({org,lv,teamId,years,kind,...opts});
    Object.assign(S,{stage:'PRO',org,lv,orgTeamId:teamId,currentSalary:opts.annualSalary,ct:{contractId:'C1',contractType:opts.contractType,signingPaymentStatus:'PENDING'}});}});
  h.career.runDraft(false,r=>{result=r;});
  const [accept,decline]=h.menus[0].opts;assert.equal(accept.t,'指名を受けて入団');assert.equal(wrapped.exec(accept.s)?.[1],expected,'overall '+overall);
  assert.equal(decline.s,'交渉権を放棄して別の進路へ');
  // Hint built after the draft draws only: score, team, bonus (development draws the discarded bonus too).
  assert.deepEqual(h.draws.map(d=>d[0]),overall===38?['ri','ri','pick','ri']:['ri','pick','ri']);
  const drawsBefore=h.draws.length;accept.f();
  assert.equal(result,'signed');assert.equal(h.draws.length,drawsBefore,'accept draws nothing');assert.equal(signed.length,1);
  const S=h.S,dev=overall===38;
  assert.deepEqual([signed[0].org,signed[0].years,signed[0].kind],['NPB',1,'NEW_CONTRACT']);
  assert.equal(`${LV[S.lv].n}契約｜${dev?'育成支度金'+fmtMoney(S.careerDevelopmentStipend):'契約金'+fmtMoney(S.careerSigningBonus)}｜新人年俸${fmtMoney(S.currentSalary)}`,expected,'hint = signed terms, overall '+overall);
  assert.equal(signed[0].annualSalary,S.currentSalary);assert.equal(S.draftRights.status,'SIGNED');
  const card=h.cards.at(-1).join(' ');assert.ok(card.includes(dev?'育成支度金'+fmtMoney(S.careerDevelopmentStipend):'契約金'+fmtMoney(S.careerSigningBonus))&&card.includes('新人年俸'+fmtMoney(S.currentSalary)),'card matches hint: '+card);
}
console.log('draft-odds-policy: PASS');
