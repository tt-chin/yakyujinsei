// UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md §6): mid-year resume through the real page and IndexedDB.
// Each case plays one fixed-seed career twice with the same balanced-stay harness (tests/support/replay.mjs): once without
// interruption, once reloading the page at several points and pressing 続きから. Right after every resume the complete S,
// rngState, the current year's #log text and the #act buttons must equal what the page showed before the reload; the
// interrupted career must then end with the same final and pre-endGame S, rngState and choice sequence as the control.
// The harness' own counters (reset/undo probes, jersey script) are carried across each reload, so both runs choose alike.
// Scenarios: a tampered entry falls back to the year start, another game version is ignored, a second tab takes the entry
// over, deletion and retirement remove it.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {instrumentRng} from './support/rng-instrument.mjs';
import {firstDifference, pageHook} from './support/replay.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.slice(n.length + 3);
const {chromium} = createRequire(import.meta.url)(arg('playwright') || 'playwright');
const quick = process.argv.includes('--quick-representative');
// probe33-1/IF and probe33-3/P reach NPB1 under balanced-stay (qa-replay-e2e). The jersey case adds the entry jersey dialog
// (cancel, then another number) and a board-number change (§6: 1280/P, 390/IF, 320/P).
const CASES = [{seed: 'probe33-1', pos: 'IF', width: 390}, ...(quick ? [] : [{seed: 'probe33-3', pos: 'P', width: 1280, fa: true}, {seed: 'probe33-3', pos: 'P', width: 320, jersey: true, fa: true}])];
const NAMES = {P: '投山翔太', IF: '守田巧'};
const STEP_LIMIT = 2500, WAIT_LIMIT = 30;
const RESUMED = /(\d+)年の(途中|最初)から再開しました。/;
const RESUME_HERE = 'タイトルに戻りますか？セーブデータは残り、「続きから」で今の場面から再開できます。';

const mrHook = `
window.__mr={
 info(){const q=choiceRecorder.snapshot();return {steps:q?q.steps.length:0,last:q?.steps.at(-1)??null,prev:q?.steps.at(-2)??null,year:S?.year??null,done:!!S?.done,fa:!!document.querySelector('#act [data-fa-sort]')};},
 snapshot(){const block=[...document.querySelectorAll('#log .yr-block')].at(-1);return {state:JSON.parse(JSON.stringify(S)),rngState:S.rngState,cards:block?[...block.querySelectorAll('.card')].map(c=>c.innerText):[],buttons:[...document.querySelectorAll('#act button')].map(b=>(b.disabled?'[x]':'')+b.innerText.trim()),rows:[...document.querySelectorAll('#act .abrow')].map(r=>r.dataset.abilityKey+':'+r.getAttribute('aria-disabled')),product:choiceRecorder.snapshot()};},
 harness(){const q=window.__qr;return {probe:q.probe,jersey:q.jersey,jx:q.jx,entryYear:q.entryYear};},
 setHarness(h){Object.assign(window.__qr,h);}
};`;

const server = createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
    if (rel.includes('..')) throw Error('path');
    let body = await readFile(path.join(root, 'docs', rel));
    if (rel === 'src/engine/game.js') body = instrumentRng(body.toString(), '__rngCalls') + pageHook + mrHook;
    res.setHeader('Content-Type', rel.endsWith('.js') ? 'text/javascript; charset=utf-8' : rel.endsWith('.css') ? 'text/css' : rel.endsWith('.png') ? 'image/png' : rel.endsWith('.webmanifest') ? 'application/manifest+json' : 'text/html; charset=utf-8');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({channel: arg('browser') || 'chrome', headless: true});

function watch(page) {
  const errors = [], warnings = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
  return {errors, warnings};
}
const clean = (log, at) => assert.deepEqual(log.errors, [], `page errors at ${at}`);
const idb = (page, op, value) => page.evaluate(([op, value]) => new Promise((resolve, reject) => {
  const open = indexedDB.open('yakyujinsei-career');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result, tx = db.transaction('career', op === 'get' ? 'readonly' : 'readwrite'), store = tx.objectStore('career');
    let result = null;
    if (op === 'get') { const g = store.get('progress'); g.onsuccess = () => { result = g.result ?? null; }; } else store.put(value, 'progress');
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  };
}), [op, value ?? null]);
const readProgress = page => idb(page, 'get');
const writeProgress = (page, value) => idb(page, 'put', value);

async function start(page, c) {
  await page.goto(base + '/?seed=' + encodeURIComponent(c.seed));
  await page.waitForFunction(() => !document.querySelector('#btn-start').disabled);
  await page.locator('#seg-pos [data-v="' + c.pos + '"]').click();
  await page.locator('#in-name').fill(NAMES[c.pos]);
  await page.locator('#btn-start').click();
  if (c.jersey) await page.evaluate(() => { window.__qr.jersey = true; });
}
// The harness answers a jersey dialog with 'waiting'; a step recorded by that answer counts as an action.
async function act(page, log) {
  const steps = (await page.evaluate(() => window.__mr.info())).steps;
  for (let waiting = 0; ; waiting++) {
    const status = await page.evaluate(() => window.__qr.record());
    clean(log, 'play');
    if (status === 'action' || status === 'done') return status;
    if ((await page.evaluate(() => window.__mr.info())).steps > steps) return 'action';
    if (status === 'dialog') throw Error('unexpected dialog');
    if (waiting > WAIT_LIMIT) throw Error('no action');
    await page.waitForTimeout(100);
  }
}
async function resume(page) {
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('#btn-start').disabled, null, {timeout: 15000});
  const begin = Date.now();
  await page.locator('#save-continue').click();
  await page.waitForFunction(re => new RegExp(re).test(document.querySelector('#save-live').textContent) && !document.querySelector('#app').inert, RESUMED.source, {timeout: 20000});
  const ms = Date.now() - begin, live = await page.evaluate(() => document.querySelector('#save-live').textContent);
  return {live, ms, year: Number(RESUMED.exec(live)[1]), middle: RESUMED.exec(live)[2] === '途中'};
}

// The 再スタート confirmation says where 続きから will continue (§3-6); cancelled, so the career goes on.
async function restartMessage(page) {
  await page.evaluate(() => document.getElementById('btn-restart').click());
  await page.locator('#confirmation-dialog').waitFor({state: 'visible'});
  const text = await page.locator('#confirmation-message').innerText();
  await page.locator('#confirmation-cancel').click();
  await page.locator('#confirmation-dialog').waitFor({state: 'hidden'});
  return text;
}

// Interruption points, each used once per career (§6). yearOf maps a step count to the control career's year after it, so
// 'year-end' is the step after which the next step crosses into the next year.
function point(info, seen, y0, {yearSteps, yearChoices, crossed, yearOf}, jersey) {
  const p = [
    ['undo', info.last === 'u'], ['reset', info.last === 'x'],
    ['first-choice', info.year >= y0 + 1 && !crossed && /^c/.test(info.last) && yearChoices === 1],
    ['allocation', info.year >= y0 + 1 && /^r:/.test(info.last) && /^r:/.test(info.prev)],
    ['choice', info.year >= y0 + 1 && /^c/.test(info.last) && yearSteps >= 3],
    ['crossing', crossed && info.year >= y0 + 2],
    ['year-end', info.year >= y0 + 2 && !crossed && yearOf?.[info.steps + 1] > info.year],
    ['fa', info.fa && !crossed],
    ...(jersey ? [['jersey-cancel', info.last === 'j-'], ['jersey-pick', /^j\d+$/.test(info.last)], ['board-number', /^n\d+$/.test(info.last)]] : []),
  ].find(([name, hit]) => hit && !seen.has(name));
  return p?.[0] ?? null;
}

async function career(c, {interrupt, yearOf = null}) {
  const page = await browser.newPage({viewport: {width: c.width, height: 844}}), log = watch(page), reloads = [], years = [];
  try {
    await start(page, c);
    const seen = new Set(), y0 = (await page.evaluate(() => window.__mr.info())).year;
    let year = y0, yearSteps = 0, yearChoices = 0, status;
    for (let n = 0; n < STEP_LIMIT; n++) {
      status = await act(page, log);
      if (status === 'done') break;
      const info = await page.evaluate(() => window.__mr.info()), crossed = info.year !== year;
      years[info.steps] = info.year;
      if (!interrupt) continue;
      yearSteps = crossed ? 0 : yearSteps + 1; yearChoices = crossed ? 0 : yearChoices + (/^c/.test(info.last) ? 1 : 0); year = info.year;
      const name = point(info, seen, y0, {yearSteps, yearChoices, crossed, yearOf}, c.jersey);
      if (!name) continue;
      seen.add(name);
      if (name === 'choice') assert.equal(await restartMessage(page), RESUME_HERE, 'mid-year restart confirmation');
      // Wait until what the reload needs is stored: the new year-start save at a crossing, else the step in "progress".
      if (name === 'crossing') await page.waitForFunction(y => document.querySelector('#save-live').textContent.includes(y + '年の開始時点をセーブしました'), info.year, {timeout: 10000});
      else await page.waitForFunction(async last => { const p = await new Promise(r => { const o = indexedDB.open('yakyujinsei-career'); o.onsuccess = () => { const g = o.result.transaction('career').objectStore('career').get('progress'); g.onsuccess = () => { o.result.close(); r(g.result); }; }; }); return p && p.steps.split(' ').at(-1) === last; }, info.last, {timeout: 10000});
      const before = await page.evaluate(() => window.__mr.snapshot()), harness = await page.evaluate(() => window.__mr.harness());
      const resumed = await resume(page);
      await page.evaluate(h => window.__mr.setHarness(h), harness);
      const after = await page.evaluate(() => window.__mr.snapshot());
      assert.equal(resumed.year, info.year, `${name}: resumed year`);
      assert.equal(resumed.middle, name !== 'crossing', `${name}: ${resumed.live}`);
      const at = firstDifference(before.state, after.state);
      assert.equal(at, null, `${name}: S differs at ${at}`);
      assert.equal(after.rngState, before.rngState, `${name}: rngState`);
      assert.deepEqual(after.product.steps, before.product.steps, `${name}: recorded steps`);
      // The year's cards from its start on are rebuilt by the replay. A year-start restore never rebuilds the 選手誕生 card the
      // new career showed before its first year start, so the first year may lack exactly that card.
      const lost = before.cards.slice(0, before.cards.length - after.cards.length);
      assert.deepEqual(after.cards, before.cards.slice(lost.length), `${name}: current year cards`);
      assert.ok(lost.length === 0 || (info.year === y0 && lost.length === 1 && lost[0].includes('選手誕生内容と結果')), `${name}: cards lost ${JSON.stringify(lost)}`);
      assert.deepEqual([after.buttons, after.rows], [before.buttons, before.rows], `${name}: #act`);
      reloads.push({name, year: info.year, step: info.steps, replayed: resumed.middle ? (await readProgress(page))?.steps.split(' ').length ?? 0 : 0, ms: resumed.ms});
    }
    assert.equal(status, 'done', 'career ended');
    await page.waitForTimeout(500);
    clean(log, 'end');
    const end = await page.evaluate(() => window.__qr.get());
    // Retirement removes the entry; resuming goes back to the last year start (§3-5, Q6).
    assert.equal(await readProgress(page), null, 'no progress entry after retirement');
    const after = await resume(page);
    assert.equal(after.middle, false, `after retirement: ${after.live}`);
    return {state: end.state, before: end.before, rngState: end.rngState, product: end.product, reloads, years, warnings: log.warnings};
  } finally { await page.close(); }
}

// Plays the representative career up to the fourth step of its second year.
async function midYear(page, log, c) {
  await start(page, c);
  const y0 = (await page.evaluate(() => window.__mr.info())).year;
  let steps = 0;
  for (let n = 0; n < 400; n++) {
    await act(page, log);
    const info = await page.evaluate(() => window.__mr.info());
    if (info.year > y0 && ++steps >= 4 && /^c/.test(info.last)) break;
  }
  await page.waitForTimeout(300);
  const progress = await readProgress(page);
  assert.ok(progress && progress.steps.length > 0, 'progress written');
  return progress;
}

async function scenarios(c) {
  const rows = [];
  {
    const context = await browser.newContext({viewport: {width: c.width, height: 844}}), page = await context.newPage(), log = watch(page);
    const stored = await midYear(page, log, c);
    // Fallback: a step the product cannot play.
    await page.reload();await page.waitForFunction(() => !document.querySelector('#btn-start').disabled);
    await writeProgress(page, {...stored, steps: stored.steps + ' c99'});
    await page.locator('#save-continue').click();
    await page.waitForFunction(() => /途中から再開できなかったため、\d+年の最初から再開しました。/.test(document.querySelector('#save-live').textContent) && !document.querySelector('#app').inert, null, {timeout: 20000});
    const fallback = await page.evaluate(() => window.__mr.snapshot());
    assert.equal(await readProgress(page), null, 'fallback removes the entry');
    assert.ok(log.warnings.some(w => w.startsWith('MID_YEAR_RESUME_FAILED')), 'fallback warned');
    const plain = await resume(page);
    assert.equal(plain.middle, false);
    const yearStart = await page.evaluate(() => window.__mr.snapshot());
    assert.equal(firstDifference(fallback.state, yearStart.state), null, 'fallback state equals a plain year-start restore');
    assert.deepEqual(fallback.buttons, yearStart.buttons);
    rows.push('fallback');
    // Another game version: ignored and removed.
    await act(page, log); await act(page, log); await page.waitForTimeout(300);
    const again = await readProgress(page);
    assert.ok(again?.steps, 'progress written again after the fallback');
    await page.reload();await page.waitForFunction(() => !document.querySelector('#btn-start').disabled);
    await writeProgress(page, {...again, gameVersion: '0.0.0'});
    const other = await (async () => { await page.locator('#save-continue').click(); await page.waitForFunction(re => new RegExp(re).test(document.querySelector('#save-live').textContent), RESUMED.source, {timeout: 20000}); return page.evaluate(() => document.querySelector('#save-live').textContent); })();
    assert.match(other, /年の最初から再開しました。/, 'another version starts at the year start');
    assert.equal(await readProgress(page), null, 'another version removes the entry');
    assert.ok(log.warnings.some(w => w.includes('PROGRESS_DROPPED') && w.includes('PROGRESS_VERSION')), 'version drop warned');
    rows.push('version');
    // A second tab resuming the same save takes the entry over; the first tab stops saving.
    await act(page, log); await act(page, log); await page.waitForTimeout(300);
    const second = await page.context().newPage(), secondLog = watch(second);
    await second.goto(base + '/');
    const taken = await resume(second);
    assert.equal(taken.middle, true, `second tab resumes mid-year: ${taken.live}`);
    const claimed = await readProgress(second);
    await act(page, log); await page.waitForTimeout(300);
    assert.match(await page.evaluate(() => document.querySelector('#save-live').textContent), /以後セーブされません/, 'first tab stops saving');
    assert.notEqual(await restartMessage(page), RESUME_HERE, 'the stopped tab no longer offers to resume here');
    assert.deepEqual(await readProgress(second), claimed, 'the first tab did not overwrite the claimed entry');
    clean(secondLog, 'second tab');
    await second.close();
    rows.push('two-tabs');
    clean(log, 'scenarios');
    await context.close();
  }
  {
    // Deleting the save removes the entry.
    const page = await browser.newPage({viewport: {width: c.width, height: 844}}), log = watch(page);
    await midYear(page, log, c);
    await page.reload();await page.waitForFunction(() => !document.querySelector('#btn-start').disabled);
    await page.locator('#home-settings summary').click();
    await page.locator('#save-delete').click();
    await page.locator('#confirmation-ok').click();
    await page.waitForFunction(() => document.querySelector('#save-live').textContent.includes('セーブデータを削除しました。'));
    assert.equal(await readProgress(page), null, 'deletion removes the entry');
    clean(log, 'delete');
    await page.close();
    rows.push('delete');
  }
  {
    // A new career over the save: the old career's entry no longer matches and is dropped on the next resume.
    const page = await browser.newPage({viewport: {width: c.width, height: 844}}), log = watch(page);
    const old = await midYear(page, log, c);
    await page.reload();await page.waitForFunction(() => !document.querySelector('#btn-start').disabled);
    await page.locator('#save-new').click();
    await page.locator('#btn-start').click();
    await page.locator('#confirmation-ok').click();
    await page.waitForFunction(() => document.querySelector('#save-live').textContent.includes('開始時点をセーブしました'));
    const fresh = await page.evaluate(() => window.__mr.snapshot());
    assert.deepEqual(await readProgress(page), old, 'the old entry stays until the new career writes or resumes');
    const resumed = await resume(page);
    assert.equal(resumed.middle, false, `new career resumes at its year start: ${resumed.live}`);
    assert.equal(firstDifference(fresh.state, (await page.evaluate(() => window.__mr.snapshot())).state), null, 'the new career, not the old one');
    assert.equal(await readProgress(page), null, 'the old entry is dropped');
    assert.ok(log.warnings.some(w => w.includes('PROGRESS_DROPPED') && w.includes('PROGRESS_CAREER')), 'career drop warned');
    clean(log, 'new career');
    await page.close();
    rows.push('new-career');
  }
  return rows;
}

try {
  const results = [];
  for (const c of CASES) {
    const control = await career(c, {interrupt: false});
    const interrupted = await career(c, {interrupt: true, yearOf: control.years});
    // probe33-3/P reaches the FA market (2049); probe33-1/IF does not.
    const expected = ['undo', 'reset', 'first-choice', 'allocation', 'choice', 'crossing', 'year-end', ...(c.jersey ? ['jersey-cancel', 'jersey-pick', 'board-number'] : []), ...(c.fa ? ['fa'] : [])];
    assert.deepEqual(interrupted.reloads.map(r => r.name).sort(), expected.sort(), 'every interruption point was reached');
    for (const [label, a, b] of [['final state', control.state, interrupted.state], ['pre-endGame state', control.before, interrupted.before]]) {
      const at = firstDifference(a, b);
      assert.equal(at, null, `${c.seed}/${c.pos}: ${label} differs at ${at}`);
    }
    assert.ok(control.before, 'pre-endGame state captured');
    assert.equal(interrupted.rngState, control.rngState, 'final rngState');
    assert.deepEqual(interrupted.product.steps, control.product.steps, 'choice sequence');
    assert.equal(interrupted.product.from.kind, 'START', 'the sequence still starts at the career start');
    results.push({seed: c.seed, pos: c.pos, width: c.width, steps: control.product.steps.length, reloads: interrupted.reloads});
    console.error(`${c.seed}/${c.pos}@${c.width}: ${control.product.steps.length} steps; resumed identically at ${interrupted.reloads.map(r => `${r.name}(${r.year}#${r.step}, ${r.replayed} replayed, ${r.ms} ms)`).join(', ')}`);
  }
  const scenarioRows = await scenarios(CASES[0]);
  console.log(JSON.stringify({status: 'PASS', quick, results, scenarios: scenarioRows}));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.closeAllConnections(); server.close();
  await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
  process.exit(process.exitCode || 0);
}
