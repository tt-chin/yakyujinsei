import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {readSourceText} from './support/source-text.mjs';

import {
  crossOfferTitle,
  crossOfferType,
  demotionChoiceText,
  findDemotionTarget,
  isBelowActiveMinimum,
} from '../docs/src/engine/career-policy.js';

const levels = {
  NPB_DEV: { n: 'NPB育成', min: 30 },
  NPB2: { n: 'NPB二軍', min: 47 },
  NPB1: { n: 'NPB一軍', min: 53 },
};
const npbPath = ['NPB_DEV', 'NPB2', 'NPB1'];

// 40歳・NPB育成・総合26：年齢にかかわらず強制引退し、進路選択へ進ませない。
assert.equal(isBelowActiveMinimum(26), true);
assert.equal(findDemotionTarget(npbPath, 0, 26, levels), null);
assert.doesNotMatch(demotionChoiceText(null, levels), /二軍降格/);

// 25歳・NPB育成・総合29：若手でも強制引退。
assert.equal(isBelowActiveMinimum(29), true);

// NPB育成・総合30：強制引退の境界外。下位階層がないため戦力外後の再起判定へ進む。
assert.equal(isBelowActiveMinimum(30), false);
assert.equal(findDemotionTarget(npbPath, 0, 30, levels), null);
assert.equal(demotionChoiceText(null, levels), '戦力外通告を受け、再起を目指す');

// NPB二軍：実際の遷移先である育成契約と表示を一致させる。
const fromNpb2 = findDemotionTarget(npbPath, 1, 35, levels);
assert.equal(fromNpb2, 'NPB_DEV');
assert.equal(demotionChoiceText(fromNpb2, levels), '育成契約への移行を受け入れ、再起を目指す');

// NPB一軍：二軍の最低基準を満たす場合だけ「二軍降格」と表示する。
const fromNpb1 = findDemotionTarget(npbPath, 2, 50, levels);
assert.equal(fromNpb1, 'NPB2');
assert.equal(demotionChoiceText(fromNpb1, levels), '二軍降格を受け入れ、再起を目指す');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [game, careerMovement, baseCss] = [
  readSourceText(path.join(root, 'docs/src/engine/game.js')),
  readSourceText(path.join(root, 'docs/src/engine/career-movement.js')),
  readSourceText(path.join(root, 'docs/styles/base.css')),
];
// Phase 24: the first movement layer lives in career-movement.js; its body is the last function before the return line.
const movementBody = careerMovement.slice(careerMovement.indexOf('  function movement(){'),careerMovement.indexOf('\n  return {',careerMovement.indexOf('  function movement(){')));
assert.ok(movementBody.endsWith('  crossOffers(o);\n  }'));
assert.doesNotMatch(movementBody, /crossOffersRule/);
assert.match(game.slice(game.indexOf('new CareerMovement(')), /^new CareerMovement\([^\n]*crossOffers:o=>crossOffers\(o\)/);
// Phase 40 (§2ss): the game.js movement name goes through MovementGate, which calls careerMovement.movement() once.
assert.match(game, /^function movement\(\)\{return movementGate\.movement\(\);\}$/m);
assert.match(game, /^  const movementGate=new MovementGate\(\{getState:\(\)=>S,careerMovement,amateurCareer,/m);
const movementGateModule = readSourceText(path.join(root, 'docs/src/engine/movement-gate.js'));
assert.equal(movementGateModule.split('careerMovement.movement();').length, 2);
const forcedCheck = movementBody.indexOf('if(isBelowActiveMinimum(o)){');
const injuryYearCheck = movementBody.indexOf("if(S.skipMid){if(contractNeedsRenewal(S.ct))markClubInitiatedRenewal(1);reportFlowOutcome({kind:'REHAB_YEAR_COMPLETED'});return;}");
const demotionCheck = movementBody.indexOf('handleDemotion(o,path,idx)');
assert.ok(forcedCheck >= 0 && forcedCheck < injuryYearCheck && forcedCheck < demotionCheck);
assert.match(movementBody, /retireBelowActiveMinimum\(\)/);
assert.match(careerMovement, /card\('bad','現役続行を断念','総合力が現役続行の最低基準を下回ったため、ユニフォームを脱ぐことを決断した。'\)/);
assert.doesNotMatch(game + careerMovement, /権限移譲を受け入れる/);
assert.match(careerMovement, /LV\[targetLevel\]\.n\+'への降格を受け入れる'/);

// NPBから海外、海外からNPBへの復帰を明示的な種別で区別する。
assert.equal(crossOfferType('NPB', 'MiLB'), 'overseas_transfer');
assert.equal(crossOfferTitle(crossOfferType('NPB', 'MiLB')), 'シーズン後の海外移籍オファー');
for (const org of ['KBO', 'CPBL', 'MiLB', 'MLB']) {
  assert.equal(crossOfferType(org, 'NPB'), 'npb_return');
  assert.equal(crossOfferTitle(crossOfferType(org, 'NPB')), 'NPB復帰オファー');
}
assert.equal(crossOfferType('MiLB', 'KBO'), 'overseas_to_overseas');
assert.equal(crossOfferTitle(crossOfferType('MiLB', 'KBO')), '移籍オファー');
assert.match(careerMovement, /t:`NPBへ復帰：\$\{rec\.name\}`/);
assert.match(careerMovement, /\['KBO','CPBL','MiLB','MLB'\]\.includes\(S\.org\)/);
assert.match(careerMovement, /lv=o>=53\?'NPB1':'NPB2',candidate=salaryCandidate\(\{sourceLevel:S\.lv,targetLevel:lv,contractMult:1\}\),annualSalary=candidate\.annualSalary/);
assert.match(careerMovement, /s:`\$\{LV\[lv\]\.n\}契約｜年俸\$\{fmtMoney\(annualSalary\)\}`/);
assert.match(careerMovement, /contractNeedsRenewal\(S\.ct\)/);
assert.match(careerMovement, /complete\(\(\)=>\{context\.years\?\?=ri\(1,3\);signTo\('NPB',lv,rec\.teamId,context\.years,1,'RETURN',\{annualSalary,candidate,transaction:context\.transaction\}\)/);
assert.match(careerMovement, /t:'現在の球団に残留',main:true,f:finish/);

// v1.4.5追加回帰: NPB降格時のCPBLオファーは、移籍前階層から計算した表示年俸を契約へ引き継ぐ。
assert.match(careerMovement, /annualSalary=salaryCandidate\(\{sourceLevel:S\.lv,targetLevel:'CPBL1',contractMult:1\}\)\.annualSalary/);
assert.match(careerMovement, /s:`台湾プロ野球一軍契約｜年俸\$\{fmtMoney\(annualSalary\)\}`/);
assert.match(careerMovement, /signTo\('CPBL','CPBL1',undefined,undefined,undefined,undefined,\{annualSalary\}\)/);
assert.match(careerMovement, /\{t:LV\[targetLevel\]\.n\+'への降格を受け入れる',main:true,f:\(\)=>\{const S=getState\(\);const fromLv=S\.lv;S\.lv=targetLevel;reconcileAmericanCareer\(S\);applyDemotionSalary\(fromLv,targetLevel\)/);

// 再契約の資格・並びは保持し、NPB育成も同じ候補価格スナップショットを使用する。
assert.match(careerMovement, /pushPro\('NPB','NPB_DEV','NPB育成再契約'\)/);
assert.match(careerMovement, /candidate=salaryCandidate\(\{sourceLevel:S\.lv,targetLevel:lv,contractMult:1,transferType:'RELEASE_RECONTRACT'\}\)/);
assert.match(careerMovement, /s:`\$\{LV\[lv\]\.n\}契約｜年俸\$\{fmtMoney\(annualSalary\)\}`/);
assert.match(careerMovement, /signTo\(org,lv,rec\.teamId,1,1,'RELEASE_RECONTRACT',\{annualSalary,candidate\}\)/);
for (const route of [
  "pushPro('KBO','KBO1'", "pushPro('KBO','KBO2'",
  "pushPro('CPBL','CPBL1'", "pushPro('CPBL','CPBL2'",
  "pushPro('MiLB','A3'", "pushPro('MiLB','A2'", "pushPro('MiLB','A1'", "pushPro('MiLB','R'",
]) assert.ok(careerMovement.includes(route), route);

// 引退画面の通算成績表は横スクロール内で成績列を改行させない。
// UI-STAT-LAYOUT-01 batch 2: the retirement tables are built in ui/retirement-stats-view.js. The totals tables keep the scroll
// wrapper and nowrap cells (E5); the career chronology moved to the shared yearly view (E1/F1), so no career-team cell is produced.
const retirementStatsView = readSourceText(path.join(root, 'docs/src/ui/retirement-stats-view.js'));
assert.match(retirementStatsView, /class="career-table-scroll"/);
assert.match(retirementStatsView, /class="fin career-table[ "]/);
assert.match(baseCss, /\.career-table-scroll\{[^}]*overflow-x:auto/);
assert.match(baseCss, /table\.fin\.career-table th,table\.fin\.career-table td\{white-space:nowrap\}/);
assert.match(baseCss, /-webkit-line-clamp:2/);

console.log('Career movement policy checks passed.');

// NAME-01/07: the same actual acquisition prefix must change no career field or RNG.
const {execFileSync}=await import('node:child_process');
const {CareerMovement}=await import('../docs/src/engine/career-movement.js');
const {projectCopy02Batch1:projectCopy02}=await import('./support/copy-02-comparison.mjs');
const original=execFileSync('git',['show','38ed1bbd7a9752d8b12059ed31859620bcc0fdad:docs/src/engine/career-movement.js']).toString().replace(/from '([^']+)'/g,(_,spec)=>'from '+JSON.stringify(new URL(spec,new URL('../docs/src/engine/career-movement.js',import.meta.url)).href));
const {CareerMovement:OldMovement}=await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'));
for(const years of [5,6,7,13,14,15]){
 const run=Movement=>{
  const state={stage:'PRO',org:'NPB',lv:'NPB1',year:2035,orgTeamId:'NPB_CL_HAN',teamYears:years,npbYears:0,traits:{},champThisTeam:true,champTeam:'NPB_CL_HAN',lastD:0,honors:[],rngState:123,faElig:false};
  const cards=[],boards=[],stop=Error('END_OF_ACQUISITION_PREFIX'),paths={get NPB(){throw stop;}};
  const instance=new Movement({getState:()=>state,ovr:()=>60,LV:{NPB1:{top:true,statBucket:'NPB'}},PATHS:paths,teamNick:()=> 'AN',card:(...a)=>cards.push(a),board:v=>boards.push(v),rng:{R:()=>{throw Error('unexpected RNG');},ri:()=>{throw Error('unexpected RNG');},chance:()=>{throw Error('unexpected RNG');}}});
  assert.throws(()=>instance.movement(),error=>error===stop);
  return {state,cards,boards};
 };
 const old=run(OldMovement),now=run(CareerMovement);
 for(const card of now.cards)card[2]=projectCopy02(card[2]); // COPY-02 batch 1 (2.3.2): approved body wording only.
 for(const card of old.cards){if(card[1]==='隠し特性解放：神カード')card[1]='隠し特性解放：フランチャイズプレーヤー';if(card[1]==='隠しタイトル:ANミスター'){card[1]='隠しタイトル:ミスターストライプス';assert.equal(card[2].split('ミスターAN').length,2);card[2]=card[2].replace('ミスターAN','ミスターストライプス');}}
 assert.deepEqual(now,old,'NAME acquisition: full S/cards/board order unchanged except exact approved titles');
}
console.log('PASS 6 NAME acquisition boundary cases, exact S and no RNG');
