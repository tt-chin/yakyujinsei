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
import {SEQUENCE_FORMAT, ReplayError, validateSequence, validateProductSequence, firstDifference, pageHook} from './support/replay.mjs';
import {CHOICE_STEP, reportChoiceSequence} from '../docs/src/engine/choice-recorder.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.slice(n.length + 3);
const {chromium} = createRequire(import.meta.url)(arg('playwright') || 'playwright');
// Both reach NPB1 under balanced-stay; probe33-3/P later moves to CPBL1 (scanned 2026-12-12, 2.10.0 / dev 5a86e27).
// The jersey case (phase 2a) repeats probe33-1/IF with the entry jersey dialog (cancel, then another number) and one
// board-number change; the v1 format has no dialog steps, so it is replayed from the product's v2 record only.
// Phase 2d (§11): the reload case repeats probe33-1/IF, reloads the page in the middle of the year after the third year-start
// save and continues from that save; the product sequence read at the end must still start at the career start and replay
// the whole career. The page counters restart on reload, so this case compares final/pre-endGame S and rngState only.
// Manual use, no assertions on a career: --sequence=<file> replays the choice_sequence of a bug report (phase 2c, §12) from
// the career start with a fixed test name and prints how far it got. Page errors are what the report is about, so there they are
// listed with their step and year and the replay goes on.
const REPORT_NAME = '再生用選手';
const reportSequence = text => { const v = JSON.parse(text); return {...v, start: {...v.start, name: REPORT_NAME}, steps: v.steps.split(' ')}; };
const CASES = [{seed: 'probe33-3', pos: 'P'}, {seed: 'probe33-1', pos: 'IF'}, {seed: 'probe33-1', pos: 'IF', jersey: true}, {seed: 'probe33-1', pos: 'IF', reload: true}]
  .filter(c => !arg('seeds') || arg('seeds').split(',').includes(c.seed));
const NAMES = {P: '投山翔太', C: '強肩剛', IF: '守田巧', OF: '走川隼人'};
// Per phase (record or replay); the 13 phases of the four cases must fit inside the runner timeout max(180, seconds*4).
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
  const start = {seed: input.seed, pos: input.pos, name: NAMES[input.pos]}, begin = Date.now();
  const {page, errors} = await openCareer(start);
  if (input.jersey) await page.evaluate(() => { window.__qr.jersey = true; });
  try {
    let waiting = 0, status, firstSave = null, reloadedAt = null;
    for (let i = 0; i < STEP_LIMIT; i++) {
      status = await page.evaluate(() => { let s; for (let k = 0; k < 8; k++) { s = window.__qr.record(); if (s !== 'action') break; } return s; });
      assertClean(errors, 'record');
      if (status === 'done') break;
      if (status === 'dialog') throw new ReplayError('REPLAY_UNSUPPORTED_DIALOG', {phase: 'record'});
      if (status === 'waiting') { if (++waiting > WAIT_LIMIT) throw new ReplayError('REPLAY_NO_ACTION', {phase: 'record'}); await page.waitForTimeout(100); } else waiting = 0;
      if (input.reload && reloadedAt === null) {
        const saved = Number(await page.evaluate(() => /(\d+)年の開始時点をセーブしました/.exec(document.querySelector('#save-live').textContent)?.[1] || 0));
        firstSave ??= saved || null;
        if (firstSave && saved >= firstSave + 2 && status === 'action') {
          let stage = 'reload';
          try {
            await page.reload();
            stage = 'home ready';
            await page.waitForFunction(() => !document.querySelector('#btn-start').disabled, null, {timeout: 15000});
            stage = 'continue';
            await page.locator('#save-continue').click({timeout: 15000});
            stage = 'resumed';
            // The batch may have crossed into the next year, whose save is written asynchronously: the page resumes from
            // whichever year-start save was stored, so the year is read from the resume message. Since UX-MOBILE-01 I-2 the
            // steps after that year start are replayed too (年の途中から再開しました).
            await page.waitForFunction(() => /\d+年の(途中|最初)から再開しました/.test(document.querySelector('#save-live').textContent), null, {timeout: 15000});
          } catch (error) {
            const live = await page.evaluate(() => document.querySelector('#save-live')?.textContent || null).catch(() => null);
            throw new ReplayError('REPLAY_RELOAD_FAILED', {stage, saved, live, error: error.message.split('\n')[0]});
          }
          reloadedAt = Number(await page.evaluate(() => /(\d+)年の(?:途中|最初)から再開しました/.exec(document.querySelector('#save-live').textContent)[1]));
          assert.ok(reloadedAt >= saved, 'resumed from the read save or a later one');
        }
      }
      if (Date.now() - begin > CASE_MS) throw new ReplayError('REPLAY_TIMEOUT', {phase: 'record'});
    }
    if (input.reload && reloadedAt === null) throw new ReplayError('REPLAY_NO_RELOAD', {phase: 'record', firstSave});
    if (status !== 'done') throw new ReplayError('REPLAY_STEP_LIMIT', {phase: 'record'});
    await page.waitForTimeout(500);
    assertClean(errors, 'record end');
    const observed = await page.evaluate(() => window.__qr.get());
    const sequence = validateSequence({format: SEQUENCE_FORMAT, schemaVersion: 1, gameVersion: VERSION, start, steps: observed.steps, checkpoints: observed.checkpoints});
    return {sequence, observed, reloadedAt, seconds: (Date.now() - begin) / 1000};
  } finally { await page.close(); }
}

// v1: the harness record (ROW/BUTTON); v2: the product's own record (phase 2a), replayed through __qr.replay2.
async function replay(sequence, {fn = 'replay', validate = validateSequence, partial = false} = {}) {
  validate(sequence, {stepPattern: CHOICE_STEP});
  const begin = Date.now();
  const {page, errors} = await openCareer(sequence.start);
  try {
    let n = 0, waiting = 0, last = null;
    const pageErrors = [];
    while (n < sequence.steps.length) {
      const step = sequence.steps[n];
      const r = await page.evaluate(([f, s]) => { const year = window.__qr.get().state.year; return {...window.__qr[f](s), year}; }, [fn, step]);
      if (partial) for (const message of errors.splice(0)) pageErrors.push({step: n, year: r.year, message});
      else assertClean(errors, `replay step ${n}`);
      if (r.status === 'action') { n++; waiting = 0; continue; }
      if (r.status === 'done') { n++; break; }
      // The product's own error prompt (phase 2b) covers the page after a reproduced error; declining it changes no career state.
      if (partial && r.status === 'dialog' && await page.evaluate(() => {
        const prompt = document.querySelector('#confirmation-dialog[open]');
        if (prompt?.querySelector('#confirmation-ok').textContent !== '報告を開く') return false;
        prompt.querySelector('#confirmation-cancel').click(); return true;
      })) continue;
      if (r.status === 'dialog') throw new ReplayError('REPLAY_UNSUPPORTED_DIALOG', {phase: 'replay', step: n});
      last = r;
      if (++waiting > WAIT_LIMIT) throw new ReplayError('REPLAY_DIVERGED', {step: n, expected: step, actual: r.actual || r.status});
      await page.waitForTimeout(100);
      if (Date.now() - begin > CASE_MS) throw new ReplayError('REPLAY_TIMEOUT', {phase: 'replay', step: n, last});
    }
    await page.waitForTimeout(500);
    if (!partial) assertClean(errors, 'replay end');
    const observed = await page.evaluate(() => window.__qr.get());
    if (partial) for (const message of errors.splice(0)) pageErrors.push({step: n - 1, year: observed.state.year, message});
    if (partial && n === sequence.steps.length) return {observed, pageErrors, seconds: (Date.now() - begin) / 1000};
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
  if (arg('sequence')) {
    const sequence = reportSequence(await readFile(arg('sequence'), 'utf8'));
    if (sequence.gameVersion !== VERSION) console.error(`NOTICE: recorded from ${sequence.gameVersion}, replayed on ${VERSION}; the result may differ`);
    const {observed, pageErrors} = await replay(sequence, {fn: 'replay2', validate: validateProductSequence, partial: true}), s = observed.state;
    console.log(JSON.stringify({status: 'REPLAYED', steps: sequence.steps.length, year: s.year, age: s.age, stage: s.stage, team: s.team, done: Boolean(s.done), rngState: observed.rngState, pageErrors}));
  } else for (const input of CASES) {
    const rec = await record(input), tag = `${input.seed}-${input.pos}${input.jersey ? '-jersey' : ''}${input.reload ? '-reload' : ''}`;
    if (input.reload) {
      // Phase 2d: the sequence came back from the year-start save; only the product record covers the whole career.
      const product = validateProductSequence(rec.observed.product, {stepPattern: CHOICE_STEP});
      assert.deepEqual(product.start, rec.sequence.start, 'product start inputs survive the reload');
      assert.ok(product.steps.length > rec.sequence.steps.length, 'the saved steps from before the reload are kept');
      await writeFile(path.join(outputDir, `product-${tag}.json`), JSON.stringify(product));
      const rep2 = await replay(JSON.parse(JSON.stringify(product)), {fn: 'replay2', validate: validateProductSequence});
      for (const [label, a, b] of [['final state', rec.observed.state, rep2.observed.state], ['pre-endGame state', rec.observed.before, rep2.observed.before]]) {
        const at = firstDifference(a, b);
        assert.equal(at, null, `reload case ${label} differs at ${at}`);
      }
      assert.ok(rec.observed.before, 'pre-endGame state captured');
      assert.equal(rep2.observed.rngState, rec.observed.rngState, 'reload case rngState');
      const row = {seed: input.seed, pos: input.pos, reload: true, reloadedAt: rec.reloadedAt, steps: product.steps.length, stepsAfterReload: rec.sequence.steps.length,
        rngState: rec.observed.rngState, finalStateDigest: sha(rec.observed.state), recordSeconds: rec.seconds, productReplaySeconds: rep2.seconds};
      results.push(row);
      console.error(`${input.seed}/${input.pos}: reloaded in ${row.reloadedAt}, ${row.steps} product steps (${row.stepsAfterReload} after the reload), replayed from the start identical`);
      continue;
    }
    await writeFile(path.join(outputDir, `sequence-${tag}.json`), JSON.stringify(rec.sequence));
    const rep = input.jersey ? null : await replay(JSON.parse(JSON.stringify(rec.sequence)));
    if (rep) compare(rec.observed, rep.observed);
    // Phase 2a: the product recorded one step per harness action (ROW <-> r:key; undo/reset/confirm <-> u/x/a; options <-> c<i>).
    const product = validateProductSequence(rec.observed.product, {stepPattern: CHOICE_STEP});
    assert.deepEqual(product.start, rec.sequence.start, 'product start inputs');
    assert.equal(product.steps.length, rec.sequence.steps.length, 'product step count');
    rec.sequence.steps.forEach((h, n) => {
      const p = product.steps[n];
      const want = h.kind === 'ROW' ? `r:${h.key}` : h.kind === 'JERSEY' ? `j${h.value}` : h.kind === 'BOARD' ? `n${h.value}` : /元に戻す/.test(h.label) ? 'u' : /すべてリセット/.test(h.label) ? 'x' : /^(確定|能力が上限)/.test(h.label) ? 'a' : null;
      // An option is matched by its index among the choice view's options (the harness index counts every #act button).
      assert.ok(want ? p === want : h.option >= 0 && p === `c${h.option}`, `product step ${n}: ${p} for ${JSON.stringify(h)}`);
    });
    assert.ok(product.steps.includes('u') && product.steps.includes('x'), 'undo and reset recorded');
    if (input.jersey) assert.ok(product.steps.includes('j-') && product.steps.some(t => /^j\d+$/.test(t)) && product.steps.some(t => /^n\d+$/.test(t)), `jersey case recorded j-, j<number>, n<number>: ${product.steps.filter(t => /^[jn]/.test(t))}`);
    await writeFile(path.join(outputDir, `product-${tag}.json`), JSON.stringify(product));
    const rep2 = await replay(JSON.parse(JSON.stringify(product)), {fn: 'replay2', validate: validateProductSequence});
    compare(rec.observed, rep2.observed);
    // Phase 2c: the bug report's record has no player name; under another name everything but the name itself is identical.
    const attached = reportChoiceSequence(product);
    assert.ok(attached.text && !attached.text.includes(product.start.name), 'report record without the name');
    const rep3 = await replay(reportSequence(attached.text), {fn: 'replay2', validate: validateProductSequence});
    const unnamed = (o, name) => ({...o, state: JSON.parse(JSON.stringify(o.state).replaceAll(name, '＊')), before: JSON.parse(JSON.stringify(o.before).replaceAll(name, '＊'))});
    assert.equal(rep3.observed.state.name, REPORT_NAME);
    compare(unnamed(rec.observed, product.start.name), unnamed(rep3.observed, REPORT_NAME));
    const row = {seed: input.seed, pos: input.pos, jersey: Boolean(input.jersey), jerseySteps: product.steps.filter(t => /^[jn]/.test(t)), steps: rec.sequence.steps.length, years: rec.observed.checkpoints.length,
      rngCalls: rec.observed.calls, rngState: rec.observed.rngState, finalStateDigest: sha(rec.observed.state),
      reportBytes: attached.text.length, recordSeconds: rec.seconds, replaySeconds: rep?.seconds ?? null, productReplaySeconds: rep2.seconds};
    results.push(row);
    console.error(`${input.seed}/${input.pos}: ${row.steps} steps, ${row.years} years, RNG ${row.rngCalls}, harness and product replays identical ${row.jersey ? ' [jersey ' + row.jerseySteps.join(',') + ']' : ''} (${row.recordSeconds.toFixed(1)}s + ${(row.replaySeconds ?? 0).toFixed(1)}s + ${row.productReplaySeconds.toFixed(1)}s)`);
  }
  if (!arg('sequence')) {
    assert.equal(results.length, CASES.length, 'all cases replayed');
    assert.ok(results.length > 0, 'at least one case');
    await writeFile(path.join(outputDir, 'summary.json'), JSON.stringify({version: VERSION, browser: browser.version(), results}, null, 1));
    console.log(JSON.stringify({status: 'PASS', output: outputDir, results}));
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.closeAllConnections(); server.close();
  await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
  process.exit(process.exitCode || 0);
}
