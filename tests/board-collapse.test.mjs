// UI-LAYOUT-COMBO-01 manual collapse (2.16.0): the mobile scoreboard toggle is always shown on the mobile layout,
// never auto-collapses or auto-expands on scroll, keeps its collapsed state until tapped again, and expands on the
// desktop shell (>=1100px wide and >=700px tall). The module is display only (no game state, storage or RNG).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextBoardCollapseState as next,BOARD_COLLAPSE_DESKTOP_QUERY} from '../docs/src/ui/board-collapse.js';

const open={collapsed:false},shut={collapsed:true};
let cases=0;const eq=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);cases++;};

eq(BOARD_COLLAPSE_DESKTOP_QUERY,'(min-width:1100px) and (min-height:700px)','desktop query');
eq(next(open,{active:true}),open,'active open stays open');
eq(next(shut,{active:true}),shut,'active collapsed stays collapsed');
eq(next(shut,{active:false}),open,'desktop shell or hidden board expands');
eq(next(open,{active:false}),open,'inactive open stays open');

// Display only: no game state, storage, RNG or engine import.
const source=readFileSync(new URL('../docs/src/ui/board-collapse.js',import.meta.url),'utf8');
assert.doesNotMatch(source,/\bimport\b|\bS\.|localStorage|sessionStorage|Math\.random|\b(?:R|ri|pick|chance)\s*\(/,'board-collapse.js stays display only');
const navigation=readFileSync(new URL('../docs/src/ui/navigation.js',import.meta.url),'utf8');
assert.match(navigation,/import \{ initBoardCollapse \} from '\.\/board-collapse\.js';/);
assert.match(navigation,/show\(\)\{collapse\?\.update\(\);/,'a new game syncs the board collapse state');
assert.match(navigation,/initBoardCollapse\(\{documentRef,board,onHeightChange:syncBoardHeight\}\)/,'a collapse syncs --game-header-height at once, not after the ResizeObserver');
assert.match(navigation,/if\(view!=='home'\)scrollViewTop\(\);/,'switching away from ホーム resets the view scroll to the top');
console.log(`board-collapse: ${cases} state cases and display-only checks passed.`);
