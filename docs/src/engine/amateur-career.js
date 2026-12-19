// Amateur career path and domestic tournament seasons (OOP plan §2y).
// The career state is read through getState; DATA and LV are passed by reference because the overlay only changes them in
// place. setSchool and setAmateur are implemented here (setSchoolRule/setAmateurRule, phase 42 §2tt; bodies are the former
// game.js ones), but internal callers reach them through the injected game.js names as late-binding lambdas, like runDraft,
// so E2E hooks calling the game.js names and spies on the deps keep working; reportFlowOutcome stays the only exit to the year flow. Bodies are the former game.js
// ones; the deferred choose options that touch S read getState() live. runDraft stays a late-binding name so internal
// callers keep passing through game.js; the implementation is runDraftRule.
import { acceptDraftSelection, declineDraftSelection, draftSigningTerms, isDraftFallbackResult } from './draft-signing-policy.js';
import { NPB_BONUS_RANGES, createSigningBonusTerms } from './signing-bonus-policy.js';
import { draftOdds } from './draft-odds-policy.js';
import { schoolCompetitionBonus } from './school-policy.js';
import { TRAIT_TEXT, highSchoolChampionCount } from './trait-policy.js';
import { beginEventSeason, consumeEventSeason } from './event-state-policy.js';
import { canPlayHighSchoolFall, canPlaySenbatsu, nextSenbatsuEligibleYear, qualificationResult, qualifiesForChampionship, qualifiesForCorporateJapan, qualifiesForUniversityJingu, tournamentResult } from './domestic-tournament-policy.js';

export class AmateurCareer {
  #rules;
  constructor(deps){this.#rules=amateurCareerRules(deps);}
  enterDraftPath(from){this.#rules.enterDraftPath(from);}
  draftFallback(from){this.#rules.draftFallback(from);}
  runDraft(fromSchool,cb){this.#rules.runDraftRule(fromSchool,cb);}
  setSchool(kind){this.#rules.setSchoolRule(kind);}
  setAmateur(stage){this.#rules.setAmateurRule(stage);}
  pathChoiceHS(){this.#rules.pathChoiceHS();}
  pathChoiceU4(){this.#rules.pathChoiceU4();}
  amateurSeason(){this.#rules.amateurSeason();}
  seasonEndMovement(){return this.#rules.seasonEndMovement();}
}

function amateurCareerRules({getState,DATA,LV,ovr,fmtMoney,salaryFor,listByOrg,teamRec,signTo,choose,card,traitCard,displayTrait,setSchool,setAmateur,runDraft,pickRecord,escapeHTML,salaryDecisionLink,bindLatestSalaryDetailLink,reportFlowOutcome,nextStep,maybeIntl,recordIndependentSalaryEvaluation,rng:{R,ri}}){
  /* UX-TELEGRAPH-01: hints under the path and draft buttons. They only read values already decided before the buttons
     render (no RNG, no state writes). data-telegraph lets the historical comparisons drop them on both sides
     (tests/support/telegraph-projection.mjs). */
  const telegraph=text=>`<span data-telegraph>${text}</span>`;
  const draftHint=()=>telegraph(`指名確率 ${draftOdds({overall:ovr(),age:getState().age})}%（育成指名を含む）`);
  const CORP_SALARY='企業給与420万円〜900万円（能力次第）',IND_SALARY='年俸は毎年の評価で決定';
  const UNIVERSITY_HINT=telegraph('大学で4年間プレー｜卒業時に再びドラフトへ'),CORP_HINT=telegraph(CORP_SALARY+'｜3年目終了後からドラフト再挑戦可'),CORP_STAY_HINT=telegraph(CORP_SALARY),IND_HINT=telegraph(IND_SALARY+'｜毎年ドラフト再挑戦可'),IND_STAY_HINT=telegraph(IND_SALARY);
  const signingHint=(type,round,bonus)=>{const terms=draftSigningTerms(type,round),pay=createSigningBonusTerms({route:'NPB_DRAFT',draftType:type,bonus});return telegraph(`${LV[terms.level].n}契約｜${type==='DEVELOPMENT'?'育成支度金'+fmtMoney(pay.developmentStipend):'契約金'+fmtMoney(pay.signingBonus)}｜新人年俸${fmtMoney(terms.rookieSalary)}`);};
  function setSchoolRule(kind){const S=getState();const a=kind==='U'?DATA.universities:DATA.highSchools,r=pickRecord(a);S.schoolId=r.schoolId;S.schoolTier=r.tier;S.team=r.name;S.lv=kind;S.org='AMATEUR';}
  function setAmateurRule(stage){const S=getState();S.stage=stage;S.stageYr=0;S.lv=stage;S.org=stage;S.orgTeamId=pickRecord(listByOrg(stage)).teamId;S.team=teamRec(S.orgTeamId).name;if(stage==='CORP')S.corpYears=0;else S.indYears=0;}
  function enterDraftPath(from){runDraft(false,result=>{if(result==='signed'){reportFlowOutcome({kind:'AMATEUR_DRAFTED'});return;}if(isDraftFallbackResult(result)){draftFallback(from);return;}throw new Error('UNKNOWN_DRAFT_RESULT:'+result);});}
  function draftFallback(from){const opts=[];if(from==='HS')opts.push({t:'大学へ進学',main:true,s:UNIVERSITY_HINT,f:()=>{const S=getState();S.stage='U';S.stageYr=0;setSchool('U');reportFlowOutcome({kind:'AMATEUR_ENTER_UNIVERSITY'});}});opts.push({t:'社会人野球へ',s:CORP_HINT,f:()=>{setAmateur('CORP');reportFlowOutcome({kind:'AMATEUR_JOIN_CORP'});}},{t:'独立リーグへ',s:IND_HINT,f:()=>{setAmateur('IND');reportFlowOutcome({kind:'AMATEUR_JOIN_IND'});}},{t:'野球をやめる',warn:true,f:()=>reportFlowOutcome({kind:'AMATEUR_RETIRED',reason:'ドラフト指名漏れを機に現役を退いた。'})});choose('指名漏れ、その後',opts);}
  function runDraftRule(fromSchool,cb){const S=getState();const o=ovr(),score=o+Math.max(0,22-S.age)*2+ri(-4,4);let rd=0,type='ROSTER';if(score>=60)rd=1;else if(score>=55)rd=2;else if(score>=50)rd=3;else if(score>=46)rd=4;else if(score>=42)rd=ri(5,6);else if(score>=37){rd=ri(1,3);type='DEVELOPMENT';}
    if(!rd){card('bad','NPBドラフト指名漏れ',`最後まで名前は呼ばれなかった（総合${o}）。`);cb('fail');return;}
    const rec=pickRecord(listByOrg('NPB')),bonus=type==='DEVELOPMENT'?(ri(200,500),0):ri(...NPB_BONUS_RANGES[rd-1])*10000,lv=type==='DEVELOPMENT'?'NPB_DEV':'NPB2';S.draftRights={teamId:rec.teamId,round:rd,type,deadline:S.year+'-03-31',status:'NEGOTIATING'};
    const accept=()=>{const S=getState();const terms=draftSigningTerms(type,rd),signingTerms=createSigningBonusTerms({route:'NPB_DRAFT',draftType:type,bonus}),result=acceptDraftSelection({state:S,type,round:rd,teamId:rec.teamId,bonus,sign:()=>signTo('NPB',lv,rec.teamId,1,1,'NEW_CONTRACT',{annualSalary:terms.rookieSalary,contractType:terms.contractType,signingBonus:bonus,signingTerms,startYear:S.year+1})});card('gold','NPBドラフト',`${escapeHTML(rec.name)}から${type==='DEVELOPMENT'?'育成':''}${rd}巡目指名。${type==='DEVELOPMENT'?'育成支度金'+fmtMoney(signingTerms.developmentStipend):'契約金'+fmtMoney(bonus)}。新人年俸${fmtMoney(terms.rookieSalary)}。 ${salaryDecisionLink()}`);bindLatestSalaryDetailLink();cb(result);};
    choose(`NPBドラフト会議・${escapeHTML(rec.name)}が${type==='DEVELOPMENT'?'育成':''}${rd}巡目で指名`,[{t:'指名を受けて入団',main:true,s:signingHint(type,rd,bonus),f:accept},{t:'指名を拒否する',warn:true,s:'交渉権を放棄して別の進路へ',f:()=>cb(declineDraftSelection(getState()))}]);
  }

  function pathChoiceHS(){
    const o=ovr(),opts=[
      {t:'NPBドラフトへ',main:true,s:draftHint(),f:()=>enterDraftPath('HS')},
      {t:'大学へ進学',s:UNIVERSITY_HINT,f:()=>{const S=getState();S.stage='U';S.stageYr=0;setSchool('U');reportFlowOutcome({kind:'AMATEUR_ENTER_UNIVERSITY'});}},
      {t:'社会人野球へ',s:CORP_HINT,f:()=>{setAmateur('CORP');reportFlowOutcome({kind:'AMATEUR_JOIN_CORP'});}},
      {t:'独立リーグへ',s:IND_HINT,f:()=>{setAmateur('IND');reportFlowOutcome({kind:'AMATEUR_JOIN_IND'});}}
    ];
    if(o>=50){
      const lv=o>=54?'A1':'R';
      opts.push({t:'米国プロ組織と契約する',s:`MLB球団傘下の${LV[lv].n}から挑戦`,f:()=>{
        const pool=listByOrg('MiLB').slice(),offers=[];
        const count=ri(2,3);
        while(offers.length<count&&pool.length)offers.push(pool.splice(Math.floor(R()*pool.length),1)[0]);
        choose('MiLB国際契約オファー',offers.map(rec=>({
          t:`${rec.name}（${LV[lv].n}）`,
          s:`高校卒業後、米国の育成組織からスタート｜年俸${fmtMoney(salaryFor(lv,0))}｜契約金${fmtMoney(createSigningBonusTerms({route:'INTERNATIONAL_AMATEUR',overall:o}).signingBonus)}`,
          f:()=>{signTo('MiLB',lv,rec.teamId,ri(3,4),1,'NEW_CONTRACT',{contractType:'ROOKIE'});reportFlowOutcome({kind:'AMATEUR_SIGNED_MILB'});}
        })));
      }});
    }
    choose(`高校卒業・総合能力${o}――人生最初の分岐点`,opts);
  }
  function pathChoiceU4(){choose(`大学卒業・総合能力${ovr()}`,[{t:'NPBドラフトへ',main:true,s:draftHint(),f:()=>enterDraftPath('U')},{t:'社会人野球へ',s:CORP_HINT,f:()=>{setAmateur('CORP');reportFlowOutcome({kind:'AMATEUR_JOIN_CORP'});}},{t:'独立リーグへ',s:IND_HINT,f:()=>{setAmateur('IND');reportFlowOutcome({kind:'AMATEUR_JOIN_IND'});}},{t:'現役を退く',warn:true,f:()=>reportFlowOutcome({kind:'AMATEUR_RETIRED',reason:'大学卒業を機に現役を退いた。'})}]);}

  function cupOnce(key,name,klass,{pointMode='STANDARD'}={}){
    const S=getState();
    const doneKey=key+':'+S.year;if(S.domesticCompletedKeys[doneKey])return null;
    const bonus=schoolCompetitionBonus(S.stage,S.schoolTier),overall=ovr(),power=overall+beginEventSeason(S).form+bonus+ri(-8,8),national=klass.startsWith('NATIONAL');
    const result=tournamentResult({power,national,overall,pointMode});
    S.pool+=result.points;S.domesticCompletedKeys[doneKey]=true;
    S.domesticTournamentLog.push({year:S.year,key,result:result.result,deemedGames:result.deemedGames,points:result.points,amaD:result.amaD,injury:false});
    if(result.isChampion)S.honors.push(`${S.year} ${name}優勝`);
    if(S.stage==='HS'&&!S.traits.miraclegen&&highSchoolChampionCount(S)>=4)traitCard('miraclegen',displayTrait('miraclegen'),TRAIT_TEXT.miraclegen);
    return {...result,key,html:`${name}：<b class="hl">${result.result}</b>（能力点+${result.points}）`};
  }
  function qualifierOnce(key,name){
    const S=getState();
    const doneKey=key+':'+S.year;if(S.domesticCompletedKeys[doneKey])return null;
    const bonus=schoolCompetitionBonus(S.stage,S.schoolTier),result=qualificationResult(ovr()+beginEventSeason(S).form+bonus+ri(-8,8));
    S.domesticCompletedKeys[doneKey]=true;
    S.domesticTournamentLog.push({year:S.year,key,result:result.result,deemedGames:result.deemedGames,points:0,amaD:0,injury:false});
    return {...result,html:`${name}：<b class="hl">${result.result}</b>（能力点なし）`};
  }
  function amateurSeason(){const S=getState();beginEventSeason(S);if(S.seasonFactor===0){consumeEventSeason(S);card('bad','','今季はリハビリに専念した。');S.log.push({y:S.year,age:S.age,tm:S.team,line:'全休',inj:true});nextStep();return;}const results=[];
    const add=result=>{if(result)results.push(result);return result;};
    if(S.stage==='HS'){
      if(canPlaySenbatsu(S.stageYr,S.senbatsuEligibleYear,S.year)){add(cupOnce('HS_SENBATSU','選抜高校野球大会','NATIONAL6'));S.senbatsuEligibleYear=null;}
      const summer=add(cupOnce('HS_SUMMER_LOCAL','夏の地方大会','LOCAL'));
      if(qualifiesForChampionship(summer))add(cupOnce('HS_KOSHIEN','全国高校野球選手権大会','NATIONAL6'));
      if(canPlayHighSchoolFall(S.stageYr)){const fall=add(cupOnce('HS_FALL','秋季地区大会','LOCAL'));S.senbatsuEligibleYear=nextSenbatsuEligibleYear(fall,S.year);}
    }else if(S.stage==='U'){
      const spring=add(cupOnce('U_SPRING','春季リーグ戦','LEAGUE10',{pointMode:'UNIVERSITY'}));
      if(qualifiesForChampionship(spring))add(cupOnce('U_CHAMP','全日本大学野球選手権大会','NATIONAL5',{pointMode:'UNIVERSITY'}));
      const autumn=add(cupOnce('U_AUTUMN','秋季リーグ戦','LEAGUE10',{pointMode:'UNIVERSITY'}));
      if(qualifiesForChampionship(autumn)){
        const university=DATA.universities.find(record=>record.schoolId===S.schoolId),route=university?.jinguRoute;
        if(qualifiesForUniversityJingu(autumn,route,null))add(cupOnce('U_JINGU','明治神宮大会・大学の部','NATIONAL4',{pointMode:'UNIVERSITY'}));
        else if(route==='PLAYOFF'){const qualifier=add(qualifierOnce('U_JINGU_QUAL','明治神宮大会地区代表決定戦'));if(qualifiesForUniversityJingu(autumn,route,qualifier))add(cupOnce('U_JINGU','明治神宮大会・大学の部','NATIONAL4',{pointMode:'UNIVERSITY'}));}
      }
    }else if(S.stage==='CORP'){
      const jaba=add(cupOnce('JABA_REGIONAL','JABA地区大会','NATIONAL5'));
      const cityQualifier=add(qualifierOnce('CORP_CITY_QUAL','都市対抗地区予選'));
      const city=cityQualifier?.isQualified?add(cupOnce('CORP_CITY','都市対抗野球大会','NATIONAL5')):null;
      let japanQualified=qualifiesForCorporateJapan(jaba,city,null);
      if(!japanQualified){const japanQualifier=add(qualifierOnce('CORP_JAPAN_QUAL','日本選手権地区最終予選'));japanQualified=qualifiesForCorporateJapan(jaba,city,japanQualifier);}
      if(japanQualified)add(cupOnce('CORP_JAPAN','社会人野球日本選手権大会','NATIONAL5'));
    }else{
      const regular=add(cupOnce('IND_REGULAR','独立リーグ公式戦','LEAGUE70'));
      if(qualifiesForChampionship(regular))add(cupOnce('IND_CHAMP','グランドチャンピオンシップ','NATIONAL5'));
    }
    if(S.stage==='IND')recordIndependentSalaryEvaluation(results);
    consumeEventSeason(S);
    const rows=results.map(result=>result.html);S.log.push({y:S.year,age:S.age,tm:S.team,line:rows.map(x=>x.replace(/<[^>]+>/g,'')).join('、'),inj:false});card('','国内大会',rows.join('<br>'));maybeIntl(()=>nextStep());}
  function seasonEndMovement(){const S=getState();if(S.stage==='HS'){if(S.stageYr<3)reportFlowOutcome({kind:'AMATEUR_STAY'});else pathChoiceHS();return true;}if(S.stage==='U'){if(S.stageYr<4)reportFlowOutcome({kind:'AMATEUR_STAY'});else pathChoiceU4();return true;}if(S.stage==='CORP'){S.corpYears++;const eligible=(S.entryRoute==='HS'?S.corpYears>=3:S.corpYears>=2);const opts=[{t:'社会人野球を続ける',main:true,s:CORP_STAY_HINT,f:()=>reportFlowOutcome({kind:'AMATEUR_STAY'})},{t:'独立リーグへ移籍',s:IND_HINT,f:()=>{setAmateur('IND');reportFlowOutcome({kind:'AMATEUR_JOIN_IND'});}},{t:'現役を退く',warn:true,f:()=>reportFlowOutcome({kind:'AMATEUR_RETIRED',reason:'社会人野球で現役生活を終えた。'})}];if(eligible)opts.unshift({t:'NPBドラフトへ再挑戦',main:true,s:draftHint(),f:()=>enterDraftPath('CORP')});choose('社会人シーズン終了',opts);return true;}if(S.stage==='IND'){S.indYears++;choose('独立リーグシーズン終了',[{t:'NPBドラフトへ再挑戦',main:true,s:draftHint(),f:()=>enterDraftPath('IND')},{t:'独立リーグに残留',s:IND_STAY_HINT,f:()=>reportFlowOutcome({kind:'AMATEUR_STAY'})},{t:'社会人野球へ',s:CORP_HINT,f:()=>{setAmateur('CORP');reportFlowOutcome({kind:'AMATEUR_JOIN_CORP'});}},{t:'現役を退く',warn:true,f:()=>reportFlowOutcome({kind:'AMATEUR_RETIRED',reason:'独立リーグで現役生活を終えた。'})}]);return true;}return false;}
  return {enterDraftPath,draftFallback,runDraftRule,setSchoolRule,setAmateurRule,pathChoiceHS,pathChoiceU4,amateurSeason,seasonEndMovement};
}
