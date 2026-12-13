// QA-FUZZ-01 (tasks/QA_FUZZ_PLAN.md): play full careers with a random strategy (own PRNG, separate from the game RNG)
// through the production browser engine and check invariants V1-V7 on every step / year start. A failing case writes
// seed + fuzz seed + its choice sequence (QA-REPLAY format) so the same fuzz seed reproduces it. Audit only
// (user decision 2026-12-13). Defaults: 2 cases per position (8), fuzz seed 1; --count=<per position>,
// --fuzz-seed=<n>, --positions=P,C,IF,OF and --output=<dir> for larger local runs.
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
import {SEQUENCE_FORMAT, POSITIONS, validateSequence, pageHook} from './support/replay.mjs';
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
// Each case must finish well inside the runner timeout max(180, seconds*4) = 480 s for the 8 default cases.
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

// Every Playwright call (navigation, waits, locator actions, evaluate) is bounded by EVAL_MS, and the whole case,
// set-up and wrap-up included, by CASE_MS. Each timeout records the phase it happened in.
async function runCase(input) {
  const begin = Date.now(), errors = [], steps = [];
  let phase = 'open', page = null, abandoned = false;
  const clean = () => { if (errors.length) throw new FuzzError('FUZZ_PAGE_ERROR', {phase, errors: errors.slice(0, 5)}); };
  const call = (fn, value) => bounded(page.evaluate(fn, value), EVAL_MS, 'FUZZ_PAGE_HANG');
  const play = async () => {
    // A page that opens only after the case was abandoned is closed at once.
    const opening = browser.newPage();
    opening.then(p => { if (abandoned) p.close().catch(() => {}); }, () => {});
    page = await bounded(opening, EVAL_MS, 'FUZZ_PAGE_HANG');
    page.setDefaultTimeout(EVAL_MS);
    page.setDefaultNavigationTimeout(EVAL_MS);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || /SAVE_CAPTURE_REJECTED/.test(m.text())) errors.push(m.text()); });
    await page.goto(base + '/?seed=' + encodeURIComponent(input.seed));
    await page.waitForFunction(() => !document.querySelector('#btn-start').disabled && window.__qf?.codec);
    await call(s => window.__qf.init(s), input.strategySeed);
    await page.locator('#seg-pos [data-v="' + input.pos + '"]').click();
    await page.locator('#in-name').fill(input.name);
    await page.locator('#btn-start').click();
    clean();
    phase = 'play';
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
      if (Date.now() - begin > CASE_MS) throw new FuzzError('FUZZ_TIMEOUT', {phase, ms: CASE_MS});
    }
    if (status !== 'done') throw new FuzzError('FUZZ_STEP_LIMIT', {limit: STEP_LIMIT});
    phase = 'final';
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
    if (abandoned) return null;
    await writeFile(path.join(outputDir, `sequence-${input.seed}-${input.pos}.json`), JSON.stringify({...sequence, fuzzSeed: FUZZ_SEED, strategySeed: input.strategySeed}));
    return {seed: input.seed, pos: input.pos, fuzzSeed: FUZZ_SEED, strategySeed: input.strategySeed, steps: sequence.steps.length,
      years: fin.years.length, finalAge: observed.state.age, stage: observed.state.stage, lv: observed.state.lv, rngCalls: observed.calls,
      savesChecked: fin.saves.length, maxSaveBytes: Math.max(...fin.saves.map(s => s.bytes)), sequenceDigest: sha(sequence.steps),
      finalStateDigest: sha(observed.state), seconds: (Date.now() - begin) / 1000};
  };
  try {
    // A case past its deadline is abandoned; closing the page in finally ends what is still running.
    const playing = play();
    playing.catch(() => {});
    return await bounded(playing, CASE_MS, 'FUZZ_TIMEOUT');
  } catch (caught) {
    abandoned = true;
    let error = caught;
    if (error?.name === 'TimeoutError') error = new FuzzError('FUZZ_PAGE_HANG', {phase, ms: EVAL_MS, message: String(error.message).split('\n')[0]});
    else if (error instanceof FuzzError && error.detail && typeof error.detail === 'object' && !Array.isArray(error.detail) && !('phase' in error.detail)) error = new FuzzError(error.code, {phase, ...error.detail});
    const file = path.join(outputDir, `failure-${input.seed}-${input.pos}.json`);
    await writeFile(file, JSON.stringify({error: error.code || 'FUZZ_HARNESS_ERROR', message: error.message, detail: error.detail ?? null,
      fuzzSeed: FUZZ_SEED, strategySeed: input.strategySeed,
      sequence: {format: SEQUENCE_FORMAT, schemaVersion: 1, gameVersion: VERSION, start: {seed: input.seed, pos: input.pos, name: input.name}, steps}}));
    error.file = file;
    throw error;
  } finally { if (page) await Promise.race([page.close(), new Promise(r => setTimeout(r, 5000))]); }
}

const results = [], failures = [];
try {
  await mkdir(outputDir, {recursive: true});
  for (const input of CASES) {
    try {
      const row = await runCase(input);
      results.push(row);
      console.error(`${row.seed}/${row.pos}: ${row.steps} steps, ${row.years} years, age ${row.finalAge} ${row.lv}, RNG ${row.rngCalls}, saves ${row.savesChecked} (max ${row.maxSaveBytes} B), ${row.seconds.toFixed(1)}s`);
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
