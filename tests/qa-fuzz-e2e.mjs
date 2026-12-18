// QA-FUZZ-01 (tasks/QA_FUZZ_PLAN.md): play full careers with a random strategy (own PRNG, separate from the game RNG)
// through the production browser engine and check invariants V1-V7 on every step / year start. A failing case writes
// seed + fuzz seed + its choice sequence (QA-REPLAY format) so the same fuzz seed reproduces it. Audit only
// (user decision 2026-12-13). Defaults: 2 cases per position (8), fuzz seed 1; --count=<per position>,
// --fuzz-seed=<n>, --positions=P,C,IF,OF and --output=<dir> for larger local runs.
// QA-REPLAY 2a: every case also checks the product's own v2 record (choice-recorder.js) step by step against the
// fuzz steps and replays it in a fresh page; final state, pre-endGame state, checkpoints and RNG must be identical.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {VERSION} from '../docs/src/config.js';
import {instrumentRng} from './support/rng-instrument.mjs';
import {SEQUENCE_FORMAT, POSITIONS, validateSequence, validateProductSequence, firstDifference, pageHook} from './support/replay.mjs';
import {CHOICE_STEP} from '../docs/src/engine/choice-recorder.js';
import {FuzzError, caseSeed, fuzzHook} from './support/fuzz.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const KNOWN_ARGS = ['playwright', 'browser', 'count', 'fuzz-seed', 'positions', 'seeds', 'output'];
for (const a of process.argv.slice(2)) assert.ok(KNOWN_ARGS.some(k => a.startsWith(`--${k}=`)), `unknown argument ${a} (known: ${KNOWN_ARGS.join(', ')})`);
const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.slice(n.length + 3);
const {chromium} = createRequire(import.meta.url)(arg('playwright') || 'playwright');
const COUNT = Number(arg('count') || 2), FUZZ_SEED = arg('fuzz-seed') || '1';
const positions = (arg('positions') || POSITIONS.join(',')).split(',');
assert.ok(Number.isSafeInteger(COUNT) && COUNT > 0, '--count must be a positive integer');
assert.ok(positions.length && positions.every(p => POSITIONS.includes(p)), '--positions must be P,C,IF,OF');
const NAMES = {P: '投山翔太', C: '強肩剛', IF: '守田巧', OF: '走川隼人'};
const CASES = positions.flatMap(pos => Array.from({length: COUNT}, (_, i) => {
  const n = POSITIONS.indexOf(pos) * 1000 + i;
  return {seed: `qa-fuzz-${FUZZ_SEED}-${n}`, pos, name: NAMES[pos], strategySeed: caseSeed(FUZZ_SEED, n)};
})).filter(c => !arg('seeds') || arg('seeds').split(',').includes(c.seed));
// The product keeps 24 characters of a seed (game.js normalizeSeed); longer case seeds would collide.
for (const c of CASES) assert.ok([...c.seed].length <= 24, `case seed ${c.seed} exceeds 24 characters; use a shorter --fuzz-seed`);
assert.ok(CASES.length > 0, 'no case selected');
// Each case must finish well inside the runner timeout max(180, seconds*4) = 480 s for the 8 default cases:
// CASE_MS bounds the whole case, the fuzz run and the product replay together.
const STEP_LIMIT = 4000, CASE_MS = 45000, EVAL_MS = 15000, WAIT_LIMIT = 20;
const outputDir = path.join(arg('output') || path.join(os.tmpdir(), 'yakyujinsei-qa-fuzz'), `run-${FUZZ_SEED}-${Date.now()}`);
const sha = v => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');
// A synchronous hang inside the page never returns from evaluate; bound every page call.
async function bounded(promise, ms, code) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new FuzzError(code, {ms})), ms); })]); }
  finally { clearTimeout(timer); }
}

const server = createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
    if (rel.includes('..')) throw Error('path');
    let body = await readFile(path.join(root, 'docs', rel));
    if (rel === 'src/engine/game.js') body = instrumentRng(body.toString(), '__rngCalls') + pageHook + fuzzHook;
    res.setHeader('Content-Type', rel.endsWith('.js') ? 'text/javascript; charset=utf-8' : rel.endsWith('.css') ? 'text/css' : rel.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({channel: arg('browser') || 'chrome', headless: true});

// Product step expected for one fuzz step (same mapping as qa-replay-e2e); options match by their choice-view index.
// FA comparison sort headers (data-fa-sort) only reorder the table and change no state, so the product records none.
function productStepFor(h) {
  if (h.kind === 'ROW') return `r:${h.key}`;
  if (h.kind === 'JERSEY') return `j${h.value}`;
  if (/元に戻す/.test(h.label)) return 'u';
  if (/すべてリセット/.test(h.label)) return 'x';
  if (/^(確定|能力が上限)/.test(h.label)) return 'a';
  return h.option >= 0 ? `c${h.option}` : null;
}

// Every Playwright call on a case page (newPage, navigation, waits, locator actions, evaluate) is bounded by EVAL_MS;
// runCase bounds the whole case, the product replay included, by CASE_MS. Timeouts and page errors record ctx.phase.
async function openPage(ctx) {
  // A page that opens only after the case was abandoned is closed at once.
  const opening = browser.newPage();
  opening.then(p => { if (ctx.abandoned) p.close().catch(() => {}); }, () => {});
  const page = await bounded(opening, EVAL_MS, 'FUZZ_PAGE_HANG'), errors = [];
  ctx.pages.push(page);
  page.setDefaultTimeout(EVAL_MS);
  page.setDefaultNavigationTimeout(EVAL_MS);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || /SAVE_CAPTURE_REJECTED/.test(m.text())) errors.push(m.text()); });
  const clean = () => { if (errors.length) throw new FuzzError('FUZZ_PAGE_ERROR', {phase: ctx.phase, errors: errors.slice(0, 5)}); };
  const call = (fn, value) => bounded(page.evaluate(fn, value), EVAL_MS, 'FUZZ_PAGE_HANG');
  return {page, clean, call};
}

// Replays the product's v2 record in a fresh page through the QA-REPLAY hook (window.__qr.replay2).
async function replayProduct(product, caseBegin, ctx) {
  ctx.phase = 'product replay';
  const begin = Date.now(), {page, clean, call} = await openPage(ctx);
  try {
    await page.goto(base + '/?seed=' + encodeURIComponent(product.start.seed));
    await page.waitForFunction(() => !document.querySelector('#btn-start').disabled && window.__qf?.codec);
    await page.locator('#seg-pos [data-v="' + product.start.pos + '"]').click();
    await page.locator('#in-name').fill(product.start.name);
    await page.locator('#btn-start').click();
    let n = 0, waiting = 0, last = null;
    while (n < product.steps.length) {
      if (Date.now() - caseBegin > CASE_MS) throw new FuzzError('FUZZ_TIMEOUT', {phase: 'product replay', ms: CASE_MS, step: n, last});
      const r = await call(s => window.__qr.replay2(s), product.steps[n]);
      clean();
      if (r.status === 'action') { n++; waiting = 0; continue; }
      if (r.status === 'done') { n++; break; }
      if (r.status === 'dialog') throw new FuzzError('FUZZ_PRODUCT_REPLAY_DIALOG', {step: n, expected: product.steps[n]});
      last = r;
      if (++waiting > WAIT_LIMIT) throw new FuzzError('FUZZ_PRODUCT_REPLAY_DIVERGED', {step: n, expected: product.steps[n], actual: r.actual || r.status});
      await page.waitForTimeout(100);
    }
    ctx.phase = 'product replay end';
    await page.waitForTimeout(500);
    clean();
    const observed = await call(() => window.__qr.get());
    if (!observed.state.done || n < product.steps.length) throw new FuzzError('FUZZ_PRODUCT_REPLAY_DIVERGED', {reason: 'sequence and career end differ', consumed: n, steps: product.steps.length, done: observed.state.done, year: observed.state.year});
    return {observed, seconds: (Date.now() - begin) / 1000};
  } finally { await Promise.race([page.close(), new Promise(r => setTimeout(r, 5000))]); }
}

async function runCase(input) {
  const begin = Date.now(), steps = [], ctx = {phase: 'open', abandoned: false, pages: []};
  const play = async () => {
    const {page, clean, call} = await openPage(ctx);
    await page.goto(base + '/?seed=' + encodeURIComponent(input.seed));
    await page.waitForFunction(() => !document.querySelector('#btn-start').disabled && window.__qf?.codec);
    await call(s => window.__qf.init(s), input.strategySeed);
    await page.locator('#seg-pos [data-v="' + input.pos + '"]').click();
    await page.locator('#in-name').fill(input.name);
    await page.locator('#btn-start').click();
    clean();
    ctx.phase = 'play';
    let waiting = 0, status;
    for (let i = 0; i < STEP_LIMIT; i++) {
      // Steps are copied to Node after every batch so a later hang still leaves the sequence on disk.
      const batch = await call(from => { let s; for (let k = 0; k < 8; k++) { s = window.__qf.step(); if (s !== 'action') break; }
        return {status: s, steps: window.__qr.steps.slice(from), violation: window.__qf.violation, year: window.__qf.lastYear}; }, steps.length);
      steps.push(...batch.steps);
      status = batch.status;
      clean();
      if (status === 'done') break;
      if (status === 'violation') throw new FuzzError(batch.violation.code, batch.violation.detail);
      if (status === 'dialog') throw new FuzzError('FUZZ_UNSUPPORTED_DIALOG', {step: steps.at(-1)});
      if (status === 'waiting') { if (++waiting > WAIT_LIMIT) throw new FuzzError('FUZZ_DEADLOCK', {year: batch.year}); await page.waitForTimeout(100); } else waiting = 0;
      if (Date.now() - begin > CASE_MS) throw new FuzzError('FUZZ_TIMEOUT', {phase: ctx.phase, ms: CASE_MS});
    }
    if (status !== 'done') throw new FuzzError('FUZZ_STEP_LIMIT', {limit: STEP_LIMIT});
    ctx.phase = 'final';
    await page.waitForTimeout(500);
    clean();
    const fin = await call(() => window.__qf.final());
    if (fin.violation) throw new FuzzError(fin.violation.code, fin.violation.detail);
    const observed = await call(() => window.__qr.get());
    assert.equal(observed.state.seed, input.seed, 'played seed equals the case seed');
    assert.equal(JSON.stringify(observed.steps), JSON.stringify(steps), 'Node-side step copy equals the page record');
    assert.equal(observed.draws.length, observed.calls, 'harness consistency: draw log and call counter agree');
    // V6 ran for every year start, the opening year included (career-entry startNew -> startYear -> capture).
    const saved = new Set(fin.saves.map(s => s.year)), missing = fin.years.map(y => y.year).filter(y => !saved.has(y));
    assert.deepEqual(missing, [], `V6: year-start save not checked for ${missing.join(',')}`);
    const sequence = validateSequence({format: SEQUENCE_FORMAT, schemaVersion: 1, gameVersion: VERSION, start: {seed: input.seed, pos: input.pos, name: input.name}, steps, checkpoints: observed.checkpoints});
    if (ctx.abandoned) return null;
    await writeFile(path.join(outputDir, `sequence-${input.seed}-${input.pos}.json`), JSON.stringify({...sequence, fuzzSeed: FUZZ_SEED, strategySeed: input.strategySeed}));
    // QA-REPLAY 2a: the product recorded one step per fuzz step, and its record replays to the same career.
    // Written before validation so an invalid record is still on disk as the product kept it.
    if (ctx.abandoned) return null;
    await writeFile(path.join(outputDir, `product-${input.seed}-${input.pos}.json`), JSON.stringify(observed.product));
    let product;
    try { product = validateProductSequence(observed.product, {stepPattern: CHOICE_STEP}); }
    catch (e) { throw new FuzzError('FUZZ_PRODUCT_SEQUENCE_INVALID', {reason: e.detail?.reason || e.message}); }
    if (JSON.stringify(product.start) !== JSON.stringify(sequence.start)) throw new FuzzError('FUZZ_PRODUCT_MISMATCH', {reason: 'start', product: product.start, fuzz: sequence.start});
    const recorded = steps.filter(h => !h.sort);
    if (product.steps.length !== recorded.length) throw new FuzzError('FUZZ_PRODUCT_MISMATCH', {reason: 'step count', product: product.steps.length, fuzz: recorded.length, sortClicks: steps.length - recorded.length});
    recorded.forEach((h, n) => { const want = productStepFor(h); if (!want || product.steps[n] !== want) throw new FuzzError('FUZZ_PRODUCT_MISMATCH', {step: n, product: product.steps[n], want, fuzz: h}); });
    const rep = await replayProduct(product, begin, ctx);
    for (const [label, a, b] of [['final state', observed.state, rep.observed.state], ['pre-endGame state', observed.before, rep.observed.before], ['checkpoints', observed.checkpoints, rep.observed.checkpoints]]) {
      const at = firstDifference(a, b);
      if (at) throw new FuzzError('FUZZ_PRODUCT_REPLAY_STATE', {label, at});
    }
    if (!observed.before) throw new FuzzError('FUZZ_PRODUCT_REPLAY_STATE', {label: 'pre-endGame state not captured'});
    if (rep.observed.rngState !== observed.rngState || rep.observed.calls !== observed.calls || sha(rep.observed.draws) !== sha(observed.draws))
      throw new FuzzError('FUZZ_PRODUCT_REPLAY_RNG', {rngState: [observed.rngState, rep.observed.rngState], calls: [observed.calls, rep.observed.calls]});
    return {seed: input.seed, pos: input.pos, fuzzSeed: FUZZ_SEED, strategySeed: input.strategySeed, steps: sequence.steps.length,
      years: fin.years.length, finalAge: observed.state.age, stage: observed.state.stage, lv: observed.state.lv, rngCalls: observed.calls,
      savesChecked: fin.saves.length, maxSaveBytes: Math.max(...fin.saves.map(s => s.bytes)), sequenceDigest: sha(sequence.steps),
      finalStateDigest: sha(observed.state), sortClicks: steps.length - recorded.length, jerseySteps: product.steps.filter(t => t[0] === 'j'), productReplaySeconds: rep.seconds,
      seconds: (Date.now() - begin) / 1000};
  };
  try {
    // A case past its deadline is abandoned; closing its pages in finally ends what is still running.
    const playing = play();
    playing.catch(() => {});
    return await bounded(playing, CASE_MS, 'FUZZ_TIMEOUT');
  } catch (caught) {
    ctx.abandoned = true;
    let error = caught;
    if (error?.name === 'TimeoutError') error = new FuzzError('FUZZ_PAGE_HANG', {phase: ctx.phase, ms: EVAL_MS, message: String(error.message).split('\n')[0]});
    else if (error instanceof FuzzError && error.detail && typeof error.detail === 'object' && !Array.isArray(error.detail) && !('phase' in error.detail)) error = new FuzzError(error.code, {phase: ctx.phase, ...error.detail});
    const file = path.join(outputDir, `failure-${input.seed}-${input.pos}.json`);
    await writeFile(file, JSON.stringify({error: error.code || 'FUZZ_HARNESS_ERROR', message: error.message, detail: error.detail ?? null,
      fuzzSeed: FUZZ_SEED, strategySeed: input.strategySeed,
      sequence: {format: SEQUENCE_FORMAT, schemaVersion: 1, gameVersion: VERSION, start: {seed: input.seed, pos: input.pos, name: input.name}, steps}}));
    error.file = file;
    throw error;
  } finally { await Promise.race([Promise.all(ctx.pages.map(p => p.close().catch(() => {}))), new Promise(r => setTimeout(r, 5000))]); }
}

const results = [], failures = [];
try {
  await mkdir(outputDir, {recursive: true});
  for (const input of CASES) {
    try {
      const row = await runCase(input);
      results.push(row);
      console.error(`${row.seed}/${row.pos}: ${row.steps} steps, ${row.years} years, age ${row.finalAge} ${row.lv}, RNG ${row.rngCalls}, saves ${row.savesChecked} (max ${row.maxSaveBytes} B), product replay identical${row.jerseySteps.length ? ' [jersey ' + row.jerseySteps.join(',') + ']' : ''}, ${row.seconds.toFixed(1)}s`);
    } catch (error) {
      failures.push({seed: input.seed, pos: input.pos, code: error.code || 'FUZZ_HARNESS_ERROR', message: error.message.slice(0, 500), file: error.file});
      console.error(`FAIL ${input.seed}/${input.pos}: ${error.message.slice(0, 500)} -> ${error.file}`);
    }
  }
  await writeFile(path.join(outputDir, 'summary.json'), JSON.stringify({version: VERSION, browser: browser.version(), fuzzSeed: FUZZ_SEED, results, failures}, null, 1));
  assert.equal(results.length + failures.length, CASES.length, 'every case ran');
  if (failures.length) throw new FuzzError('FUZZ_FAILED', {failures: failures.map(f => `${f.seed}/${f.pos} ${f.code}`)});
  console.log(JSON.stringify({status: 'PASS', output: outputDir, cases: results.length, results}));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.closeAllConnections(); server.close();
  await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
  process.exit(process.exitCode || 0);
}
