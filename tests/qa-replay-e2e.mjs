// QA-REPLAY-01 phase 1 (tasks/QA_REPLAY_PLAN.md): record a fixed-seed P/IF career through the production browser
// engine, then replay seed + start inputs + recorded choice sequence (no strategy) and require identical final S,
// pre-endGame S, rngState, RNG call count, per-draw values and per-year checkpoints. Audit only (user decision 2026-12-12).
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
import {SEQUENCE_FORMAT, ReplayError, validateSequence, firstDifference, pageHook} from './support/replay.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.slice(n.length + 3);
const {chromium} = createRequire(import.meta.url)(arg('playwright') || 'playwright');
// Both reach NPB1 under balanced-stay; probe33-3/P later moves to CPBL1 (scanned 2026-12-12, 2.10.0 / dev 5a86e27).
const CASES = [{seed: 'probe33-3', pos: 'P'}, {seed: 'probe33-1', pos: 'IF'}]
  .filter(c => !arg('seeds') || arg('seeds').split(',').includes(c.seed));
const NAMES = {P: '投山翔太', C: '強肩剛', IF: '守田巧', OF: '走川隼人'};
// Per phase (record or replay); four phases must fit inside the runner timeout max(180, seconds*4).
const STEP_LIMIT = 2500, CASE_MS = 50000, WAIT_LIMIT = 20;
const outputDir = arg('output') || path.join(os.tmpdir(), 'yakyujinsei-qa-replay');
const sha = v => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');

const server = createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
    if (rel.includes('..')) throw Error('path');
    let body = await readFile(path.join(root, 'docs', rel));
    if (rel === 'src/engine/game.js') body = instrumentRng(body.toString(), '__rngCalls') + pageHook;
    res.setHeader('Content-Type', rel.endsWith('.js') ? 'text/javascript; charset=utf-8' : rel.endsWith('.css') ? 'text/css' : rel.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({channel: arg('browser') || 'chrome', headless: true});

async function openCareer(start) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + '/?seed=' + encodeURIComponent(start.seed));
  await page.waitForFunction(() => !document.querySelector('#btn-start').disabled);
  await page.locator('#seg-pos [data-v="' + start.pos + '"]').click();
  await page.locator('#in-name').fill(start.name);
  await page.locator('#btn-start').click();
  return {page, errors};
}

function assertClean(errors, phase) {
  if (errors.length) throw new ReplayError('REPLAY_PAGE_ERROR', {phase, errors: errors.slice(0, 5)});
}

async function record(input) {
  const start = {...input, name: NAMES[input.pos]}, begin = Date.now();
  const {page, errors} = await openCareer(start);
  try {
    let waiting = 0, status;
    for (let i = 0; i < STEP_LIMIT; i++) {
      status = await page.evaluate(() => { let s; for (let k = 0; k < 8; k++) { s = window.__qr.record(); if (s !== 'action') break; } return s; });
      assertClean(errors, 'record');
      if (status === 'done') break;
      if (status === 'dialog') throw new ReplayError('REPLAY_UNSUPPORTED_DIALOG', {phase: 'record'});
      if (status === 'waiting') { if (++waiting > WAIT_LIMIT) throw new ReplayError('REPLAY_NO_ACTION', {phase: 'record'}); await page.waitForTimeout(100); } else waiting = 0;
      if (Date.now() - begin > CASE_MS) throw new ReplayError('REPLAY_TIMEOUT', {phase: 'record'});
    }
    if (status !== 'done') throw new ReplayError('REPLAY_STEP_LIMIT', {phase: 'record'});
    await page.waitForTimeout(500);
    assertClean(errors, 'record end');
    const observed = await page.evaluate(() => window.__qr.get());
    const sequence = validateSequence({format: SEQUENCE_FORMAT, schemaVersion: 1, gameVersion: VERSION, start, steps: observed.steps, checkpoints: observed.checkpoints});
    return {sequence, observed, seconds: (Date.now() - begin) / 1000};
  } finally { await page.close(); }
}

async function replay(sequence) {
  validateSequence(sequence);
  const begin = Date.now();
  const {page, errors} = await openCareer(sequence.start);
  try {
    let n = 0, waiting = 0, last = null;
    while (n < sequence.steps.length) {
      const step = sequence.steps[n];
      const r = await page.evaluate(s => window.__qr.replay(s), step);
      assertClean(errors, 'replay');
      if (r.status === 'action') { n++; waiting = 0; continue; }
      if (r.status === 'done') { n++; break; }
      if (r.status === 'dialog') throw new ReplayError('REPLAY_UNSUPPORTED_DIALOG', {phase: 'replay', step: n});
      last = r;
      if (++waiting > WAIT_LIMIT) throw new ReplayError('REPLAY_DIVERGED', {step: n, expected: step, actual: r.actual || r.status});
      await page.waitForTimeout(100);
      if (Date.now() - begin > CASE_MS) throw new ReplayError('REPLAY_TIMEOUT', {phase: 'replay', step: n, last});
    }
    await page.waitForTimeout(500);
    assertClean(errors, 'replay end');
    const observed = await page.evaluate(() => window.__qr.get());
    if (!observed.state.done) throw new ReplayError('REPLAY_SEQUENCE_EXHAUSTED', {steps: sequence.steps.length, year: observed.state.year});
    if (n < sequence.steps.length) throw new ReplayError('REPLAY_DIVERGED', {reason: 'career ended before the sequence', consumed: n, steps: sequence.steps.length, year: observed.state.year});
    return {observed, seconds: (Date.now() - begin) / 1000};
  } finally { await page.close(); }
}

function compare(rec, rep) {
  for (const [label, a, b] of [['final state', rec.state, rep.state], ['pre-endGame state', rec.before, rep.before], ['checkpoints', rec.checkpoints, rep.checkpoints]]) {
    const at = firstDifference(a, b);
    assert.equal(at, null, `${label} differs at ${at}`);
  }
  assert.ok(rec.before, 'pre-endGame state captured');
  assert.equal(rep.rngState, rec.rngState, 'rngState');
  assert.equal(rep.calls, rec.calls, 'RNG call count');
  assert.equal(rep.draws.length, rec.draws.length, 'RNG draw count');
  assert.equal(sha(rep.draws), sha(rec.draws), 'RNG draw values');
  assert.equal(rec.draws.length, rec.calls, 'every counted RNG call observed');
}

const results = [];
try {
  await mkdir(outputDir, {recursive: true});
  for (const input of CASES) {
    const rec = await record(input);
    await writeFile(path.join(outputDir, `sequence-${input.seed}-${input.pos}.json`), JSON.stringify(rec.sequence));
    const rep = await replay(JSON.parse(JSON.stringify(rec.sequence)));
    compare(rec.observed, rep.observed);
    const row = {seed: input.seed, pos: input.pos, steps: rec.sequence.steps.length, years: rec.observed.checkpoints.length,
      rngCalls: rec.observed.calls, rngState: rec.observed.rngState, finalStateDigest: sha(rec.observed.state),
      recordSeconds: rec.seconds, replaySeconds: rep.seconds};
    results.push(row);
    console.error(`${input.seed}/${input.pos}: ${row.steps} steps, ${row.years} years, RNG ${row.rngCalls}, replay identical (${row.recordSeconds.toFixed(1)}s + ${row.replaySeconds.toFixed(1)}s)`);
  }
  assert.equal(results.length, CASES.length, 'all cases replayed');
  assert.ok(results.length > 0, 'at least one case');
  await writeFile(path.join(outputDir, 'summary.json'), JSON.stringify({version: VERSION, browser: browser.version(), results}, null, 1));
  console.log(JSON.stringify({status: 'PASS', output: outputDir, results}));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.closeAllConnections(); server.close();
  await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
  process.exit(process.exitCode || 0);
}
