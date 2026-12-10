// UI-LAYOUT-COMBO-01 batch 1: state rule of the mobile scoreboard collapse (docs/src/ui/board-collapse.js).
// Collapse after scrolling past the expanded board; expand at the top (<=4px) or by the toggle; after a manual expand,
// collapse again only after a further 24px down-scroll from the lowest point; never while focus is inside the board;
// never on the desktop shell. The module is display only (no game state, storage or RNG).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextBoardCollapseState as next,BOARD_COLLAPSE_TOP_PX,BOARD_COLLAPSE_RESCROLL_PX,BOARD_COLLAPSE_DESKTOP_QUERY,BOARD_COLLAPSE_ALIGNED_EVENT,BOARD_COLLAPSE_RESTORED_EVENT} from '../docs/src/ui/board-collapse.js';

const open={collapsed:false,pinnedOpen:false,anchorY:null},shut={collapsed:true,pinnedOpen:false,anchorY:null};
const at=(y,extra={})=>({y,expandedHeight:186,active:true,focusInside:false,...extra});
let cases=0;const eq=(actual,expected,label)=>{assert.deepEqual(actual,expected,label);cases++;};

eq([BOARD_COLLAPSE_TOP_PX,BOARD_COLLAPSE_RESCROLL_PX,BOARD_COLLAPSE_DESKTOP_QUERY],[4,24,'(min-width:1100px) and (min-height:700px)'],'constants');
// Auto collapse only past the expanded height.
eq(next(open,at(186)),open,'at the expanded height: stay open');
eq(next(open,at(187)),shut,'past the expanded height: collapse');
eq(next(open,at(500,{focusInside:true})),open,'focus inside the board: stay open');
// Top and inactive layouts always expand.
eq(next(shut,at(4)),open,'top (<=4px): expand');
eq(next(shut,at(5)),shut,'just below the top: stay collapsed');
eq(next(shut,at(900,{active:false})),open,'desktop shell or hidden board: expand');
eq(next({collapsed:false,pinnedOpen:true,anchorY:300},at(0)),open,'top clears a manual expand');
// Manual expand: the first scroll after the toggle is the baseline (the browser may shift scrollY to keep the content).
const pinned={collapsed:false,pinnedOpen:true,anchorY:null};
eq(next(pinned,at(400)),{...pinned,anchorY:400},'baseline taken from the next scroll');
eq(next({...pinned,anchorY:400},at(424)),{...pinned,anchorY:400},'24px further: stay open');
eq(next({...pinned,anchorY:400},at(425)),shut,'more than 24px further: collapse again');
eq(next({...pinned,anchorY:400},at(350)),{...pinned,anchorY:350},'scrolling up lowers the baseline');
eq(next({...pinned,anchorY:350},at(374)),{...pinned,anchorY:350},'re-collapse counts from the lowest point');
eq(next({...pinned,anchorY:350},at(375)),shut,'24px below the lowest point: collapse');
eq(next({...pinned,anchorY:400},at(900,{focusInside:true})),{...pinned,anchorY:400},'focus inside the board: no re-collapse');
eq(next({...pinned,anchorY:400},at(900)),shut,'focus left: re-collapse');
// A collapsed board ignores the pinned flag.
eq(next({collapsed:true,pinnedOpen:true,anchorY:10},at(300)),{collapsed:true,pinnedOpen:false,anchorY:10},'collapsed clears the pinned flag');

// Display only: no game state, storage, RNG or engine import.
const source=readFileSync(new URL('../docs/src/ui/board-collapse.js',import.meta.url),'utf8');
assert.doesNotMatch(source,/\bimport\b|\bS\.|localStorage|sessionStorage|Math\.random|\b(?:R|ri|pick|chance)\s*\(/,'board-collapse.js stays display only');
const navigation=readFileSync(new URL('../docs/src/ui/navigation.js',import.meta.url),'utf8');
assert.match(navigation,/import \{ initBoardCollapse \} from '\.\/board-collapse\.js';/);
assert.match(navigation,/show\(\)\{collapse\?\.update\(\);/,'a new game starts from the current scroll position');
assert.match(navigation,/initBoardCollapse\(\{documentRef,board,onHeightChange:syncBoardHeight\}\)/,'a collapse syncs --game-header-height at once, not after the ResizeObserver');
// The game's two alignment scrolls announce their target under the same event name the collapse listens to.
const decision=readFileSync(new URL('../docs/src/ui/decision-presentation.js',import.meta.url),'utf8');
assert.ok(decision.includes(`new this.win.CustomEvent('${BOARD_COLLAPSE_ALIGNED_EVENT}'`),'decision-presentation.js dispatches the aligned event');
assert.equal((decision.match(/this\.announceAligned\(/g)||[]).length,2,'reveal() and the post-choice scrollIntoView both announce');
// Restoring the saved home position on return announces it under the event name the collapse listens to.
assert.ok(decision.includes(`new this.win.CustomEvent('${BOARD_COLLAPSE_RESTORED_EVENT}'`),'decision-presentation.js dispatches the restored event');
assert.ok(decision.includes('this.win.scrollTo(...saved.page);this.announceRestored(saved);'),'the home position restore announces itself');
assert.match(decision,/board:Boolean\(this\.doc\.getElementById\('board'\)\?\.classList\.contains\('is-collapsed'\)\)/,'the saved home position records the board state');
console.log(`board-collapse: ${cases} state cases and display-only checks passed.`);
