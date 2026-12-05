// UI-STAT-LAYOUT-01 batch 2 (tasks/STAT_LAYOUT_BATCH2_PLAN.md E1/E3-E6/E8): the retirement screen's stat tables.
// Read-only: builds HTML strings / view models from the retired state and never writes S or draws RNG, so endGame's
// RNG order is untouched (proved by tests/stat-layout-retirement-e2e.mjs against the pre-change module).
import {totalColumns,intlColumns,formatStat} from './stat-columns.js';
import {levelLabel} from './career-record.js';
import {yearlyStats} from './career-presenter.js';
import {yearlyColumns} from './stat-columns.js';
import {yearlyJerseyLabel} from '../engine/jersey-policy.js';
import {renderYearlyStats} from './yearly-stats-view.js';

// Top level first within each league (the statsByLevel key order).
const LEVELS=['NPB1','NPB2','NPB_DEV','KBO1','KBO2','CPBL1','CPBL2','MLB','A3','A2','A1','R'];
const played=st=>!!st&&typeof st==='object'&&Number(st.yr)>0;

const headHTML=cols=>`<tr><th class="cell-left"></th>${cols.map(({key,label,rate})=>`<th${rate?' class="ui-stat-rate"':''} data-stat="${key}">${label}</th>`).join('')}</tr>`;
const rowHTML=(label,cols,st)=>`<tr><th class="cell-left" scope="row">${label}</th>${cols.map(({key,rate})=>`<td${rate?' class="ui-stat-rate"':''} data-stat="${key}">${formatStat(key,st)}</td>`).join('')}</tr>`;
const scrollTable=(cls,inner)=>`<div class="career-table-scroll"><table class="fin career-table ${cls}">${inner}</table></div>`;

// 通算成績 (E3/E4/E5), one league per call in endGame's league order: its played levels from statsByLevel (年数 + yearly
// columns). A league with no level totals (old saves) shows its league total labelled 「{league}通算」, never as a
// first-team record (§8-2). The league line with オールスター選出 stays as before.
export function leagueTotalsHTML(S,bucket,{LV,LG_N}){
  const league=S.stats?.[bucket];if(!league)return '';
  const cols=totalColumns(S.pos==='P');
  const levels=LEVELS.filter(lv=>LV[lv]?.statBucket===bucket&&played(S.statsByLevel?.[lv]));
  const rows=levels.length?levels.map(lv=>rowHTML(levelLabel(lv),cols,S.statsByLevel[lv])).join(''):rowHTML(LG_N[bucket]+'通算',cols,league);
  const asN=league.AS||0;
  return `<p class="retire-league"><b>${LG_N[bucket]}</b>${asN?` · オールスター ${asN}回選出`:''}</p>`+scrollTable('ui-retire-totals',headHTML(cols)+rows);
}

// 国際大会通算 (E6): keeps the heading and table.st; Japanese column names, rates last.
export function intlTotalsHTML(S){
  if(!(S.intlCount>0))return '';
  const cols=intlColumns(S.pos==='P'),IS=S.intlStat||{};
  return `<h4 class="intl-heading">国際大会通算（日本代表・${S.intlCount}大会）</h4><table class="st"><tr>${cols.map(({key,label})=>`<th data-stat="${key}">${label}</th>`).join('')}</tr><tr>${cols.map(({key})=>`<td data-stat="${key}">${formatStat(key,IS)}</td>`).join('')}</tr></table>`;
}

// キャリア年表（プロ成績） (E1/E2): professional rows as the 年度別 view model, without events.
export function retirementYearlyModel(S){
  const isPitcher=S.pos==='P';
  const yearly=(S.log||[]).filter(row=>row.st).map(row=>Object.freeze({year:row.y,age:row.age,team:row.tm+yearlyJerseyLabel(row,S.jerseyHistory),summary:row.line||'',stats:yearlyStats(row,isPitcher),injured:!!row.inj}));
  return Object.freeze({yearly,yearlyColumns:yearlyColumns(isPitcher)});
}

export const RETIRE_YEARLY_MOUNT='<section class="ui-retire-yearly" data-retire-yearly></section>';

// Fills the newest empty mount (the card just written by endGame) and lets it follow the 1100px switch (slot 'retirement').
export function mountRetirementYearly(doc,model){
  const section=[...doc.querySelectorAll('[data-retire-yearly]')].at(-1);
  if(section)renderYearlyStats(section,model,'retirement');
}
