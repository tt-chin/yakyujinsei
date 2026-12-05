// UI-STAT-LAYOUT-01 batch 2 (tasks/STAT_LAYOUT_BATCH2_PLAN.md E1/E3-E6, F1/F2): the retirement screen's three stat tables
// changed by approval. Historical DOM compares replace each table with one token on both sides, so every other retirement
// node still compares exactly. Each pattern is exact to its side; the caller asserts both sides report the same counts.
// The new tables' content is covered by retirement-stats-view.test, stat-columns.test and stat-layout-retirement-e2e.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Dev before batch 2 (2.6.1); its career-retirement.js text supplies the original blocks for source freezes.
export const STAT_LAYOUT_BATCH2_BASE='1e7d62de8193e7996f0e97f12b762424d58fd278';
const RETIREMENT='src/engine/career-retirement.js';
const NEW_IMPORT="import { leagueTotalsHTML, intlTotalsHTML, retirementYearlyModel, RETIRE_YEARLY_MOUNT, mountRetirementYearly } from '../ui/retirement-stats-view.js';\n";
const NEW_TOTALS="  /* UI-STAT-LAYOUT-01 batch 2 (E3/E4/E5): per-level totals, read-only in ui/retirement-stats-view.js. */\n  function statTable(bucket){ return leagueTotalsHTML(getState(),bucket,LG_N); }\n";
const NEW_TABLES="      /* UI-STAT-LAYOUT-01 batch 2 (E1/E2): the 年度別 view mounted read-only (table ≥1100px, cards below). */\n      if(proLogs.length > 0){ card('','キャリア年表（プロ成績）',RETIRE_YEARLY_MOUNT); mountRetirementYearly(document,retirementYearlyModel(S)); }\n    }\n    /* UI-STAT-LAYOUT-01 batch 2 (E6). */\n    const intlTable=intlTotalsHTML(S);\n";
let originalBlocks;
const between=(text,from,to)=>{const i=text.indexOf(from);assert.ok(i>=0&&text.indexOf(from,i+1)<0,'one original block start');const j=text.indexOf(to,i);assert.ok(j>i,'original block end');return text.slice(i,j);};
// Source freezes: puts the three approved batch-2 edits of career-retirement.js back to the pre-batch-2 text, each exactly once.
export function revertStatLayoutBatch2Source(file,text){
  if(file!==RETIREMENT)return text;
  if(!originalBlocks){
    const root=fileURLToPath(new URL('../../',import.meta.url));
    const old=execFileSync('git',['show',STAT_LAYOUT_BATCH2_BASE+':docs/'+RETIREMENT],{cwd:root,maxBuffer:30e6}).toString().replace(/\r\n/g,'\n');
    originalBlocks=[[NEW_IMPORT,''],[NEW_TOTALS,between(old,'  function statTable(bucket){\n','  const FAN={')],[NEW_TABLES,between(old,'      if(proLogs.length > 0){\n        const isP',"    card('','通算成績',")]];
  }
  return originalBlocks.reduce((t,[now,before])=>{assert.equal(t.split(now).length,2,'one approved UI-STAT-LAYOUT-01 batch 2 edit');return t.replace(now,()=>before);},text);
}
const PATTERNS={
  // Pre-batch-2 endGame strings (career-retirement.js at 1e7d62d and earlier), as serialized by the browser.
  baseline:{
    yearly:/<div class="career-table-scroll"><table class="fin career-table">[\s\S]*?<\/table><\/div>/g,
    totals:/<table class="fin">(?:<tbody>)?<tr><th>Yrs<\/th>[\s\S]*?<\/table>/g,
    intl:/(<h4 class="intl-heading">[^<]*<\/h4>)<table class="st">(?:<tbody>)?<tr><th>出場<\/th>[\s\S]*?<\/table>/g,
  },
  // ui/retirement-stats-view.js output; the yearly mount is filled by yearly-stats-view in either layout.
  current:{
    yearly:/<section class="ui-retire-yearly" data-retire-yearly="" data-yearly-layout="(?:table|cards)">[\s\S]*?<\/section>/g,
    totals:/<div class="career-table-scroll"><table class="fin career-table ui-retire-totals">[\s\S]*?<\/table><\/div>/g,
    intl:/(<h4 class="intl-heading">[^<]*<\/h4>)<table class="st">(?:<tbody>)?<tr><th data-stat="[^"]+">[\s\S]*?<\/table>/g,
  },
};

export function projectRetirementStatTables(html,side){
  const patterns=PATTERNS[side];if(!patterns)throw Error('STAT_LAYOUT_SIDE '+side);
  const counts={};
  for(const [kind,re] of Object.entries(patterns)){
    counts[kind]=0;
    // Only the intl patterns capture (the heading kept in place); without a group the 2nd argument is the match offset.
    html=html.replace(re,(_,heading)=>{counts[kind]++;return (typeof heading==='string'?heading:'')+'<!--retire-'+kind+'-->';});
  }
  return {html,counts};
}
