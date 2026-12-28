import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {VERSION} from '../docs/src/config.js';
import {AWARD_REGISTRY, getAwardDefinition, parseAwardHonor, identifyAwardDecision,
  buildAwardIdentityView} from '../docs/src/engine/award-identity-policy.js';

// Exact approved 1.13.4 display edits only; original B1/A snapshots stay unchanged.
const approvedIncomeEdits={"docs/src/ui/player-detail.js":[["    const section=panel('契約・収入'); const dl=document.createElement('dl'); dl.className='ui-data-list';","    const section=panel('契約・収入'); const dl=document.createElement('dl'); dl.className='ui-data-list income-summary';"],["    [['現契約',model.contract.description],['契約残年数',model.contract.remainingYears],['保証年俸総額',model.contract.guaranteedTotal],['年度別年俸',model.contract.schedule],['契約金累計',model.contract.signingBonus],['育成支度金累計',model.contract.developmentStipend],['ポスティング譲渡金',model.contract.postingFee],['今季スポンサー収入',model.contract.yearOutsideIncome],['スポンサー収入累計',model.contract.outsideIncome],['社会人給与累計',model.contract.corpIncome],['生涯総収入',model.contract.careerEarnings]].filter(([,val])=>val!==undefined).forEach(([label,val])=>{const dt=document.createElement('dt');dt.textContent=label;const dd=document.createElement('dd');if(Array.isArray(val)){const lines=document.createElement('div');lines.className='contract-yearly-salaries';val.forEach(text=>{const line=document.createElement('span');line.textContent=text;lines.appendChild(line);});dd.appendChild(lines);}else dd.textContent=val;dl.append(dt,dd);});","    [['現契約',model.contract.description],['契約残年数',model.contract.remainingYears],['保証年俸総額',model.contract.guaranteedTotal],['年度別年俸',model.contract.schedule],['ポスティング譲渡金',model.contract.postingFee],['今季スポンサー収入',model.contract.yearOutsideIncome],...(model.contract.incomeRows||[]).map(row=>[row.label,row.value])].filter(([,val])=>val!==undefined).forEach(([label,val])=>{const dt=document.createElement('dt');dt.textContent=label;const dd=document.createElement('dd');if(Array.isArray(val)){const lines=document.createElement('div');lines.className='contract-yearly-salaries';val.forEach(text=>{const line=document.createElement('span');line.textContent=text;lines.appendChild(line);});dd.appendChild(lines);}else dd.textContent=val;dl.append(dt,dd);});"]],"docs/src/ui/salary-detail.js":[["import { salaryReasonLabel } from '../engine/salary-explanation-policy.js';","import {incomeSummary} from './income-summary.js';\nimport { salaryReasonLabel } from '../engine/salary-explanation-policy.js';"],["  const open = () => { opener = documentRef.activeElement; const income=getIncome();body.innerHTML = salaryDetailMarkup(getDecision(), { fmtMoney, currentSalary:getCurrentSalary(), contract:getContract(), isProfessional:isProfessional() })+(income?`<h3>所得内訳</h3><dl><dt>契約金累計</dt><dd>${escapeHtml(fmtMoney(income.signing||0))}</dd><dt>育成支度金累計</dt><dd>${escapeHtml(fmtMoney(income.stipend||0))}</dd><dt>固定年俸累計</dt><dd>${escapeHtml(fmtMoney(income.base||0))}</dd><dt>出来高累計</dt><dd>${escapeHtml(fmtMoney(income.incentive||0))}</dd><dt>買い取り累計</dt><dd>${escapeHtml(fmtMoney(income.buyout||0))}</dd><dt>今季スポンサー収入</dt><dd>${escapeHtml(fmtMoney(income.yearOutside))}</dd><dt>スポンサー収入累計</dt><dd>${escapeHtml(fmtMoney(income.outside))}</dd><dt>社会人給与累計</dt><dd>${escapeHtml(fmtMoney(income.corp))}</dd><dt>生涯総収入</dt><dd>${escapeHtml(fmtMoney(income.total))}</dd></dl>`:''); panel.hidden = false; documentRef.body.classList.add('salary-detail-open'); (closeButton || title).focus(); };","  const open = () => {\n    opener = documentRef.activeElement;\n    const income=getIncome(),rows=income?incomeSummary({careerBaseSalary:income.base,corpIncome:income.corp,careerIncentive:income.incentive,careerSigningBonus:income.signing,careerDevelopmentStipend:income.stipend,careerBuyout:income.buyout,careerOutsideIncome:income.outside,careerEarnings:income.total}):[];\n    body.innerHTML = salaryDetailMarkup(getDecision(), { fmtMoney, currentSalary:getCurrentSalary(), contract:getContract(), isProfessional:isProfessional() })+(income?`<h3>所得内訳</h3><dl class=\"income-summary\"><dt>今季スポンサー収入</dt><dd>${escapeHtml(fmtMoney(income.yearOutside||0))}</dd>${rows.map(row=>`<dt>${row.label}</dt><dd>${escapeHtml(fmtMoney(row.amount))}</dd>`).join('')}</dl>`:'');\n    panel.hidden = false; documentRef.body.classList.add('salary-detail-open'); (closeButton || title).focus();\n  };"]]};
// EVT-01 E3 (1.16.12): year event rows in キャリア → 年度別 (import, current-season row when no S.log row yet, row index, event rows).
approvedIncomeEdits["docs/src/ui/player-detail.js"].push(["import { renderRecord } from './record-view.js';\n", "import { renderRecord } from './record-view.js';\nimport { appendYearEvents } from './career-event-history.js';\n"],["  if(!model.yearly.length){section", "  if(!model.yearly.length&&!model.events?.current?.length&&model.events?.status!=='missing'){section"],["model.yearly.forEach(row=>{", "model.yearly.forEach((row,i)=>{"],["tbody.appendChild(tr);});table.appendChild(tbody);", "tbody.appendChild(tr);appendYearEvents(tbody,model.events,i);});appendYearEvents(tbody,model.events,'current');table.appendChild(tbody);"]);
// INT-01: 国際大会出場履歴 panel after the 実績 panel in キャリア → 実績 (import, append call).
approvedIncomeEdits["docs/src/ui/player-detail.js"].push(["import { appendYearEvents } from './career-event-history.js';\n", "import { appendYearEvents } from './career-event-history.js';\nimport { appendInternationalHistory } from './international-history.js';\n"],["section.appendChild(list(model.achievements)); container.appendChild(section); return;", "section.appendChild(list(model.achievements)); container.appendChild(section); appendInternationalHistory(container,model.international); return;"]);
// UI-STAT-LAYOUT-01 (2.6.0): 年度別 moves to yearly-stats-view.js (B table / C2 cards); the import and the table assembly only.
approvedIncomeEdits["docs/src/ui/player-detail.js"].push(["import { appendYearEvents } from './career-event-history.js';\n", "import { renderYearlyStats } from './yearly-stats-view.js';\n"],["  const scroll=document.createElement('div');scroll.className='ui-yearly-scroll';const table=document.createElement('table');table.className='ui-yearly-table';\n  const thead=document.createElement('thead');const hr=document.createElement('tr');['年度','年齢','所属','成績'].forEach(label=>{const th=document.createElement('th');th.textContent=label;hr.appendChild(th);});thead.appendChild(hr);table.appendChild(thead);\n  const tbody=document.createElement('tbody');model.yearly.forEach((row,i)=>{const tr=document.createElement('tr');[row.year,row.age,row.team,row.summary].forEach(val=>{const td=document.createElement('td');td.textContent=String(val??'');tr.appendChild(td);});tbody.appendChild(tr);appendYearEvents(tbody,model.events,i);});appendYearEvents(tbody,model.events,'current');table.appendChild(tbody);scroll.appendChild(table);section.appendChild(scroll);container.appendChild(section);\n", "  container.appendChild(section);renderYearlyStats(section,model);\n"]);
// Approved season-summary UI: exact-year historical detail snapshots only; every other source byte stays pinned.
approvedIncomeEdits["docs/src/ui/salary-detail.js"].push(...[["export function salaryDetailMarkup(decision, { fmtMoney, currentSalary = 0, isProfessional = false, contract = null } = {}) {\n  const offer=contract?.offerBreakdown,annualSalary=contract?.annualSalary||contract?.annualSchedule?.at(-1)?.amount||0;","export function salaryDetailMarkup(decision, { fmtMoney, currentSalary = 0, isProfessional = false, contract = null, salaryYear = null } = {}) {\n  const schedule=Array.isArray(contract?.annualSchedule)?contract.annualSchedule:[];\n  const offer=contract?.offerBreakdown,annualSalary=Number.isInteger(salaryYear)?schedule.find(row=>row.year===salaryYear)?.amount??currentSalary:contract?.annualSalary||schedule.at(-1)?.amount||0;"],["  const open = () => {","  const open = (snapshot = null) => {"],["    const income=getIncome(),rows=income?incomeSummary({careerBaseSalary:income.base,corpIncome:income.corp,careerIncentive:income.incentive,careerSigningBonus:income.signing,careerDevelopmentStipend:income.stipend,careerBuyout:income.buyout,careerOutsideIncome:income.outside,careerEarnings:income.total}):[];\n    body.innerHTML = salaryDetailMarkup(getDecision(), { fmtMoney, currentSalary:getCurrentSalary(), contract:getContract(), isProfessional:isProfessional() })+(income?`<h3>所得内訳</h3><dl class=\"income-summary\"><dt>今季スポンサー収入</dt><dd>${escapeHtml(fmtMoney(income.yearOutside||0))}</dd>${rows.map(row=>`<dt>${row.label}</dt><dd>${escapeHtml(fmtMoney(row.amount))}</dd>`).join('')}</dl>`:'');","    const historical=snapshot&&Object.hasOwn(snapshot,'currentSalary');\n    const income=historical?snapshot.income:getIncome(),rows=income?incomeSummary({careerBaseSalary:income.base,corpIncome:income.corp,careerIncentive:income.incentive,careerSigningBonus:income.signing,careerDevelopmentStipend:income.stipend,careerBuyout:income.buyout,careerOutsideIncome:income.outside,careerEarnings:income.total}):[];\n    body.innerHTML = salaryDetailMarkup(historical?snapshot.decision:getDecision(), { fmtMoney, currentSalary:historical?snapshot.currentSalary:getCurrentSalary(), salaryYear:historical?snapshot.salaryYear:null, contract:historical?snapshot.contract:getContract(), isProfessional:historical?snapshot.isProfessional:isProfessional() })+(income?`<h3>所得内訳</h3><dl class=\"income-summary\"><dt>今季スポンサー収入</dt><dd>${escapeHtml(fmtMoney(income.yearOutside||0))}</dd>${rows.map(row=>`<dt>${row.label}</dt><dd>${escapeHtml(fmtMoney(row.amount))}</dd>`).join('')}</dl>`:'');"]]);
const approvedReplayShareEdits={"docs/src/ui/seed-share.js":[["export async function copyShareText(text,{windowRef=window,documentRef=document}={}) {","export async function copyShareText(text,{windowRef=window,documentRef=document,isCurrent=()=>true}={}) {"],["  finally {clearTimeout(timer);}","  finally {clearTimeout(timer);}\n  if(!isCurrent())return false;"],["  dialog.innerHTML='<h2 id=\"seed-share-title\" tabindex=\"-1\">共有</h2><label for=\"share-seed-value\">現在のSeed</label><input id=\"share-seed-value\" readonly><button type=\"button\" id=\"share-copy-seed\">Seedをコピー</button><label for=\"share-url-value\">リプレイURL</label><input id=\"share-url-value\" readonly><button type=\"button\" id=\"share-copy-url\">リプレイURLを共有</button><p>同じSeedでも選択やバージョンが異なると結果は変わります。</p><p id=\"seed-share-status\" role=\"status\" aria-live=\"polite\"></p><button type=\"button\" id=\"seed-share-close\">閉じる</button>';","  dialog.innerHTML='<h2 id=\"seed-share-title\" tabindex=\"-1\">共有</h2><label for=\"share-seed-value\">現在のSeed</label><input id=\"share-seed-value\" readonly><button type=\"button\" id=\"share-copy-seed\">Seedをコピー</button><label for=\"share-url-value\">リプレイURL</label><input id=\"share-url-value\" readonly><button type=\"button\" id=\"share-url-copy\">リプレイURLをコピー</button><button type=\"button\" id=\"share-copy-url\">リプレイURLを共有</button><p>同じSeedでも選択やバージョンが異なると結果は変わります。</p><p id=\"seed-share-status\" role=\"status\" aria-live=\"polite\"></p><button type=\"button\" id=\"seed-share-close\">閉じる</button>';"],["  let scrollPosition;","  let scrollPosition,generation=0;"],["    seedInput.value=seed;urlInput.value=replayURL(seed,windowRef.location.href);status.textContent='';","    generation++;\n    for(const button of dialog.querySelectorAll('button'))button.disabled=false;\n    seedInput.value=seed;urlInput.value=replayURL(seed,windowRef.location.href);status.textContent='';dialog.scrollTop=0;"],["  let generation=0;\n  trigger.addEventListener('click',()=>{generation++;});\n  for(const [id,input,label] of [['share-copy-seed',seedInput,'Seed']]){","  for(const [id,input,label] of [['share-copy-seed',seedInput,'Seed'],['share-url-copy',urlInput,'リプレイURL']]){"],["      if(button.disabled)return;button.disabled=true;\n      try{const copied=await copyShareText(input.value,{windowRef,documentRef});status.textContent=copied?label+'をコピーしました。':'コピーできませんでした。'+label+'の文字列を長押し／選択してコピーしてください。';if(!copied&&dialog.open){input.focus();input.select();}}\n      finally{button.disabled=false;}","      if(button.disabled||!dialog.open)return;button.disabled=true;\n      const current=generation,isCurrent=()=>dialog.open&&current===generation;status.textContent='';\n      try{const copied=await copyShareText(input.value,{windowRef,documentRef,isCurrent});if(!isCurrent())return;status.textContent=copied?label+'をコピーしました。':'コピーできませんでした。'+label+'の文字列を長押し／選択してコピーしてください。';if(!copied){input.focus();input.select();}}\n      finally{if(current===generation)button.disabled=false;}"],["    if(shareButton.disabled)return;","    if(shareButton.disabled||!dialog.open)return;"],["      const result=await shareReplayURL(urlInput.value,{windowRef,documentRef});","      const result=await shareReplayURL(urlInput.value,{windowRef,documentRef,isCurrent:()=>dialog.open&&current===generation});"],["    }finally{shareButton.disabled=false;}","    }finally{if(current===generation)shareButton.disabled=false;}"],["  dialog.querySelector('#seed-share-close').addEventListener('click',()=>dialog.close());\n  dialog.addEventListener('cancel',event=>{event.preventDefault();dialog.close();});\n  dialog.addEventListener('close',()=>{documentRef.body.classList.remove('seed-share-open');trigger.focus({preventScroll:true});if(scrollPosition)windowRef.scrollTo(...scrollPosition);});","  const close=()=>{generation++;dialog.close();};\n  dialog.querySelector('#seed-share-close').addEventListener('click',close);\n  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});\n  dialog.addEventListener('close',()=>{if(dialog.open)return;generation++;documentRef.body.classList.remove('seed-share-open');trigger.focus({preventScroll:true});if(scrollPosition)windowRef.scrollTo(...scrollPosition);});"],["export async function shareReplayURL(url,{windowRef=window,documentRef=document}={}) {","export async function shareReplayURL(url,{windowRef=window,documentRef=document,isCurrent=()=>true}={}) {"],["  const copied=await copyShareText(url,{windowRef,documentRef});","  const copied=await copyShareText(url,{windowRef,documentRef,isCurrent});"]]};
// UI-DESIGN-TOKENS-03 (DESIGN_SYSTEM_PLAN §10 D7): share image colors moved to CSS tokens; only the palette table goes.
const approvedShareThemeEdits={"docs/src/ui/share-theme.js":[["const palettes={\n  standard:{bg:'#fff8f8',panel:'#ffffff',edge:'#c9828e',text:'#3a1017',dim:'#875d64',accent:'#a71930',soft:'#6f4048',bad:'#c62828'},\n  night:{bg:'#0d1117',panel:'#161b22',edge:'#65758a',text:'#f0f3f6',dim:'#b5bfca',accent:'#ff7187',soft:'#c3cad3',bad:'#ff817e'},\n  classic:{bg:'#f4ecd8',panel:'#fffaf0',edge:'#9f8456',text:'#302719',dim:'#6f6048',accent:'#8b2f22',soft:'#70513c',bad:'#a62f2f'},\n  scoreboard:{bg:'#0d2318',panel:'#143222',edge:'#6c9278',text:'#f4f0d9',dim:'#c0c9b6',accent:'#f0c75e',soft:'#b8c2ae',bad:'#ff8a82'}\n};\nexport function getSharePalette(theme){return {...(Object.hasOwn(palettes,theme)?palettes[theme]:palettes.standard)};}\n","// Share image colors come from the CSS theme tokens (share-image.js readThemeColors, UI-DESIGN-TOKENS-03); only the tag contrast guard stays here.\n"],["if(!Object.hasOwn(palettes,theme)||theme==='standard')return colors;","if(!['night','classic','scoreboard'].includes(theme))return colors;"],["['night','classic','scoreboard'].includes(theme)","['night','classic','scoreboard','slowlife','manga','rpg'].includes(theme)"]]}; // last pair: UI-THEME-STYLE-01 slowlife (2.20.0)
// UI-DESIGN-TOKENS-04 (DESIGN_SYSTEM_PLAN §11 D2): theme ids and labels come from theme-catalog.js.
// INJ-UI-01 (D1=A): injury risk breakdown <details> under コンディション; no other ability-view change.
const approvedInjuryRiskEdits={"docs/src/ui/ability-view.js": [["export function renderAbility(container,model){\n  container.replaceChildren();", "function conditionBreakdown(item,open){\n  const details=document.createElement('details');details.className='ui-condition-breakdown';details.open=open;\n  const summary=document.createElement('summary');summary.textContent=item.breakdown.summary;\n  const list=document.createElement('dl');list.className='ui-data-list';item.breakdown.rows.forEach(row=>addConditionRow(list,row));\n  const note=document.createElement('p');note.className='ui-ability-guide';note.textContent=item.breakdown.note;\n  details.append(summary,note,list);return details;\n}\n\nexport function renderAbility(container,model){\n  const breakdownOpen=container.querySelector('details.ui-condition-breakdown')?.open===true;\n  container.replaceChildren();"], ["model.condition.forEach(item=>addConditionRow(conditionList,item));condition.append(conditionHeading,conditionList);container.appendChild(condition);", "model.condition.forEach(item=>addConditionRow(conditionList,item));condition.append(conditionHeading,conditionList);\n  model.condition.filter(item=>item.breakdown).forEach(item=>condition.append(conditionBreakdown(item,breakdownOpen)));container.appendChild(condition);"]]};
// COPY-01 batch 2 (2.2.1): approved Japanese display strings only; every other line stays frozen.
approvedReplayShareEdits["docs/src/ui/seed-share.js"].push(['<label for="share-seed-value">現在のSeed</label>','<label for="share-seed-value">現在のシード</label>'],['<button type="button" id="share-copy-seed">Seedをコピー</button>','<button type="button" id="share-copy-seed">シードをコピー</button>'],['<p>同じSeedでも選択やバージョンが異なると結果は変わります。</p>','<p>同じシードでも、選択やバージョンが異なると結果は変わります。</p>'],['[\'share-copy-seed\',seedInput,\'Seed\']','[\'share-copy-seed\',seedInput,\'シード\']']);
approvedIncomeEdits["docs/src/ui/salary-detail.js"].push(['<h3>跨リーグ年俸内訳</h3>','<h3>リーグ間移籍の年俸内訳</h3>'],['<dt>跨リーグ係数</dt>','<dt>リーグ間換算係数</dt>']);
// COPY-02 batch 3 #18 (code owner, PR #166, 2026-12-05): the posting fee label matches 選手詳細; its note follows the amount.
approvedIncomeEdits["docs/src/ui/salary-detail.js"].push(["${contract.postingFee>0?`<dt>ポスティング譲渡金（球団への支払い・生涯収入対象外）</dt><dd>${escapeHtml(fmtMoney(contract.postingFee))}</dd>`:''}","${contract.postingFee>0?`<dt>ポスティング譲渡金</dt><dd class=\"salary-detail-full-row\">${escapeHtml(fmtMoney(contract.postingFee))}（球団への支払い・生涯収入には含まれません）</dd>`:''}"]);
const approvedCopy01Edits={"docs/src/ui/record-view.js":[['title.textContent=\'階級別通算成績\'','title.textContent=\'カテゴリー別通算成績\''],['addPair(list,\'プレー年数\',`${value(model.seasons)}年`);','addPair(list,\'経過シーズン数\',`${value(model.seasons)}シーズン`);']],"docs/src/engine/salary-explanation-policy.js":[['\'跨リーグ移籍の上昇率上限を適用しました\'','\'リーグ間移籍の上昇率上限を適用しました\''],['\'年齢・認可一軍年資により外国プロ例外を適用しました\'','\'米国国際契約の制限対象外として扱いました\''],['\'過去年の詳細評価がないため旧方式の値を使用しました\'','\'過去の年度の詳細評価がないため、旧方式の値を使用しました\'']]};
const approvedThemeCatalogEdits={"docs/src/ui/preferences.js":[["export const PREFERENCES_STORAGE_KEY = 'yakyujinsei.display.v1';","import { THEMES, THEME_IDS } from './theme-catalog.js';\nexport const PREFERENCES_STORAGE_KEY = 'yakyujinsei.display.v1';"],["theme:['standard','night','classic','scoreboard']","theme:THEME_IDS"],["['theme','テーマ',['スタンダード','ナイター','クラシック','スコアボード']]","['theme','テーマ',THEMES.map(theme=>theme.label)]"],
  // UX-MOBILE-01 I-1 batch 2 (approved 2026-12-12): the 特大 (xlarge) font size.
  ["fontSize:['small','medium','large']","fontSize:['small','medium','large','xlarge']"],["['fontSize','文字サイズ',['小さめ','標準','大きめ']]","['fontSize','文字サイズ',['小さめ','標準','大きめ','特大']]"]]};
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('PASS ' + name); };
const freeze = value => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze); Object.freeze(value);
  }
  return value;
};

check('registry 20 unique immutable IDs, names and arrays', () => {
  assert.equal(Object.keys(AWARD_REGISTRY).length, 20);
  assert.equal(getAwardDefinition('__proto__'), null);
  assert.equal(getAwardDefinition(null), null);
  assert(Object.isFrozen(AWARD_REGISTRY));
  assert.throws(() => { AWARD_REGISTRY.MVP.displayName = '改変'; }, TypeError);
  assert.throws(() => AWARD_REGISTRY.MVP.aliases.push('MVP'), TypeError);
});
for (const [label, league] of [['NPB','NPB'],['KBO','KBO'],['台湾プロ野球','CPBL'],['メジャーリーグ','MLB']]) {
  for (const entry of Object.values(AWARD_REGISTRY)) {
    for (const name of [entry.displayName, ...entry.aliases]) {
      check(`${league}/${name} exact identity (not an eligibility or grant assertion)`, () => {
        const raw = `2039 ${label}${name}`, got = parseAwardHonor(raw);
        assert.equal(got.status, 'RECOGNIZED');
        assert.equal(got.awardId, entry.awardId); assert.equal(got.league, league);
        assert.equal(got.year, 2039); assert.equal(got.originalText, raw);
        assert.equal(got.level, null); assert.equal(got.role, null);
        assert.equal(got.decisionVerified, false);
        assert.equal(got.historicalSettlement, 'HISTORICAL_UNKNOWN');
      });
    }
  }
}
for (const raw of [null, undefined, 42, {}, [], false]) {
  check('non-string retained safely: ' + String(raw), () => {
    const got = parseAwardHonor(raw); assert.equal(got.status, 'INVALID');
    assert.equal(got.originalText, raw);
  });
}
for (const raw of ['', 'NPB首位打者', '2039首位打者', '0000 NPB新人王', '2039 福岡新人王',
  '2039 MLB年間MVP', '2039 NPB年間MVP候補', '2039 NPB王', '2039 NPBオールスター',
  '2039 NPBオールスターゲーム(MVP)', '2039 NPB首位打者 ', '2039 NPB首位打者\n',
  '2039 NPB最優秀投手賞（沢村賞）', '2039 NPB最佳投手', '2039 NPB年度MVP',
  '2039 NPB打擊王', '2039 NPB全壘打王', '2039 NPB金手套', '2039 NPB澤村賞']) {
  check('unknown retained without fuzzy aliases: ' + JSON.stringify(raw), () => {
    const got = parseAwardHonor(raw, {trusted: true, org: 'NPB'});
    assert.equal(got.status, 'UNKNOWN'); assert.equal(got.originalText, raw);
    assert.equal(got.awardId, undefined);
  });
}
check('known context only; no current-team inference or mutation', () => {
  const context = freeze({level: 'NPB1', role: 'SP', org: 'MLB', orgTeamId: 'irrelevant'});
  const before = structuredClone(context);
  const got = parseAwardHonor('2039 NPB最優秀投手賞', context);
  assert.equal(got.league, 'NPB'); assert.equal(got.level, 'NPB1'); assert.equal(got.role, 'SP');
  assert.deepEqual(context, before);
  assert.equal(parseAwardHonor('2039 NPB新人王', {level: 'MLB'}).status, 'INVALID');
  assert.equal(parseAwardHonor('2039 NPB新人王', {role: 'unknown'}).status, 'INVALID');
  for (const context of [null, [], 3, {scope: 'unknown'}]) {
    assert.equal(parseAwardHonor('2039 NPB新人王', context).status, 'INVALID');
  }
});
check('other-module scope is explicit delegation, never guessed by name', () => {
  for (const scope of ['international','team','amateur']) {
    assert.equal(parseAwardHonor('2039 NPB年間MVP', {scope}).status, 'NOT_IN_SCOPE');
  }
  assert.equal(parseAwardHonor('2039 日本代表MVP').status, 'UNKNOWN');
});
check('legacy, P02, P08 separate; no historical conversions', () => {
  const source = freeze(['2039 NPB最優秀投手賞','2039 NPB最優秀防御率投手賞','2039 NPB沢村賞']);
  assert.deepEqual(buildAwardIdentityView(source).map(x => x.awardId),
    ['LEGACY_BEST_PITCHER','PITCH_ERA','PITCH_SAWAMURA']);
  assert.deepEqual(source, ['2039 NPB最優秀投手賞','2039 NPB最優秀防御率投手賞','2039 NPB沢村賞']);
});
check('semantic view alias merge; distinct year/league/ID retained; unknowns not deleted', () => {
  const honors = freeze(['2039 NPB最多奪三振','2039 NPB最多三振奪取投手賞',
    '2040 NPB最多奪三振','2039 KBO最多奪三振','2039 NPB年間MVP','謎','謎']);
  const before = structuredClone(honors), got = buildAwardIdentityView(honors);
  assert.equal(got.length, 6); assert.equal(got[0].originalTexts.length, 2);
  assert.deepEqual(got[0].originalTexts, honors.slice(0, 2));
  assert.notEqual(got[0].semanticKey, got[1].semanticKey);
  assert.notEqual(got[0].semanticKey, got[2].semanticKey);
  assert.deepEqual(honors, before); assert.deepEqual(buildAwardIdentityView(honors), got);
  assert(Object.isFrozen(got)); assert(Object.isFrozen(got[0].originalTexts));
  assert.throws(() => got[0].originalTexts.push('改変'), TypeError);
  assert.equal(buildAwardIdentityView(null).length, 0);
  assert.equal(buildAwardIdentityView(['2039 NPB年間MVP']).length, 1, 'separate player calls isolated');
});
check('incomplete/untrusted Decisions never accepted, including spoofed completion', () => {
  for (const decision of [null, [], undefined, {},
    {awardId:'MVP',year:2039,league:'NPB',awarded:true},
    {schemaVersion:1,awardId:'PITCH_SAWAMURA',year:2039,league:'NPB',ruleId:'p08-ip180-s3-b2-g95-v1',
      status:'COMMITTED',completed:true,awarded:true,trusted:true}]) {
    const before = structuredClone(decision);
    const got = identifyAwardDecision(freeze(decision));
    assert.equal(got.decisionVerified, false); assert.notEqual(got.status, 'RECOGNIZED');
    assert.deepEqual(decision, before);
  }
});
check('MVP, AVG, GoldGlove, exact All-Star annotation are distinct identities only', () => {
  const raw = ['年間MVP','首位打者','ゴールデングラブ賞','オールスターゲーム',
    'オールスターゲーム(ファン投票選出)'].map(n => '2039 NPB' + n);
  assert.deepEqual(buildAwardIdentityView(raw).map(x => x.awardId),
    ['MVP','BATTING_AVG','GOLD_GLOVE','ALL_STAR']);
  assert.equal(buildAwardIdentityView(raw)[3].originalTexts.length, 2);
});
check('pure queries leave frozen complete state/honors/RNG fields unchanged', () => {
  const state = freeze({seed:'identity-fixture',rngState:123,year:2039,org:'NPB',lv:'NPB1',
    honors:['2039 NPB首位打者'],traits:{glass:true,phoenix:false},pool:7,
    careerEarnings:50000000,ct:{annualSchedule:[{year:2039,paid:true,salary:50000000}]}});
  const before = structuredClone(state);
  for (let i = 0; i < 100; i++) buildAwardIdentityView(state.honors, {level: state.lv});
  assert.deepEqual(state, before);
});
const snapshotHash=value=>createHash('sha256').update(value).digest('hex');
function snapshotText(buffer){
  const text=buffer.toString('utf8');
  assert.deepEqual(Buffer.from(text,'utf8'),buffer,'snapshot must be valid UTF-8');
  return text.replaceAll('\r\n','\n');
}
function assertFrozenSnapshot(working,frozen,expected){
  assert.equal(snapshotHash(frozen),expected,'original Git bytes must retain frozen hash');
  assert.equal(snapshotText(working),snapshotText(frozen),'working snapshot differs beyond LF/CRLF');
}
function exactReplacement(source,from,to){
  assert.equal(source.split(from).length,2,'approved overlay must match exactly once');
  return source.replace(from,to);
}
check('snapshot verifier accepts EOL only and rejects tampering',()=>{
  const original=Buffer.from('alpha\nbeta\n'),expected=snapshotHash(original);
  for(const text of ['alpha\nbeta\n','alpha\r\nbeta\r\n'])assertFrozenSnapshot(Buffer.from(text),original,expected);
  for(const text of ['Alpha\nbeta\n','alpha \nbeta\n','alpha\nbeta','alpha\rbeta\n'])
    assert.throws(()=>assertFrozenSnapshot(Buffer.from(text),original,expected));
  assert.throws(()=>assertFrozenSnapshot(original,Buffer.from('tampered'),expected));
  assert.throws(()=>assertFrozenSnapshot(Buffer.from([0xff]),original,expected));
});
// Approved US service repair: exact static source deltas, not a new baseline.
const approvedAmericanServiceEdits=[["const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));\n\n","import {effectiveMarketOrg} from './cross-league-market-policy.js';\nconst clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||0));\n\n// Aggregated MLB seasons include injury/full-rest years and are not service proof.\nexport function reliableMlbServiceYears(state={}){\n  const existing=Number.isSafeInteger(state.serviceTime?.MLB)&&state.serviceTime.MLB>=0?state.serviceTime.MLB:0;\n  if(!Number.isSafeInteger(state.year)||state.year<1)return existing;\n  const through=state.serviceTimeAccruedYear===state.year?state.year:state.year-1,years=new Map();\n  for(const row of Array.isArray(state.log)?state.log:[]){\n    const year=row?.y??row?.year;\n    if(!Number.isSafeInteger(year)||year<1||year>through)continue;\n    if(!years.has(year))years.set(year,[]);years.get(year).push(row);\n  }\n  // A conflicting same-year record is ambiguous, not another service season.\n  const proven=[...years.values()].filter(rows=>rows.every(row=>row.level==='MLB'&&typeof row.seasonFactor==='number'&&Number.isFinite(row.seasonFactor)&&row.seasonFactor>=.5&&row.seasonFactor<=1)).length;\n  return Math.max(existing,proven);\n}\nexport function reconcileAmericanCareer(state){\n  if(state?.stage!=='PRO'||!['MLB','MiLB'].includes(state.org))return state;\n  state.org=effectiveMarketOrg(state.lv,state.org);\n  if(state.serviceTime)state.serviceTime.MLB=reliableMlbServiceYears(state);\n  return state;\n}\n\n"],["export function getContractStage({org,serviceYears=0,faEligible=false}){","export function getContractStage({org,level,serviceYears=0,faEligible=false}){\n  if(['MLB','MiLB'].includes(org))org=effectiveMarketOrg(level,org);"],["MLB:Math.max(Number(existing.MLB)||0,Number(stats.MLB?.yr)||0)","MLB:reliableMlbServiceYears(state)"]];
// Approved NPB lifetime/reacquisition policy: four exact source hunks only.
const approvedNpbServiceEdits=[
 ["import {effectiveMarketOrg} from './cross-league-market-policy.js';", "import {npbFaStatus} from './npb-fa-policy.js';\nimport {effectiveMarketOrg} from './cross-league-market-policy.js';"],
 ['export function getContractStage({org,level,serviceYears=0,faEligible=false}){','export function getContractStage({org,level,serviceYears=0,faEligible=false,npbState}){'],
 ["  if(org==='NPB')return faEligible||years>=8?'FA':'CONTROL';", "  if(org==='NPB')return getNpbFaRights(npbState??years).domestic?'FA':'CONTROL';"],
 ['export function getNpbFaRights(serviceYears=0){const years=Math.max(0,Number(serviceYears)||0);return{domestic:years>=8,overseas:years>=9};}',"export function getNpbFaRights(state=0){const {domestic,overseas}=npbFaStatus(state&&typeof state==='object'?state:{serviceTime:{NPB:Math.max(0,Math.floor(Number(state)||0))}});return {domestic,overseas};}"],
];
check('frozen B1/A product-isolation evidence retained; B consumer contracts are separately tested', () => {
  const base = '287dd1a00448add8563410659170aba0d8f2f012';
  const historical = JSON.parse(fs.readFileSync('docs/reviews/development-a/before-hashes.json', 'utf8'));
  const hash = value => createHash('sha256').update(value).digest('hex');
  for(const [name,expected] of [
    ['award-identity-policy.js','363c39186bbea9de4c9ce89ead3adfba8eeeb635292120d95c640b30e7cc02bf'],
    ['award-identity-policy.test.mjs','5b9c2a8a35808d92fa11a30e8fbed68e43420310826e28835b5bffe24175ffdd']]){
    const file='docs/reviews/development-a/b1-snapshot/'+name;
    const frozen=execFileSync('git',['show','2a11a6444c643002d1c3143fd7827b94ce4ce2eb:'+file],{maxBuffer:20e6});
    assertFrozenSnapshot(fs.readFileSync(file),frozen,expected);
  }
  const files = execFileSync('git', ['ls-tree','-r','--name-only',base,'docs/src'], {encoding:'utf8'}).trim().split('\n');
  for (const file of files) {
    const old = execFileSync('git',['show',`${base}:${file}`], {maxBuffer:20e6}).toString().replaceAll('\r\n','\n');
    const acceptedA=execFileSync('git',['show','efd4710c4c5c366ff3aba69c59180031c82ff18a:'+file],{maxBuffer:20e6}).toString().replaceAll('\r\n','\n');
    assert([hash(old), hash(old.replaceAll('\n', '\r\n'))].includes(historical[file]),
      file + ': historical B1 source unchanged (LF/CRLF only)');
    assert.equal(old.includes('award-identity-policy'), false, file + ' B1 not wired');
    assert(!/\b(?:parseAwardHonor|buildAwardIdentityView|buildAwardIdentityEntries)\s*\(/.test(acceptedA),
      file + ': accepted A retained no premature B consumer identity wiring');
    if(file!=='docs/src/engine/game.js')assert.equal(acceptedA,old,file+': accepted A scope unchanged');
    const allowedB=new Set(['game.js','salary-evaluation-policy.js','salary-promotion-policy.js',
      'incentive-policy.js','hall-of-fame-policy.js','trait-policy.js','award-transaction-policy.js','season-payment-policy.js']);
    const current=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
    if(file==='docs/src/config.js'){
      // G9 approved only the release literal; frozen B1/A snapshots remain untouched.
      assert.match(acceptedA,/^export const VERSION = '1\.12\.0';/);
      assert.match(VERSION,/^\d+\.\d+\.\d+$/);
      const expected=exactReplacement(acceptedA,"'1.12.0'",`'${VERSION}'`);
      assert.equal(current,expected,file+': current version literal only');
      assert.throws(()=>assert.equal(current+'\n// unexpected',expected),'version handling cannot allow other source edits');
    }else if(file==='docs/src/main.js'){
      let expected=exactReplacement(acceptedA,"import { initializeDisplayPreferences } from './ui/preferences.js';",
        "import { initializeDisplayPreferences } from './ui/preferences.js';\nimport { initializeBoardMenu } from './ui/board-menu.js';\nimport { initializeInformationDialogs } from './ui/information-dialog.js';");
      expected=exactReplacement(expected,"document.getElementById('btn-start').disabled=false;",
        "document.getElementById('btn-start').disabled=false;\ninitializeBoardMenu();\ninitializeInformationDialogs();");
      expected=exactReplacement(expected,"await import('./engine/game.js');\ndocument.getElementById('btn-start').disabled=false;","const game=await import('./engine/game.js');\nawait game.initializeBrowserSave();");
      expected=exactReplacement(expected,"import { initializeInformationDialogs } from './ui/information-dialog.js';",
        "import { initializeInformationDialogs } from './ui/information-dialog.js';\nimport { initializeBugReportDialog } from './ui/bug-report.js';");
      expected=exactReplacement(expected,'initializeInformationDialogs();',
        'initializeInformationDialogs();\ninitializeBugReportDialog({getContext:game.bugReportContext});');
      // UX-MOBILE-01 I-1 batch 1 (approved 2026-12-12): theme-color follows the display theme.
      expected=exactReplacement(expected,"import { initializeBugReportDialog } from './ui/bug-report.js';",
        "import { initializeBugReportDialog } from './ui/bug-report.js';\nimport { initializeThemeColor } from './ui/theme-color.js';");
      expected=exactReplacement(expected,'initializeDisplayPreferences();\n',
        'initializeDisplayPreferences();\ninitializeThemeColor();\n');
      // META-DAILY-01 (approved 2026-12-13): the daily seed entry fills the seed field, wired after game.js has set its initial seed.
      expected=exactReplacement(expected,"import { initializeDisplayPreferences } from './ui/preferences.js';\n",
        "import { initializeDisplayPreferences } from './ui/preferences.js';\nimport { initializeDailySeed } from './ui/daily-seed.js';\n");
      expected=exactReplacement(expected,'await game.initializeBrowserSave();\n',
        'await game.initializeBrowserSave();\ninitializeDailySeed();\n');
      // UX-MOBILE-01 I-1 batch 3 (approved 2026-12-12): the back gesture closes the open dialog.
      expected=exactReplacement(expected,"import { initializeThemeColor } from './ui/theme-color.js';",
        "import { initializeThemeColor } from './ui/theme-color.js';\nimport { initializeDialogHistory } from './ui/dialog-history.js';");
      expected=exactReplacement(expected,'initializeBugReportDialog({getContext:game.bugReportContext});\n',
        'initializeBugReportDialog({getContext:game.bugReportContext});\ninitializeDialogHistory();\n');
      // QA-REPLAY-01 phase 2b (approved 2026-12-13): an uncaught error asks before opening a prefilled bug report.
      expected=exactReplacement(expected,"import { initializeDialogHistory } from './ui/dialog-history.js';",
        "import { initializeDialogHistory } from './ui/dialog-history.js';\nimport { installErrorCapture } from './ui/error-capture.js';");
      expected=exactReplacement(expected,'initializeBugReportDialog({getContext:game.bugReportContext});\ninitializeDialogHistory();\n',
        'const bugReport=initializeBugReportDialog({getContext:game.bugReportContext});\ninitializeDialogHistory();\ninstallErrorCapture({openReport:bugReport?.open});\n');
      assert.equal(current,expected,'main: exact approved UI wiring, no other edits');
      assert.throws(()=>assert.equal(current+'\n// unexpected',expected));
    }else if(file==='docs/src/ui/navigation.js'){
      // The award integration predates the approved UI 2.0 navigation redesign.
      // Pin the original wiring against its accepted source; current navigation is
      // checked for unchanged callbacks and S/RNG by ui-foundation/shell E2E.
      const uiBase=execFileSync('git',['show','ad8e77f53ede29de6a51c23708b2370eed7b414d:'+file],{encoding:'utf8'}).replaceAll('\r\n','\n');
      let expected=exactReplacement(acceptedA,"import { renderRecord } from './record-view.js';",
        "import { renderRecord } from './record-view.js';\nimport { initializeDesktopOverview } from './desktop-overview.js';");
      expected=exactReplacement(expected,"export function initNavigation({documentRef=document,onOpenPlayer,onOpenCareer,onNavigate=()=>{}}){",
        "export function initNavigation({documentRef=document,onOpenPlayer,onOpenCareer,onNavigate=()=>{}}){\n  initializeDesktopOverview({documentRef,onOpenPlayer,onOpenCareer});");
      assert.equal(uiBase,expected,'frozen pre-UI navigation retains exact approved award wiring');
      assert.match(current,/const selectMain=view=>\{onNavigate\(\);/,'navigation still calls the original archive callback');
      assert.doesNotMatch(current,/award|Journal|Receipt|\b(?:R|ri|pick|chance)\s*\(/,'UI navigation has no award/state/RNG integration');
    }else if(approvedIncomeEdits[file]){
      let expected=acceptedA;for(const [before,after] of approvedIncomeEdits[file])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,file+': exact approved income display, no other changes');
    }else if(approvedReplayShareEdits[file]){
      let expected=acceptedA;for(const [before,after] of approvedReplayShareEdits[file])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,file+': exact approved replay URL copy, no other changes');
    }else if(approvedShareThemeEdits[file]){
      let expected=acceptedA;for(const [before,after] of approvedShareThemeEdits[file])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,file+': exact approved share palette removal, no other changes');
    }else if(approvedThemeCatalogEdits[file]){
      let expected=acceptedA;for(const [before,after] of approvedThemeCatalogEdits[file])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,file+': exact approved theme catalog wiring, no other changes');
    }else if(approvedInjuryRiskEdits[file]){
      let expected=acceptedA;for(const [before,after] of approvedInjuryRiskEdits[file])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,file+': exact approved injury risk breakdown, no other changes');
    }else if(file==='docs/src/engine/championship-policy.js'){
      const marker='// Only completed, eligible first-team results identify a championship.';
      assert.equal(current.split(marker).length,2,'one approved championmaker addition');
      assert.equal(current.slice(0,current.indexOf(marker)).trimEnd(),acceptedA.trimEnd(),'original championship rules and draw order unchanged');
      assert.match(current.slice(current.indexOf(marker)),/export function updateChampionmaker\(/);
    }else if(file==='docs/src/ui/condition-view-model.js'){
      // UI 2.0 shares the existing TJ precision and injected limit with the header.
      const expected=acceptedA+[
        'export function tjGaugeCap(state){return state.traits?.rubber?100:50;}',
        'export function tjGaugeText(state,limit=tjGaugeCap(state)){return `${Number(state.tj||0).toFixed(1)} / ${limit}`;}',
        ''
      ].join('\n');
      assert.equal(current,expected,'only approved read-only TJ cap and display helpers added');
      assert.throws(()=>assert.equal(current+'\n// unexpected',expected),'TJ display approval cannot allow unrelated edits');
      assert.throws(()=>assert.equal(current.replace('?100:50','?100:51'),expected),'TJ cap changes remain rejected');
      assert.throws(()=>assert.equal(current.replace('.toFixed(1)','.toFixed(0)'),expected),'TJ precision changes remain rejected');
    }else if(file==='docs/src/engine/control-period-policy.js'){
      let expected=acceptedA;for(const [before,after] of [...approvedAmericanServiceEdits,...approvedNpbServiceEdits])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,'exact approved US and NPB service fixes; other league rules and salary coefficients unchanged');
      assert.throws(()=>assert.equal(current+'\n// unexpected',expected));
      assert.throws(()=>assert.equal(current.replace('years>=6','years>=5'),expected),'MLB FA threshold remains frozen at six');
      assert.throws(()=>assert.equal(current.replace('npbState??years','years'),expected),'NPB state-aware rights cannot be bypassed');
      assert.throws(()=>assert.equal(current.replace('rating*.045','rating*.046'),expected),'salary coefficients remain frozen');
      assert.doesNotMatch(current,/\b(?:R|ri|chance|pick)\s*\(/,'reconciliation cannot draw RNG');
    }else if(approvedCopy01Edits[file]){
      let expected=acceptedA;for(const [before,after] of approvedCopy01Edits[file])expected=exactReplacement(expected,before,after);
      assert.equal(current,expected,file+': exact approved COPY-01 wording, no other changes');
    }else if(!allowedB.has(path.basename(file)))assert.equal(current,acceptedA,file+': no unrelated B wiring');
  }
});

console.log(JSON.stringify({moduleCases:passed,FAIL:0}));

// Explicit opt-in actual browser careers; not hidden inside Quick or Full unit entry.
// Reuse the same existing native UI strategy, compare against accepted G1-A, not older
// pre-fix expectations. Every before/after source is independently replayed by the tool.
if (process.argv.includes('--careers')) {
  const outputArg = process.argv.find(a => a.startsWith('--output='));
  assert(outputArg, '--careers requires a fresh --output directory');
  const output = outputArg.slice(9); assert(!fs.existsSync(output), 'Do not overwrite prior evidence');
  const external = process.argv.filter(a => a.startsWith('--playwright=') || a.startsWith('--browser='));
  const baseline = '287dd1a00448add8563410659170aba0d8f2f012';
  const before = path.join(output,'before'), after = path.join(output,'after');
  const tool = 'docs/reviews/g1-a-validation/careers.mjs';
  execFileSync(process.execPath,[tool,'--mode=before',`--baseline=${baseline}`,`--output=${before}`,...external],
    {stdio:'inherit'});
  execFileSync(process.execPath,[tool,'--mode=after',`--baseline=${baseline}`,`--before-output=${before}`,
    `--before-if-output=${before}`,`--output=${after}`,...external], {stdio:'inherit'});
  for (const id of ['yakyo-test-001-P','jp3-pitcher-02-P','jp3-pitcher-03-P','jp3-infielder-01-IF']) {
    const old = JSON.parse(fs.readFileSync(path.join(before,id+'.career.json')));
    const current = JSON.parse(fs.readFileSync(path.join(after,id+'.career.json')));
    assert.deepEqual(current, old, id + ': complete S/honors/steps/RNG, no exclusions');
    // Also apply the new pure module to an actually generated frozen final state.
    const frozen = freeze(structuredClone(current.state));
    buildAwardIdentityView(frozen.honors); assert.deepEqual(frozen, current.state);
    console.log('PASS ZERO_RUNTIME_DIFFERENCE ' + id + ' actions=' + current.steps.length + ' RNG=' + current.rng.length);
  }
}
