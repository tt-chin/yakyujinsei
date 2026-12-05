import {formatAmateurResultLine} from './amateur-result-format.js';
import {reviewStatLine,careerRecordModel,levelLabel} from './career-record.js';
import {summaryColumns,yearlyColumns,keyColumns,formatStat} from './stat-columns.js';
import {incomeSummary} from './income-summary.js';
import {formatRehabStatus} from './condition-view-model.js';
import {tjGaugeCap,tjGaugeText} from './condition-view-model.js';
import {contractTypeLabel} from './contract-labels.js';
import {removedTraitLabel} from '../engine/trait-policy.js';
import {slgOf} from './stat-format.js';
import {buildEventHistory} from './career-event-history.js';
import {buildInternationalHistory} from './international-history.js';
import {currentJerseyNumber,canChangeJersey,yearlyJerseyLabel} from '../engine/jersey-policy.js';
import {EVENT_CATALOG} from '../data/event-cards-jp.js';
import {injuryRiskCondition,injuryRiskHeader} from './injury-risk-view-model.js';

// Read-only player/career view models for navigation, the desktop overview (OOP plan §2g) and the scoreboard (§2ff).
// The career state is read on every call through getState, so a new career (S reassigned) is seen at once.
// Method bodies are the former game.js build*ViewModel and boardModel bodies; game.js helpers and labels are injected.
// statLine is the former game.js statLine body (OOP plan §2rr); slgOf comes from stat-format.js.
// UI-STAT-LAYOUT-01 C1 summary: latest season row with stats and the current level's total (statsByLevel[S.lv]).
// null outside PRO: HS/U/CORP/IND seasons run amateurSeason and never add to statsByLevel. A PRO level without a total
// (e.g. just promoted) shows — in every cell (§8-4).
// UI-STAT-LAYOUT-01 年度別: per-season stat cells for PRO rows that played (st with G>0); amateur and full-rest rows keep their line (D8).
export const yearlyStats=(row,isPitcher)=>row.st&&typeof row.st==='object'&&row.st.G>0?Object.freeze({cells:summaryCells(yearlyColumns(isPitcher),row.st),keyCells:summaryCells(keyColumns(isPitcher),row.st)}):null;
const summaryCells=(cols,st)=>Object.freeze(cols.map(({key,label})=>Object.freeze({key,label,value:st?formatStat(key,st):'—'})));
function statSummaryModel(S){
  const level=S.stage==='PRO'?levelLabel(S.lv):null;if(!level)return null;
  const isPitcher=S.pos==='P',cols=summaryColumns(isPitcher);
  const row=(Array.isArray(S.log)?S.log:[]).findLast(entry=>entry?.st&&typeof entry.st==='object');
  const latest=row?Object.freeze({label:`${row.y}年 ${row.tm}`,fullRest:row.st.G>0?null:(row.line||''),cells:summaryCells(cols,row.st)}):null;
  const total=S.statsByLevel?.[S.lv];
  return Object.freeze({isPitcher,latest,total:Object.freeze({label:level+'通算',cells:summaryCells(cols,total&&typeof total==='object'?total:null)})});
}

export class CareerPresenter {
  #getState;#deps;
  constructor({getState,labels:{ABL,POS_AB,POSN,DPN},TEAM_COLOR,fmtMoney,fmtIP,displayTrait,teamNick,roleN,playerType,ovr,tjCap=()=>tjGaugeCap(getState())}){
    this.#getState=getState;this.#deps={ABL,POS_AB,POSN,DPN,TEAM_COLOR,fmtMoney,fmtIP,displayTrait,teamNick,roleN,playerType,ovr,tjCap};
  }
  record(){return careerRecordModel(this.#getState(),{formatIP:this.#deps.fmtIP});}
  #rehabStatusText(){const S=this.#getState();return formatRehabStatus(S);}
  ability(){const S=this.#getState(),{ABL,POS_AB,POSN}=this.#deps;const condition=[{label:'シーズン稼働率',value:`${Math.round((S.seasonFactor??1)*100)}%`},injuryRiskCondition(S),{label:'次回故障リスク加算',value:`${S.injNext||0}%`},{label:'今季一時故障リスク加算',value:`${S.tmpInj||0}%`},{label:'大きな故障（通算）',value:`${S.bigInj||0}回`},{label:'リハビリ',value:this.#rehabStatusText()}];if(S.pos==='P')condition.push({label:'TJゲージ',value:tjGaugeText(S,this.#deps.tjCap())},{label:'トミー・ジョン手術（通算）',value:`${S.tjCount||0}回`});return Object.freeze({positionLabel:POSN[S.pos],abilities:POS_AB[S.pos].map(key=>Object.freeze({key,label:ABL[key],current:S.ab[key]||0,potential:S.pot?.[key]??62})),condition:condition.map(item=>Object.freeze(item))});}
  traits(){const S=this.#getState(),{displayTrait,teamNick}=this.#deps;return Object.freeze({active:Object.entries(S.traits||{}).filter(([,enabled])=>enabled).map(([key])=>displayTrait(key)),removed:(S.removed||[]).map(item=>removedTraitLabel(item,S,teamNick))});}
  board(phase){const S=this.#getState(),{DPN,POSN,TEAM_COLOR,roleN,playerType,ovr}=this.#deps;
    const type=playerType(),headerType=type==='発展途上型'?'':'·'+type;
    const nameHtml=`${S.name}<small>${S.dpos?DPN[S.dpos]:POSN[S.pos]}${S.role?'·'+roleN(S.role):''}${headerType}${S.traits.genius?' ★':''}</small>`;
    let t;
    if(S.stage==='HS')t=S.team+'（高'+['一','二','三'][S.stageYr-1]+'）';
    else if(S.stage==='U')t=S.team+'（大'+['一','二','三','四'][S.stageYr-1]+'）';
    else if((S.stage==='CORP'||S.stage==='IND'))t=S.team+'（アマチュア）';
    else t=S.teamName();
    let teamHtml;
    { const tc = (S.orgTeamId && TEAM_COLOR[S.orgTeamId]) || 'var(--amber)';
      /* 白色か判定し、白背景に白文字となるのを防ぐ。 */
      const isWhite = (tc.toLowerCase() === '#ffffff' || tc.toLowerCase() === '#fff');
      
      /* プロ入り済みで球団色が設定されている場合、白背景ラベルを適用。 */
      const isProColored = (S.stage === 'PRO' && TEAM_COLOR[S.orgTeamId]);
      /* 見た目は base.css の .team-name／.team-badge／.team-badge-dot。白色球団は is-white で黒字・灰色の点。 */
      const white = isWhite ? ' is-white' : '';
      const color = isWhite ? '' : ` style="--team-color:${tc}"`;
      
      const dot = isProColored ? `<span class="team-badge-dot${white}"${color}></span>` : '';
      
      teamHtml = dot + (isProColored ? `<span class="team-name team-badge${white}"${color}>${t}</span>` : `<span class="team-name">${t}</span>`); }
    const age=S.age, year=S.year;
    const ovrValue=ovr(), clearTj=S.pos==='P', salaryText=Math.round((S.currentSalary||0)/10000).toLocaleString();
    const jersey=currentJerseyNumber(S),numberText=jersey===null?'':`#${jersey}`,numberChangeEnabled=canChangeJersey(S);
    return {nameHtml,teamHtml,age,year,ovr:ovrValue,clearTj,salaryText,phase,isAmateur:S.stage!=='PRO',injuryRiskText:injuryRiskHeader(S),isPitcher:S.pos==='P',tjGaugeText:S.pos==='P'?tjGaugeText(S,this.#deps.tjCap()):null,numberText,numberChangeEnabled};
  }
  statLine(st){const S=this.#getState(),{fmtIP,roleN}=this.#deps;
    if(S.pos==='P'){ const role=roleN(S.role); const relief=(S.role==='CL'&&st.SV)?`｜${st.SV}セーブ`:(S.role==='MR'&&st.HLD)?`｜${st.HLD}ホールド`:''; return `出場 ${st.G}｜投球回 ${fmtIP(st.IP)}｜${st.W}勝${st.L}敗${relief}｜奪三振 ${st.SO}｜四球 ${st.BB||0}｜ERA ${st.era.toFixed(2)}｜WHIP ${(st.WHIP||0).toFixed(2)}`; }
    const obpN=st.PA>0?(st.H+st.BB)/st.PA:0;
    const slgN=slgOf(st);
    const obp=st.PA>0?obpN.toFixed(3).replace(/^0/,''):'-';
    const slg=st.AB>0?slgN.toFixed(3).replace(/^0/,''):'-';
    const ops=st.AB>0?(obpN+slgN).toFixed(3).replace(/^0/,''):'-';
    return `出場 ${st.G}｜打席 ${st.PA}｜打率 ${st.avg.toFixed(3).replace(/^0/,'')}｜出塁率 ${obp}｜長打率 ${slg}｜OPS ${ops}｜安打 ${st.H}｜本塁打 ${st.HR}｜打点 ${st.RBI}｜四球 ${st.BB}｜盗塁 ${st.SB}${st.DEF!==undefined?`｜守備 ${st.DEF>0?'+':''}${st.DEF}`:''}`;
  }
  player(){return Object.freeze({ability:this.ability(),traits:this.traits(),statSummary:this.statSummary()});}
  statSummary(){return statSummaryModel(this.#getState());}
  career(){const S=this.#getState(),{fmtMoney}=this.#deps,isPitcher=S.pos==='P';const yearly=(S.log||[]).map(row=>Object.freeze({year:row.y,age:row.age,team:row.tm+yearlyJerseyLabel(row,S.jerseyHistory),summary:row.st?(row.line||''):formatAmateurResultLine(row.line),stats:yearlyStats(row,isPitcher),injured:!!row.inj}));const ct=S.ct||null,contractDescription=ct?`${ct.startYear||S.year}～${ct.endYear||S.year}年　${contractTypeLabel(ct.contractType)}`:'契約なし';const schedule=Array.isArray(ct?.annualSchedule)&&ct.annualSchedule.length?ct.annualSchedule.map(row=>`${row.year}年 ${fmtMoney(row.amount||0)}${row.paid?'（支払済み）':''}`):['—'];const history=(S.salaryDecisionHistory||[]).map(row=>`${row.salaryYear||row.decisionYear||'—'}年 ${fmtMoney(row.finalSalary||0)}`);return Object.freeze({stats:this.record(),achievements:[...(S.honors||[])],contract:Object.freeze({description:contractDescription,remainingYears:ct?`${ct.remainingYears||0}年`:'—',guaranteedTotal:ct?fmtMoney(ct.guaranteedTotal||0):'—',schedule,currentSalary:fmtMoney(S.currentSalary||0),signingBonus:fmtMoney(S.careerSigningBonus||0),developmentStipend:fmtMoney(S.careerDevelopmentStipend||0),postingFee:ct?.postingFee>0?fmtMoney(ct.postingFee)+'（球団への支払い・生涯収入対象外）':undefined,outsideIncome:fmtMoney(S.careerOutsideIncome||0),yearOutsideIncome:fmtMoney(S.yearOutsideIncome||0),corpIncome:fmtMoney(S.corpIncome||0),incomeLedger:(S.incomeLedger||[]).map(row=>row.year+'年 '+fmtMoney(row.amountYen)),careerEarnings:fmtMoney(S.careerEarnings||0),incomeRows:Object.freeze(incomeSummary(S).map(row=>Object.freeze({key:row.key,label:row.label,value:fmtMoney(row.amount)}))),history}),yearly,yearlyColumns:yearlyColumns(isPitcher),events:buildEventHistory(S,yearly,{events:EVENT_CATALOG.events,abilityLabels:this.#deps.ABL,fmtMoney}),international:buildInternationalHistory(S)});}
}
