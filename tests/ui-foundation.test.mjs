import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
const game=fs.readFileSync(new URL('../docs/src/engine/game.js',import.meta.url),'utf8');
const careerMovement=fs.readFileSync(new URL('../docs/src/engine/career-movement.js',import.meta.url),'utf8');
const playerAbility=fs.readFileSync(new URL('../docs/src/engine/player-ability.js',import.meta.url),'utf8');
const navigation=fs.readFileSync(new URL('../docs/src/ui/navigation.js',import.meta.url),'utf8');
const ability=fs.readFileSync(new URL('../docs/src/ui/ability-view.js',import.meta.url),'utf8');
const record=fs.readFileSync(new URL('../docs/src/ui/record-view.js',import.meta.url),'utf8');
const player=fs.readFileSync(new URL('../docs/src/ui/player-detail.js',import.meta.url),'utf8');
const presenter=fs.readFileSync(new URL('../docs/src/ui/career-presenter.js',import.meta.url),'utf8');
const choicePrompt=fs.readFileSync(new URL('../docs/src/ui/choice-prompt.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../docs/styles/ui-navigation.css',import.meta.url),'utf8');

for(const id of ['board','log','act-toggle','act'])assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1,`${id} must be unique`);
for(const view of ['home','player','career'])assert.match(html,new RegExp(`data-main-panel="${view}"`));
assert.doesNotMatch(html,/data-main-panel="(?:ability|record)"/);
assert.doesNotMatch(html,/data-main-(?:view|panel)="action"|view-action|育成・行動/);
assert.ok(html.indexOf('id="log"')<html.indexOf('id="act-toggle"')&&html.indexOf('id="act-toggle"')<html.indexOf('id="act"'),'home DOM order must be log, act-toggle, act');
assert.match(css,/#view-home #log\{flex:1\}/);
assert.match(game,/function scrollAction\(\)\{scrollBottom\(\);\}/);
for(const tab of ['ability','traits'])assert.match(html,new RegExp(`data-player-tab="${tab}"`));
for(const tab of ['stats','achievements','contract','yearly'])assert.match(html,new RegExp(`data-career-tab="${tab}"`));
assert.match(html,/styles\/ui-navigation\.css/);
assert.match(game,/const navigation=initNavigation/);
for(const source of [navigation,ability,record,player]){
  assert.doesNotMatch(source,/from ['"]\.\.\/engine\/game\.js['"]/);
  assert.doesNotMatch(source,/\b(?:R|ri|pick|chance)\s*\(/);
}
assert.doesNotMatch(navigation,/\b(?:localStorage|sessionStorage|indexedDB)\b/);
assert.doesNotMatch(game,/uiState\s*:/);
assert.match(css,/#main-nav\{position:sticky;top:var\(--board-height,0px\);z-index:19/);
assert.match(navigation,/ResizeObserver\(syncBoardHeight\)/);
assert.match(careerMovement,/createIncentiveTerms\(\{org:S\.org,annualSalary:annual\}\)/);
assert.match(careerMovement,/candidate=\{\.\.\.base,contractMult:\.9\*injury,annualSalary:annual\}/);
assert.match(navigation,/const uiState=\{activeMainView:'home',activePlayerTab:'ability',activeCareerTab:'stats'\}/);
assert.doesNotMatch(navigation,/['"]action['"]|actionPending|actionExecuting|showAction|beginAction|completeAction/);
assert.match(navigation,/if\(view==='player'\)selectPlayer/);
assert.match(choicePrompt,/b\.onclick=\(\)=>\{const S=getState\(\);if\(S!==view\.state\|\|S\.year!==view\.year\|\|view\.accepted\)return;return this\.runWithResultView\(\(\)=>runChoiceAction/);
assert.match(playerAbility,/c\.onclick=\(\)=>\{if\(!live\(c\)\|\|!\(remaining\(\)===0\|\|keys\.every\(k=>S\.ab\[k\]>=80\)\)\)return;completed=true;recordInput\('a'\);return runWithResultView\(\(\)=>\{ archiveTraitResults\(\);actClear\(\); allocDone\(touchedKeys,dice\?true:false\); done\(\); \}\);\}/);
assert.match(playerAbility,/const live=element=>!completed&&getState\(\)===state&&S\.year===year&&careerSession\.choiceGeneration===generation&&element\.isConnected&&a\.contains\(element\)/);
assert.match(choicePrompt,/before=\$\('log'\)\.querySelectorAll\('\.card'\)\.length/);
assert.match(game,/onOpenPlayer:buildPlayerViewModel/);
assert.match(presenter,/abilities:POS_AB\[S\.pos\]\.map/);
assert.doesNotMatch(ability,/\b(?:R|ri|pick|chance)\s*\(/);
assert.doesNotMatch(ability,/\.onclick|addEventListener|<button/);
console.log('UI foundation static checks passed');
