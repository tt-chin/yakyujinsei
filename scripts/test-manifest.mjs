import {readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// One entry per executable; wider profiles replace, rather than repeat, quick runs.
const browserProfiles = {
  'bug-report-e2e': {quick:[],seconds:90,reason:'Report dialog only: real SQLite, mocked Email, desktop/mobile viewport and keyboard/fault/retry cases, unchanged complete S/RNG/save. No real Safari/cloud acceptance.'},
  'error-capture-e2e': {seconds:30,reason:'QA-REPLAY-01 2b: an uncaught error (choice error card first, unhandled rejection) asks once per page load; OK opens the bug report with the first line prefilled, キャンセル opens nothing; 1280/390 px, complete S/RNG and browser storage unchanged; report endpoint stubbed, nothing sent.'},
  'amateur-result-review-e2e': {quick:[],seconds:60,reason:'Four amateur review projections after legacy save hydration; P/IF PC/mobile, canvas formatting before measure/crop, live awards/pro stats/raw state/RNG preserved.'},
  'npb-fa-registration-e2e': {quick:[],seconds:60,reason:'NPB first/repeated FA qualification, read-only header and registration heading, native declaration/cancel/cache and clickable PC/mobile controls; P/IF at 390/844/1280.'},
  'american-service-e2e': {quick:[],seconds:90,reason:'Native US org/level, service accrual and actual arbitration/FA boundaries; exact declared deltas vs fixed pre-fix source, exact FA entry vs b8bc49, same-league candidate deltas only after entry, cache/no reroll, signing/trade/promotion/renewal.'},
  'season-summary-e2e': {quick:[],seconds:90,reason:'Exact-year unified season income/contract UI: native payment, promotion/demotion/renewal/transfer/retirement, raw complete S/RNG vs frozen pre-change source, historical isolation and mobile/theme/font layouts.'},
  'fa-market-presentation-e2e': {quick:[],seconds:120,reason:'Read-only FA table/sorting/card navigation, retained native choice handlers and exact frozen-baseline state/RNG before and after signing; zero offers unchanged.'},
  'ui-redesign-review-e2e': {quick:['--fixtures-only'],seconds:240,reason:'UI phase 5: native P/IF season and retirement summaries, 128 layouts, missing/signed salary and original DOM/state/RNG; two frozen-phase-4 natural careers in the complete entry.'},
  'ui-redesign-allocation-e2e': {quick:['--quick-representative'],seconds:120,reason:'UI phase 4: dedicated allocation, 128 viewport/theme/font layouts, original nodes/draft/scroll, exact phase-3 S/RNG and original DOM for native dice/point/carry/cap/undo/reset/once-only confirmation; UI-DICE-ALLOC-01 pips, markers, hover/focus preview, fly-in, labels and announcer, seven markers at 320-1280px, four-theme pip colours and projection negative controls; growth core unchanged except the approved read-only hist output line.'},
  'ui-redesign-decision-e2e': {quick:[],seconds:120,reason:'UI phase 3: stable decision identity/return/scroll/collapse, retained allocation nodes, double-click guard, committed result payload boundaries and unchanged error recovery; exact phase-2 S/RNG controls at P/IF allocation and events, 128 viewport/theme/font cases.'},
  'ui-redesign-shell-e2e': {quick:[],seconds:90,reason:'UI 2.0 phase 2: responsive shell, modal focus/inertness, keyboard tabs, allocation DOM identity and complete S/RNG across P/IF, breakpoint/short-window, theme/font matrix.'},
  'player-random-name-e2e': {seconds:120,reason:'Blank/typed names: isolated crypto draws, exact short P/IF state and RNG comparison, same-seed different names, real save/resume/year advance and PNG; no full career.'},
  'hof-retirement-policy-e2e': {seconds:180,reason:'Approved HOF-only deltas: full pre-retirement S/choice/RNG equality, P/IF deterministic replay and frozen-rule retirement oracle, no blanket ignore.'},
  'mid-year-resume-e2e': {quick:['--quick-representative'],seconds:60,reason:'UX-MOBILE-01 I-2: reload at undo/reset/first choice/allocation/choice/year end/year crossing/FA (and jersey cancel/pick/board-number) points, 続きから replays to the same S/rngState/cards/#act; whole interrupted career equals an uninterrupted one; fallback, other version, two tabs, delete, new career, retirement. Quick: probe33-1/IF at 390 px; full: also probe33-3/P at 1280 px and with the jersey dialogs at 320 px.'},
  'browser-save-store-e2e': {quick:[],seconds:15,reason:'Real IndexedDB revision, quota and stale-write fault checks.'},
  'browser-save-runtime-e2e': {quick:[],seconds:40,reason:'Real reload S/RNG, first-step failure/retry, two tabs and unavailable storage UI.'},
  'home-year-history-e2e': {seconds:300,reason:'Two long careers, native fixed-seed old/current comparison, legacy v2 load, v3 annual history and historical salary links on mobile/desktop.'},
  'browser-save-routes-e2e': {seconds:600,reason:'Every annual checkpoint in two natural and thirteen controlled career routes, exact S/RNG after real reload.'},
  'theme-color-e2e': {quick:[],seconds:30,reason:'UX-MOBILE-01 I-1: <meta name="theme-color"> equals the active theme --bg (themes.css resolver; rpg on the game page: its night page background) on load, after each preference switch and reload, and on the guide page; desktop/mobile, no career replay.'},
  'daily-seed-e2e': {quick:[],seconds:30,reason:'META-DAILY-01: 今日のシード fills the seed field with the Japan date taken when pressed (fixed clock, midnight crossing), draws nothing and writes no storage; starting with it equals typing the same seed (S, rngState, draw count); seed-only URL; 44px entry; desktop/mobile, no career replay.'},
  'mobile-readability-e2e': {quick:[],seconds:40,reason:'UX-MOBILE-01 I-1 batch 2: mobile layout (320/390px x 4 font sizes, all themes) keeps visible text at 12px or more and the save button, event card summary and seed input at 44px; desktop tokens unchanged; short play, no career replay.'},
  'dialog-back-e2e': {quick:[],seconds:40,reason:'UX-MOBILE-01 I-1 batch 3: history.back() closes each of the 7 dialogs with the same cleanup as Escape; other closers take the entry back; the ☰ menu hands its entry over; confirmed and unsaved starts keep ?seed=; <details> adds no entry; desktop/mobile, short play, no career replay.'},
  'information-dialog-e2e': {seconds:90,reason:'Shared help/update dialog: fixed regions, custom indicator, viewport/content resizing, scroll lock, focus and observer cleanup across mobile/desktop; no full-career replay.'},
  'income-display-e2e': {seconds:40,reason:'Native read-only income summary/detail/retirement/canvas, 30 role/viewport/financial fixtures with exact S/RNG checks.'},
  'smallschool-c-e2e': {seconds:600,reason:'C-school native initialization, immutable birth snapshots, retirement fixtures, three viewports and raw cross-version P/IF traces with exact new-version replay.'},
  'full-power-pitching-e2e': {args:['--part=fixtures'],seconds:180,reason:'Real pitching-plan callbacks, viewport/role matrix and TJ follow-up fixtures (29 cases) plus the IF unchanged control (4 complete career runs); approved full-power branch traces and exact replay. S01-S02 seeds run as separate entries; not a Quick entry.'},
  'full-power-pitching-yakyo-test-001-e2e': {args:['--part=yakyo-test-001'],seconds:380,reason:'full-power-pitching-e2e S01-S02 for yakyo-test-001: full, normal and energy-saving P, each old/current/repeat (9 complete career runs); not a Quick entry.'},
  'full-power-pitching-jp3-pitcher-02-e2e': {args:['--part=jp3-pitcher-02'],seconds:350,reason:'full-power-pitching-e2e S01-S02 for jp3-pitcher-02: full, normal and energy-saving P, each old/current/repeat (9 complete career runs); not a Quick entry.'},
  'international-personal-stats-e2e': {seconds:600,reason:'Tournament snapshots and result cards, T01-T14 browser matrix, six exact baseline S/RNG careers. No Quick profile.'},
  'design-tokens-02-e2e': {quick:[],seconds:15,reason:'UI-DESIGN-TOKENS-02: computed styles of the class-based team badge and retirement trait tags vs the pre-change inline styles, 4 themes x PC/mobile.'},
  'design-tokens-03-e2e': {quick:[],seconds:40,reason:'UI-DESIGN-TOKENS-03: share PNG drawn from CSS theme tokens vs the pre-change tree (standard/classic byte-identical with the 1.16.4 colors and generic fonts written, night/scoreboard changed) and probe colors vs themes.css, 4 themes x PC/mobile.'},
  'design-tokens-09-e2e': {seconds:130,reason:'Historical spacing oracle: current shared CSS on frozen ad8e77f UI runtime vs f8afd8e with independently rewritten spacing; 4 themes x 3 fonts x 2 densities, P/IF at 1280/390 and P at 360. UI 2.0 game-shell.css is intentionally absent; current runtime/layout is covered by ui-redesign-shell-e2e. No Quick profile.'},
  'design-tokens-07-e2e': {seconds:15,reason:'UI-DESIGN-TOKENS-07: share image waits for its web fonts (fake @font-face, no network): held, refused, hung (3 s timeout, no second wait) and empty stylesheet; fillText fonts are the --sans/--mono families; only the newer of two renders writes the container. No Quick profile.'},
  'trait-display-e2e': {seconds:180,reason:'All trait labels, acquisition-only explanation lifetime, retirement/PNG and exact P/IF S/RNG careers vs the post-modularization baseline ee0ae9e (TEST-BASELINE-REBASE-01).'},
  'stage10-risk-e2e': {seconds:240,reason:'Pre-refactor investigation: natural trait routes, overseas salary flow, explicit return faults and passive LEGACY traces. Desired-behaviour failures remain FAIL; no Quick profile.'},
  'stage6-ability-e2e': {seconds:120,reason:'Original allocation matrix and stale-callback safety assertions; expectations preserved.'},
  'stage6-state-transaction-e2e': {seconds:40,reason:'Native CORP reentry and explicit signing fault injection; not proof of a naturally reachable UI bug.'},
  'stage7-safety-e2e': {seconds:90,reason:'Current-session callbacks, CORP settlement faults/year boundary, signing redraw retry and next-year payment.'},
  'bug-act-01-02-e2e': {quick:['--quick-representative'], seconds:500},
  'kbo-renewal-e2e': {quick:['--quick-representative'], seconds:40},
  'draft-income-e2e': {quick:['--quick-representative'], comparison:'baseline', seconds:350},
  'contract-salary-e2e': {comparison:'compare', seconds:90},
  'display-preferences-e2e': {args:['--only-seed=yakyo-test-001,jp3-infielder-01'], comparison:'baseline', seconds:260},
  'event-system-e2e': {seconds:150},
  'event-fix-e2e': {seconds:15},
  'event-category-badge-e2e': {quick:[],seconds:20,reason:'EVT-01: real-career event prompt and result-card category badges (draw-time effective category, saved result category), 1280/390 px, all themes.'},
  'genre-themes-e2e': {quick:[],seconds:60,reason:'UI-THEME-STYLE-01 genre themes (slowlife, manga, rpg): board at 390/360/320/1280 x medium/xlarge x IF/P with the widest values (no overlap, cut text or page overflow, 44px 年俸 target that leaves the next cell clickable), readable disabled 確定, warning edge, outline of every dialog, rpg choice cursor (exactly one: keyboard focus, hover, first enabled) and focus rings, rpg 320 px xlarge content share against standard and long card/choice text readable line by line; each stylesheet changes no computed style in any other theme, and switching away restores every one.'},
  'note-layout-e2e': {quick:[],seconds:90,reason:'UI-LAYOUT-COMBO-01 batch 2: ★ tag of gold event headings on new, trait-archived and restored (pre-2.9.0 save) cards, never duplicated; note cards with tag + category badge and a table card in all themes x 390/375/320 x medium/large and the desktop shell (no overflow, overlap or cut text, level table cards, 44px primary button); two real careers (accessible name 重要イベント without ★, one-line dice label, retirement title face).'},
  'board-collapse-e2e': {quick:[],seconds:120,reason:'UI-LAYOUT-COMBO-01 batch 1: scoreboard band and mobile scroll collapse at the first dice allocation; all themes x 390/375/320 x medium/large: >=54% content at 390x844, no cut text, --board-height sync, toggle button (aria-expanded, Enter/Space, 44px, focus kept), 24px re-collapse, focus-inside guard, no-anchoring compensation, desktop shell never collapses.'},
  'board-menu-stacking-e2e': {quick:[],seconds:15,reason:'UI-BOARD-MENU-STACK-01: at the dice-allocation step (tallest #act) every board menu item is the hit target at 390/320/1280 px and タイトルに戻る opens its confirmation; precondition: #act overlaps the panel on phones'},
  'international-history-e2e': {quick:[],seconds:10,reason:'INT-01: キャリア → 実績 and the retirement 通算成績 card list played tournaments (collapsed, saved personal stats or 記録なし); none → no node; S unchanged; 1280/390 px, all themes.'},
  'injury-risk-e2e': {quick:[],seconds:20,reason:'INJ-UI-01: 選手 → 能力 and the desktop sidebar show 健康診断時の故障リスク (forecast, 判定済み, year start before phasePre, rehab) with a collapsed breakdown; a real season checks the shown value equals the judged 故障率; S unchanged; 1280/390 px, all themes.'},
  'event-history-e2e': {quick:[],seconds:40,reason:'EVT-01 E3: real-career キャリア → 年度別 event rows (every occurrence, saved category, 今季 row), collapsed/expanded inside the scroll box, 1280/390 px, all themes.'},
  'stat-layout-e2e': {quick:[],seconds:60,reason:'UI-STAT-LAYOUT-01: real-career P/IF 成績 summary (sidebar and 選手 → 能力) and キャリア → 年度別 table (≥1100px) / season cards equal the saved stats; fixtures for full-rest, traded, AB 0, no level total, amateur; 1280/390/320 px, 2 fonts, all themes; width crossing, keyboard, S/RNG unchanged.'},
  'stat-layout-retirement-e2e': {quick:[],seconds:15,reason:'UI-STAT-LAYOUT-01 batch 2: endGame on P (HOF ballot, not first-ballot) / IF (第二の人生) fixtures at 390/1280 leaves complete S and every RNG value equal to pre-change career-retirement.js (baseline 1e7d62d).'},
  'global-contract-market-e2e': {args:['--quick'], seconds:30},
  'hof-first-ballot-e2e': {seconds:50},
  'jersey-e2e': {seconds:20,reason:'PLY-01 jersey numbers: natural P/C/IF/OF entries, dialog/menu/B1, J2 resume, new career over a save, D4 legacy saves from 5910421 and 75ab10b, B6 tamper, fixture transfers; full R/rngState vs baseline. No Quick profile.'},
  'game-view-dom-e2e': {seconds:300,reason:'OOP phase 2 GameView guard: P/IF fixed-seed careers at 1280/390, per-step #log/#act/#board DOM, S and RNG count identical to fixed baseline 2a11a64. No Quick profile.'},
  'npb-return-e2e': {seconds:90},
  'npb-return-rng-e2e': {args:['--rng-only'], seconds:10},
  'replay-share-theme-e2e': {args:['--ui-only'], seconds:30},
  'share-image-intl-e2e': {seconds:40,reason:'UI-STAT-LAYOUT-01 batch 2 (PR #165 review): share-image 国際大会通算 table for P/IF, ordinary and 20-digit totals at 1280/390: intlColumns header/order, formatStat values, no overlap, inside margins, right-aligned, 9..13px (extreme totals step down), rule before rates; texts outside the band and image size identical to 5c5f281.'},
  'salary-detail-posting-fee-e2e': {seconds:30,reason:'COPY-02 batch 3 #18 (2.7.1): 年俸の内訳 posting fee row at 320/390/1280px x medium/large font, ordinary and 11-digit fees: exact label and value+note, value on a full-width row below a one-line label, every contract label one line without overflow, value not clipped and above the next label, inside the dialog content box, no dialog/page horizontal overflow; no row without a fee.'},
  'salary-history-e2e': {args:['--ui-only'], seconds:20},
  'trait-system-e2e': {args:['--ui-only'], seconds:30},
  'championship-intl-e2e': {args:['--ui-only'], seconds:30},
};
const nonTests = {
  'support/replay.mjs': ['support','QA-REPLAY-01 choice-sequence format, validation, shared record/replay page hook and state diff; consumed by qa-replay-e2e.'],
  'support/fuzz.mjs': ['support','QA-FUZZ-01 random-strategy chooser (own PRNG) and invariant checks V1-V7, appended after the QA-REPLAY page hook; consumed by qa-fuzz-e2e.'],
  'support/representative-test-args.mjs': ['support','Validate representative E2E arguments before starting a browser or server.'],
  'support/bug-report-env.mjs':['support','Real SQLite schema with simulated Email transport; fault injection for bug-report tests only.'],
  'support/browser-cleanup.mjs': ['support','Bound only browser-profile cleanup after disconnection; connected timeouts and real close errors remain fatal.'],
  'support/npb-registration-comparison.mjs': ['support','Pre-2.3.4 unexercised NPB histories only: independently validate every registration field and derived flag before projection; verify original raw digests, preserve other state/money/actions/RNG, never use for same-version replay. A self-contained twin (pinned by its unit test) projects before in-page digests; the career walker projects every game state against the baseline at the same path and leaves rejected/unmatched states visible.'],
  'support/ui-version-comparison.mjs': ['support','Require current release state and birth version stamps; validate frozen 2.0.0 config alignment in UI-only comparisons; retain complete snapshots including all metadata, gameplay and RNG.'],
  'support/reader-disclosure.mjs': ['support','Native summary click and visible original body with complete state/RNG invariance; no forced DOM changes or archived-description bypass.'],
  'support/allocation-comparison.mjs': ['support','Validates phase-4 allocation presentation before legacy action/choice/text comparisons. Original states, RNG and historical baselines remain strict.'],
  'support/decision-dom-comparison.mjs':['support','Validates approved phase-3 reader wrappers, committed event effects and decision metadata before reconstructing historical DOM; no S/RNG projection.'],
  'support/copy-01-comparison.mjs':['support','COPY-01 batch 2 (2.2.1): maps the approved new Japanese wording back to the old text on the candidate side of historical DOM/text comparisons only; no S/RNG projection, every other string stays strict.'],
  'support/npb-window-carry-source.mjs':['support','D1 (2.3.6): reverts the NPB1 window carry by exact text, each once, in career-movement.js source freezes; behaviour is tested natively by npb-window-carry.test. No S/RNG projection.'],
  'support/stat-layout-comparison.mjs':['support','UI-STAT-LAYOUT-01 batch 2: reverts the three approved career-retirement.js edits to the 1e7d62d text, each exactly once, for source freezes; tokenizes the approved retirement stat tables (キャリア年表, 通算成績, 国際大会通算) on both sides of historical DOM compares and reports per-side counts.'],
  'support/kbo-futures-comparison.mjs':['support','COPY-KBO-FUTURES-01 (2.17.2): maps the KBO2 name KBOフューチャーズ back to the pre-2.17.2 KBOフューチャース in recorded exact careers (actions, step states and their recomputed hashes, final state); throws if the candidate already holds the old spelling. Used by trait-display-e2e.'],
  'support/copy-02-comparison.mjs':['support','COPY-02 batch 1 (2.3.2): maps the approved new narrative wording (contract, trade, hidden trait/title bodies, retirement release, fan board, second career) back to the pre-2.3.2 text; source files revert each pair exactly once, rendered text maps the pairs that appear; no S/RNG projection, every other string stays strict. COPY-02 batch 2 (2.4.1): the same contract for the terminology pairs (サイコロ, 潜在能力上限, 来季, full-width parentheses, retirement table title), plus a text-only pair and a 大器晩成-scoped rule in rendered mode; COPY-02 batch 4 (2.7.2): the same contract for the approved romance-event wording in player-romance.js (source freeze in salary-flow.test); rendered mode also maps tag-stripped text, the removed space before a name and the 熱愛報道 sentence between template values. copy02ProjectionSource composes batches 4, 2 and 1 in that order for page injection.'],
  'support/ui-shell-comparison.mjs':['support','Frozen approved UI 2.0 board markup projection; exact new summary/structure validation before historical board comparison. No S/RNG exclusions.'],
  'support/approved-hof-comparison.mjs':['support','Strict approved-retirement comparison used by dedicated unit and E2E tests; not a standalone suite.'],
  'support/source-text.mjs': ['support','Strict UTF-8 source reader; CRLF-to-LF normalization only for source comparisons. Never normalizes frozen hash/binary evidence.'],
  'support/module-calls.mjs': ['support','OOP plan §2ww: a historical baseline that still declares the game.js names gets the hook verbatim; the current source gets the module calls, each name rewritten an exact number of times.'],
  'support/share-batch3.mjs': ['support','UI-LAYOUT-COMBO-01 batch 3: normalizes the approved share-image header band, ★ capsules, income faces and 34px shift on both sides, and compares per-section pixel rows outside the approved bands.'],
  'support/board-collapse.mjs': ['support','UI-LAYOUT-COMBO-01: expands the collapsed phone scoreboard with its toggle before E2E steps use board-only controls; no-op on expanded boards and older pages.'],
  'support/board-menu.mjs': ['support','Native header menu interaction and E2E assertions; preserves historical visible-button controls.'],
  'support/approved-school-oracle.mjs': ['support','Explicit approved C-school/COPY positive-control overlay; never an old-bug negative oracle. Raw old/new traces remain separate.'],
  'support/baseline-initial-potential.mjs': ['support','Approved birth-potential adapter for positive historical UI comparisons; unadapted fixed-seed S/R proof stays separate. Not executable.'],
  'support/stage6-browser.mjs': ['support','Test-only native browser fixture and state/RNG/DOM trace; imported by Stage 6 probes.'],
  'support/first-difference.mjs': ['support','Read-only first-difference diagnostic, imported by historical E2E controls.'],
  'support/telegraph-projection.mjs': ['support','UX-TELEGRAPH-01: drops only <small> hints marked [data-telegraph] from captured button text / #act markup on both sides of historical comparisons; throws when a marked hint is not found.'],
  'support/display-name-comparison.mjs': ['support','Exact approved display-name pairs for DOM/layout comparisons; no state or RNG projection. Tested by career-traits.test.'],
  'support/dom-snapshot.mjs': ['support','Browser-side per-step #log/#act/#board DOM, S and RNG snapshot; imported by game-view-dom-e2e.'],
  'support/rng-instrument.mjs': ['support','E2E RNG call counter: careerRng.onDraw on current game.js, legacy R text replace on old baselines; throws on miss.'],
  'support/career-session-access.mjs': ['support','E2E hook accessor __cs for career flow state: careerSession.<name> on current game.js, bare bindings on old baselines; throws on miss.'],
  'support/overlay-hook.mjs': ['support','E2E hook injection point: before the overlay IIFE end on old baselines, one shared block at module end once the overlay is unwrapped; throws on miss.'],
  'support/theme-colors.mjs': ['support','Node resolver for themes.css base colors + color-mix() rules (UI-DESIGN-TOKENS-05); throws on unsupported syntax. Imported by theme/share tests.'],
  'retirement-hof-test-support.mjs': ['support','Imported VM fixtures; not an executable test.'],
  'retirement-hof-analysis.mjs': ['analysis','Requires approved captured pilot/vote input; rewrites historical report data. Run explicitly outside automatic profiles.'],
  'retirement-hof-report.mjs': ['report','Rewrites historical approved report; not an automatic regression.'],
  'fixed-seed-regression.json': ['fixture','Historical fixture, not currently imported; preserve for external consumers.'],
  'fixtures/draft-income-routes.json': ['fixture','Recorded positive and negative route choices, consumed by draft-income E2E.'],
};
// Node flags by `${process.platform}-${process.arch}` (TEST-EVENT-SIGSEGV-01): Node 24.14/24.15 on macOS arm64 crashes intermittently
// (SIGSEGV in the Sparkplug prologue under vm.runInContext). Parallel-32 runs without/with --no-sparkplug: 294e4be 62/1,280 vs 0/320;
// 2026-11-28 (3885d83 tree) 23/1,280 vs 0/1,280; see scripts/TESTING.md. NODE_OPTIONS rejects the flag, and Linux CI gets none.
const nodeArgsByPlatform = {'event-integration.test':{'darwin-arm64':['--no-sparkplug']}};
export function nodeArgsFor(entry,key=process.platform+'-'+process.arch){ return entry.nodeArgsByPlatform?.[key]||[]; }
export function inventory(root) {
  const files = readdirSync(new URL('tests/',root), {recursive:true,withFileTypes:true})
    .filter(f=>f.isFile()).map(f=>path.relative(fileURLToPath(root),path.join(f.parentPath,f.name)).replaceAll('\\','/')).sort();
  const entries=files.map(file=>{
    const relative=file.slice(6), id=relative.replace(/\.mjs$|\.json$/,'');
    if (nonTests[relative]) return {id,file,category:nonTests[relative][0],modes:[],reason:nonTests[relative][1],dependencies:'data/consumer',seconds:0,network:false,browser:false};
    if (relative==='qa-fuzz-e2e.mjs') return {id,file,category:'random-strategy/full-career invariants',modes:['audit'],args:[],seconds:120,browser:true,network:'loopback + Google Fonts CDN',dependencies:'Node + Playwright + browser',reason:'QA-FUZZ-01: 8 random-strategy careers (P/C/IF/OF x2, fuzz seed 1) with invariants V1-V7 (errors, deadlock/livelock, year/age, ability 1-80, money totals non-negative safe integers, year-start save round trip, no check draws); QA-REPLAY 2a: the jersey dialog is answered at random and every case replays the product v2 record identically; audit only (user decision 2026-12-13).'};
    if (relative==='qa-replay-e2e.mjs') return {id,file,category:'fixed-seed/full-career replay',modes:['audit'],args:[],seconds:120,browser:true,network:'loopback + Google Fonts CDN',dependencies:'Node + Playwright + browser',reason:'QA-REPLAY-01 phase 1: record P/IF careers, replay the choice sequence, require identical state/RNG; audit only (user decision 2026-12-12).'};
    if (relative==='retirement-hof-pilot.mjs') return {id,file,category:'fixed-seed/full-career analysis',modes:['audit'],args:['--seeds=hof111-pilot-01,hof111-pilot-04','--strategy=balanced-stay'],seconds:60,browser:true,network:'loopback + Google Fonts CDN',dependencies:'Node + Git + Playwright + browser',reason:'Two P/IF careers plus replay; not the 4,000-career balance acceptance.'};
    const profile=browserProfiles[id];
    if(profile) return {id,file,category:'Playwright E2E / integration / fixed-seed',modes:profile.quick?['quick','full','audit']:['full','audit'],browser:true,network:'loopback + Google Fonts CDN',dependencies:'Node + Git full history + Playwright + browser; UI requests external Google Fonts',...profile};
    if(relative.endsWith('.test.mjs') || ['career-movement-policy.mjs','domestic-tournament-policy.mjs','hall-of-fame-policy.mjs','salary-promotion-policy.mjs','verify-modularization.mjs'].includes(relative)) {
      const source=readFileSync(new URL(file,root),'utf8');
      const category=id.includes('fixed-seed')?'fixed-seed / static':/node:vm|runInNewContext|integration|salary-flow/.test(source+' '+id)?'integration / native fixture / static':/\.\.\/docs.*(?:from|import)/.test(source)?'unit / static':'unit / static (see source assertions)';
      return {id,file,category,modes:['quick','full','audit'],seconds:2,...(nodeArgsByPlatform[id]?{nodeArgsByPlatform:nodeArgsByPlatform[id]}:{}),dependencies:'Node + repository files'+(/execFileSync|node:child_process/.test(source)?' + Git history':''),browser:false,network:false};
    }
    throw Error('Unclassified tests file: '+file);
  });
  return entries.map(e=>({...e,historicalRefs:e.file.endsWith('.mjs')?[...new Set([...readFileSync(new URL(e.file,root),'utf8').matchAll(/(?:baseline\w*\s*=\s*|\|\|\s*|git[^\n]*?show[^\n]*?)['"`]([0-9a-f]{7,40})(?::docs)?['"`:]?/gi)].map(m=>m[1]))]:[]}));
}
export const manual = [
  {id:'legacy-career-benchmarks',reason:'Original unflagged historical careers remain individually runnable. Routine full uses focused UI/fixture flags for five overlapping feature suites; contemporary complete-state/RNG careers run in ACT, contract, draft, display and event suites, not repeated in every old feature benchmark.'},
  {id:'hof-4000-careers',reason:'Explicit opt-in research only; requires reaching all league buckets and hours/days of sampling. The current 25-seed pilot is NOT a 4,000-career generator.'},
  {id:'real-devices-and-share-sheet',reason:'Physical iPhone/Android and native share permissions required; Chromium widths cannot substitute.'},
  {id:'cloudflare-preview',reason:'Separate explicit --preview=<URL> E2E invocation and deployment content verification; automatic CI uses loopback, not an unverified mutable URL.'},
];
