import assert from 'node:assert/strict';
import { errorFirstLine, installErrorCapture } from '../docs/src/ui/error-capture.js';

const flush = () => new Promise(resolve => setImmediate(resolve));

function harness({ answer = true, dialogOpen = false, confirmThrows = false, openThrows = false } = {}) {
  const target = new EventTarget();
  const queued = [];
  const confirms = [];
  const opened = [];
  const state = { answer, dialogOpen };
  installErrorCapture({
    target,
    schedule: fn => queued.push(fn),
    dialogOpen: () => state.dialogOpen,
    confirm: async options => { confirms.push(options); if (confirmThrows) throw new Error('CONFIRM_BROKEN'); return state.answer; },
    openReport: options => { opened.push(options); if (openThrows) throw new Error('OPEN_BROKEN'); },
  });
  // Cancelable, so a preventDefault() call would show (the console must keep reporting the error).
  const fire = (type, fields) => assert.equal(target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields)), true, 'not prevented');
  const run = async () => { while (queued.length) queued.shift()(); await flush(); };
  return { target, queued, confirms, opened, state, fire, run };
}

async function withConsoleErrors(fn) {
  const original = console.error;
  const calls = [];
  console.error = (...args) => calls.push(args);
  try { await fn(); } finally { console.error = original; }
  return calls;
}

// Approved copy (QA_REPLAY_PLAN 10-3).
{
  const h = harness();
  h.fire('error', { error: new Error('boom') });
  assert.equal(h.confirms.length, 0, 'the prompt waits for the scheduled task');
  await h.run();
  assert.deepEqual(h.confirms, [{
    title: '不具合報告',
    message: 'エラーが発生しました。不具合報告を開きますか？エラーの内容は本文に入力されます。送信前に確認・編集できます。',
    confirmLabel: '報告を開く',
  }]);
  assert.deepEqual(h.opened, [{ description: 'エラー：Error: boom\n\n' }]);
}

// Every error source yields a prompt with the right first line.
const cases = [
  ['error', { error: new TypeError('bad type') }, 'TypeError: bad type'],
  ['error', { message: 'Uncaught SyntaxError: x' }, 'Uncaught SyntaxError: x'],
  ['unhandledrejection', { reason: new RangeError('out') }, 'RangeError: out'],
  ['unhandledrejection', { reason: 'plain string' }, 'plain string'],
  ['unhandledrejection', { reason: undefined }, 'undefined'],
  ['unhandledrejection', { reason: '' }, 'unhandledrejection'],
];
for (const [type, fields, line] of cases) {
  const h = harness();
  h.fire(type, fields);
  await h.run();
  assert.equal(h.confirms.length, 1, `${type} ${line} prompts`);
  assert.deepEqual(h.opened, [{ description: `エラー：${line}\n\n` }], `${type} ${line} prefill`);
}

// Cancel does not open the report.
{
  const h = harness({ answer: false });
  h.fire('error', { error: new Error('boom') });
  await h.run();
  assert.equal(h.confirms.length, 1);
  assert.deepEqual(h.opened, []);
}

// Once per page load, whether accepted or cancelled.
for (const answer of [true, false]) {
  const h = harness({ answer });
  h.fire('error', { error: new Error('first') });
  await h.run();
  h.fire('error', { error: new Error('second') });
  h.fire('unhandledrejection', { reason: new Error('third') });
  await h.run();
  assert.equal(h.confirms.length, 1, `one prompt per load (answer ${answer})`);
  assert.equal(h.queued.length, 0);
}

// A burst before the scheduled task runs schedules one prompt for the first error.
{
  const h = harness();
  h.fire('error', { error: new Error('first') });
  h.fire('error', { error: new Error('second') });
  assert.equal(h.queued.length, 1);
  await h.run();
  assert.deepEqual(h.opened, [{ description: 'エラー：Error: first\n\n' }]);
}

// An open dialog suppresses the prompt without using up the one prompt.
{
  const h = harness({ dialogOpen: true });
  h.fire('error', { error: new Error('hidden') });
  await h.run();
  assert.equal(h.confirms.length, 0);
  h.state.dialogOpen = false;
  h.fire('error', { error: new Error('shown') });
  await h.run();
  assert.equal(h.confirms.length, 1);
  assert.deepEqual(h.opened, [{ description: 'エラー：Error: shown\n\n' }]);
}

// A ResizeObserver loop notice is ignored and does not use up the prompt; a real error with that text still prompts.
for (const message of ['ResizeObserver loop completed with undelivered notifications.', 'ResizeObserver loop limit exceeded']) {
  const h = harness();
  h.fire('error', { message });
  h.fire('error', { message, error: null });
  assert.equal(h.queued.length, 0, `${message} is not scheduled`);
  await h.run();
  assert.equal(h.confirms.length, 0, `${message} does not prompt`);
  h.fire('error', { error: new Error('after') });
  await h.run();
  assert.deepEqual(h.opened, [{ description: 'エラー：Error: after\n\n' }], 'a later real error still prompts');
}
for (const [type, fields, line] of [
  ['error', { message: 'ResizeObserver loop limit exceeded', error: new Error('ResizeObserver loop limit exceeded') }, 'Error: ResizeObserver loop limit exceeded'],
  ['unhandledrejection', { reason: 'ResizeObserver loop limit exceeded' }, 'ResizeObserver loop limit exceeded'],
  ['error', { message: 'Uncaught Error: ResizeObserver loop' }, 'Uncaught Error: ResizeObserver loop'],
]) {
  const h = harness();
  h.fire(type, fields);
  await h.run();
  assert.deepEqual(h.opened, [{ description: `エラー：${line}\n\n` }], `${type} ${line} still prompts`);
}

// First line only, URLs cut to the file name, at most 300 characters.
assert.equal(errorFirstLine(new Error('line one\nline two')), 'Error: line one');
assert.equal(errorFirstLine('a\r\nb'), 'a');
assert.equal(
  errorFirstLine(new Error('failed at http://127.0.0.1:8000/src/engine/game.js?v=2:123:45 and https://yakyujinsei.com/src/main.js#x')),
  'Error: failed at game.js:123:45 and main.js',
);
assert.equal(errorFirstLine('see blob:https://example.test/0f1e-22 now'), 'see blob:0f1e-22 now');
assert.equal(
  errorFirstLine(new TypeError('Failed to fetch dynamically imported module: https://yakyujinsei.com/')),
  'TypeError: Failed to fetch dynamically imported module: yakyujinsei.com',
);
assert.equal(errorFirstLine('Error: at https://example.com/src/a.js?t=12:30/x:1:2'), 'Error: at a.js:1:2');
{
  const error = new Error('x');
  error.stack = 'Error: x\n    at http://127.0.0.1/src/a.js:1:1';
  assert.equal(errorFirstLine(error), 'Error: x', 'no stack');
}
{
  const exact = 'あ'.repeat(300);
  assert.equal(errorFirstLine(exact), exact);
  const long = errorFirstLine('😀'.repeat(301));
  assert.equal(Array.from(long).length, 300);
  assert.ok(long.endsWith('…'));
  assert.ok(!long.includes('�'));
}
assert.equal(errorFirstLine({ message: 'no name' }), 'no name');

// Failures inside the capture are logged once and never rethrown or re-entered.
for (const option of ['confirmThrows', 'openThrows']) {
  const h = harness({ [option]: true });
  const logged = await withConsoleErrors(async () => {
    h.fire('error', { error: new Error('boom') });
    await h.run();
    h.fire('error', { error: new Error('again') });
    await h.run();
  });
  assert.equal(h.confirms.length, 1, `${option}: no second prompt`);
  assert.deepEqual(logged.map(args => args[0]), ['ERROR_CAPTURE_FAILED'], `${option}: logged once`);
}

// A line that cannot be built is logged; the capture stays usable for the next error.
{
  const h = harness();
  const logged = await withConsoleErrors(async () => {
    h.fire('unhandledrejection', { reason: Object.create(null) });
    await h.run();
  });
  assert.deepEqual(logged.map(args => args[0]), ['ERROR_CAPTURE_FAILED']);
  assert.equal(h.confirms.length, 0);
  h.fire('error', { error: new Error('later') });
  await h.run();
  assert.deepEqual(h.opened, [{ description: 'エラー：Error: later\n\n' }]);
}

// Defaults: two animation frames, then a task, before the prompt; an open dialog found by 'dialog[open]' blocks it.
{
  const saved = { raf: globalThis.requestAnimationFrame, timeout: globalThis.setTimeout, document: globalThis.document };
  const steps = [];
  const frames = [];
  const tasks = [];
  const selectors = [];
  let open = true;
  globalThis.requestAnimationFrame = fn => { steps.push('frame'); frames.push(fn); };
  globalThis.setTimeout = (fn, delay) => { steps.push(`task ${delay}`); tasks.push(fn); };
  globalThis.document = { querySelector: selector => { selectors.push(selector); return open ? {} : null; } };
  try {
    const target = new EventTarget();
    const confirms = [];
    installErrorCapture({ target, confirm: async () => { steps.push('confirm'); confirms.push(1); return false; }, openReport: () => {} });
    const drain = async () => {
      while (frames.length || tasks.length) (frames.length ? frames : tasks).shift()();
      await flush();
    };
    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('blocked') }));
    await drain();
    assert.deepEqual(steps, ['frame', 'frame', 'task 0'], 'blocked by an open dialog');
    assert.deepEqual(selectors, ['dialog[open]']);
    open = false;
    steps.length = 0;
    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('shown') }));
    await drain();
    assert.deepEqual(steps, ['frame', 'frame', 'task 0', 'confirm']);
    assert.equal(confirms.length, 1);
  } finally {
    globalThis.requestAnimationFrame = saved.raf;
    globalThis.setTimeout = saved.timeout;
    if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
  }
}

// Nothing is installed without a report to open.
{
  let added = 0;
  installErrorCapture({ target: { addEventListener: () => { added += 1; } }, openReport: undefined });
  assert.equal(added, 0);
}

console.log('error-capture.test: PASS');
