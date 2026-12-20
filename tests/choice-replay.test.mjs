// UX-MOBILE-01 I-2 (tasks/UX_MOBILE_I2_PLAN.md §3-3, §6): ChoiceReplay clicks the control of each saved step once it is
// ready, answers the jersey dialog, checks the recorder took exactly the played steps, and fails (closing the dialog it
// opened) on a missing control, a timeout, the career's end, an unknown number or a different record. Fake DOM and frames.
import assert from 'node:assert/strict';
import {ChoiceReplay} from '../docs/src/engine/choice-replay.js';

class El {
  constructor({id = null, classes = [], onClick = null} = {}) { Object.assign(this, {id, classes, onClick, disabled: false, isConnected: true, clicks: 0}); }
  get classList() { const c = this.classes; return {contains: x => c.includes(x)}; }
  click() { this.clicks++; this.onClick?.(); }
}

// One world: S, a choice view, allocation rows/buttons, the board-number opener and the jersey dialog. Clicking records the
// step a real control would record (the jersey result one frame later, as the dialog's promise does).
function world({base = ['c1'], options = 2, rows = ['sta', 'vel'], numbers = ['18', '7']} = {}) {
  const S = {year: 2027, done: false}, recorded = [...base], later = [], log = [];
  let t = 0, frames = 0;
  const onFrame = [];
  const record = step => { recorded.push(step); log.push(step); };
  const view = {kind: 'CHOICE', year: 2027, rendered: true, accepted: false, buttons: []};
  view.buttons = Array.from({length: options}, (_, i) => new El({onClick: () => { view.accepted = true; record('c' + i); }}));
  const rowEls = rows.map(key => Object.assign(new El({onClick: () => record('r:' + key)}), {key, ariaDisabled: false}));
  const undo = new El({onClick: () => record('u')}), reset = new El({classes: ['warn'], onClick: () => record('x')}), confirm = new El({classes: ['main'], onClick: () => record('a')});
  const doc = {dialog: null, listeners: [], addEventListener(type, f, capture) { this.listeners.push({type, f, capture}); }, removeEventListener(type, f, capture) { this.listeners = this.listeners.filter(l => !(l.type === type && l.f === f && l.capture === capture)); }};
  const select = {value: numbers[0], options: numbers.map(value => ({value}))};
  // The jersey dialog as jersey-dialog.js builds it: a pending answer, its own cancel (prevent, answer キャンセル) and close
  // (answer キャンセル while still pending) handlers, and the ok/cancel buttons. An event goes through the document's
  // capture listeners first, then to the target's own handler, unless stopped; a non-cancelable event ignores prevention.
  let pending = null;
  const fire = (target, init) => {
    const event = {...init, target, defaultPrevented: false, stopped: false,
      preventDefault() { if (this.cancelable !== false) this.defaultPrevented = true; }, stopImmediatePropagation() { this.stopped = true; }};
    for (const l of [...doc.listeners]) if (l.type === event.type && l.capture && !event.stopped) l.f(event);
    if (!event.stopped) target.own?.[event.type]?.(event);
    return event;
  };
  const finish = value => { if (!pending) return; const step = pending + (value ?? '-'); pending = null; dialog.close(); later.push(() => record(step)); };
  const okButton = new El({onClick: () => finish(select.value)}), cancelButton = new El({onClick: () => finish(null)});
  for (const b of [okButton, cancelButton]) b.own = {click: () => { b.clicks++; b.onClick(); }};
  const dialog = {id: 'jersey-dialog', tagName: 'DIALOG', closed: 0, opened: 0,
    get open() { return doc.dialog === dialog; },
    showModal() { this.opened++; doc.dialog = dialog; },
    close() { if (doc.dialog !== dialog) return; this.closed++; doc.dialog = null; fire(dialog, {type: 'close'}); },
    dispatchEvent(event) { return !fire(dialog, {type: event.type}).defaultPrevented; },
    own: {cancel: e => { e.preventDefault(); finish(null); }, close: () => { if (!dialog.open) finish(null); }},
    querySelector: sel => ({'#jersey-select': select, '#jersey-ok': okButton, '#jersey-cancel': cancelButton})[sel]};
  const board = new El({id: 'board-number', onClick: () => { pending = 'n'; dialog.showModal(); }});
  // A close request (Escape, the Android back gesture, dialog-history.js's back): cancel, then close unless a cancelable
  // cancel was prevented.
  const closeRequest = cancelable => { if (!dialog.open) return; const e = fire(dialog, {type: 'cancel', cancelable}); if (!e.defaultPrevented) dialog.close(); };
  const act = {querySelector(sel) {
    const m = /^\.abrow\[data-ability-key="([^"]+)"\]\[aria-disabled="false"\]$/.exec(sel);
    assert.ok(m, 'row selector ' + sel);
    return rowEls.find(r => r.key === m[1] && !r.ariaDisabled) || null;
  }};
  const alBtm = {querySelectorAll: sel => (assert.equal(sel, 'button'), [undo, reset, confirm])};
  Object.assign(doc, {
    getElementById: id => ({act, 'al-btm': alBtm, 'board-number': board})[id] ?? null,
    querySelector: sel => (assert.equal(sel, 'dialog[open]'), doc.dialog),
  });
  const replay = new ChoiceReplay({getState: () => S, choiceViews: {get: s => (assert.equal(s, S), view)}, doc,
    readSequence: () => ({steps: [...recorded], invalid: false}),
    nextFrame: async () => { frames++; t += 16; later.splice(0).forEach(f => f()); onFrame.splice(0).forEach(f => f()); },
    now: () => t, stepTimeout: 200});
  return {S, view, rowEls, undo, reset, confirm, board, doc, dialog, select, okButton, cancelButton, replay, log, recorded, onFrame, frames: () => frames, wait: ms => { t += ms; },
    pending: () => pending, closeRequest, openBoard() { pending = 'n'; dialog.showModal(); },
    openEntry() { pending = 'j'; dialog.showModal(); },
    // The player's own input: trusted events, so a page handler may stop them; Escape not prevented makes a close request.
    userClick: el => fire(el, {type: 'click', isTrusted: true}),
    userEscape() { const e = fire(doc, {type: 'keydown', key: 'Escape', isTrusted: true}); if (!e.defaultPrevented) closeRequest(true); }};
}
// dialog-history.js's back: a cancelable cancel, then close unless prevented. True when the dialog is still open and unanswered.
const back = w => { w.closeRequest(true); return w.dialog.open && w.pending() !== null; };
const rejects = (promise, code) => assert.rejects(promise, e => e.code === code && e.message.startsWith(code), code);

let passed = 0;
const test = async (name, f) => { await f(); passed++; console.log('PASS ' + name); };

await test('each step kind clicks its own control and returns the recorder sequence', async () => {
  const w = world();
  const sequence = await w.replay.play(['c1', 'r:vel', 'r:sta', 'u', 'x', 'a']);
  assert.deepEqual(w.log, ['c1', 'r:vel', 'r:sta', 'u', 'x', 'a']);
  assert.deepEqual(sequence.steps, ['c1', 'c1', 'r:vel', 'r:sta', 'u', 'x', 'a'], 'saved steps before the replay are kept');
  assert.deepEqual([w.view.buttons.map(b => b.clicks), w.rowEls.map(r => r.clicks), w.undo.clicks, w.reset.clicks, w.confirm.clicks], [[0, 1], [1, 1], 1, 1, 1]);
});

await test('jersey dialog: cancel, a number, and the board-number change', async () => {
  const w = world();
  w.openEntry();
  const first = w.replay.play(['j-']);
  assert.deepEqual(await first.then(s => s.steps.slice(1)), ['j-']);
  w.openEntry();
  await w.replay.play(['j7']);
  assert.equal(w.select.value, '7');
  w.select.value = '18';
  await w.replay.play(['n7']);
  assert.equal(w.board.clicks, 1, 'the opener is clicked once');
  assert.deepEqual(w.log, ['j-', 'j7', 'n7']);
});

await test('a control that is not ready yet is waited for frame by frame', async () => {
  const w = world();
  w.view.rendered = false; w.rowEls[0].ariaDisabled = true;
  w.onFrame.push(() => w.onFrame.push(() => { w.view.rendered = true; }));
  await w.replay.play(['c0']);
  assert.ok(w.frames() >= 2, 'waited for the render');
  w.onFrame.push(() => { w.rowEls[0].ariaDisabled = false; });
  await w.replay.play(['r:sta']);
  assert.deepEqual(w.log, ['c0', 'r:sta']);
});

await test('an open dialog holds back a non-dialog step', async () => {
  const w = world();
  w.openEntry();
  w.onFrame.push(() => w.onFrame.push(() => { w.doc.dialog = null; }));
  await w.replay.play(['u']);
  assert.ok(w.frames() >= 2);
  assert.equal(w.undo.clicks, 1);
});

// Plan §4-4 and reviewer finding 1 / follow-up C: the dialog the replay waits for, opened between two frames, is answered only
// by the replay.
const opensLate = (w, during) => { w.onFrame.push(() => { w.openEntry(); during(); }); };
await test('a back gesture while the replay plays does not close its dialog', async () => {
  const w = world();
  let held = null;
  opensLate(w, () => { held = back(w); });
  await w.replay.play(['j7']);
  assert.equal(held, true, 'the dialog stays open and unanswered during the replay');
  assert.equal(w.dialog.closed, 1, 'closed once, by the replay\'s answer');
  assert.deepEqual(w.log, ['j7'], 'only the replay answered it');
  assert.deepEqual(w.doc.listeners, [], 'listeners removed after the replay');
  w.openEntry();
  assert.equal(back(w), false, 'outside the replay the back gesture answers and closes the dialog again');
  const f = world();
  await rejects(f.replay.play(['q']), 'REPLAY_STEP');
  assert.deepEqual(f.doc.listeners, [], 'listeners removed after a failed replay');
});

await test('the player\'s clicks and Escape while the replay plays are held back', async () => {
  const w = world();
  opensLate(w, () => { w.userClick(w.cancelButton); w.userClick(w.okButton); w.userEscape(); });
  await w.replay.play(['j7']);
  assert.deepEqual([w.cancelButton.clicks, w.okButton.clicks], [0, 1], 'only the replay clicked');
  assert.deepEqual(w.log, ['j7']);
  w.openEntry();
  w.userClick(w.cancelButton);
  assert.equal(w.cancelButton.clicks, 1, 'the player clicks again after the replay');
});

await test('a dialog the browser closes anyway is opened again and answered by the replay', async () => {
  const w = world();
  opensLate(w, () => w.closeRequest(false));
  await w.replay.play(['j7']);
  assert.equal(w.dialog.opened, 2, 'opened again');
  assert.deepEqual(w.log, ['j7'], 'the forced close answered nothing');
  const n = world();
  n.board.onClick = () => n.onFrame.push(() => { n.openBoard(); n.closeRequest(false); });
  await n.replay.play(['n7']);
  assert.equal(n.dialog.opened, 2, 'the board-number dialog opened again');
  assert.deepEqual(n.log, ['n7']);
});

await test('the replay\'s own answer is not taken for a forced close', async () => {
  const w = world();
  w.openEntry();
  let reopened = null;
  w.onFrame.push(() => w.onFrame.push(() => { reopened = w.dialog.opened; w.openEntry(); }));
  await w.replay.play(['j7', 'j-']);
  assert.equal(reopened, 1, 'nothing reopened the answered dialog while waiting for the next one');
  assert.deepEqual(w.log, ['j7', 'j-']);
});

await test('a failure while that dialog is closed settles its pending answer', async () => {
  const w = world();
  opensLate(w, () => { w.closeRequest(false); w.S.done = true; });
  await rejects(w.replay.play(['j7']), 'REPLAY_CAREER_ENDED');
  assert.equal(w.pending(), null, 'the dialog\'s own close handling ran after the listeners were removed');
  assert.deepEqual(w.doc.listeners, []);
});

await test('a stale, accepted or other-year view is never clicked: timeout', async () => {
  for (const change of [v => { v.accepted = true; }, v => { v.year = 2026; }, v => { v.kind = 'RESULT'; }, v => { v.buttons[1].disabled = true; }, v => { v.buttons[1].isConnected = false; }]) {
    const w = world();
    change(w.view);
    await rejects(w.replay.play(['c1']), 'REPLAY_TIMEOUT');
    assert.deepEqual(w.view.buttons.map(b => b.clicks), [0, 0]);
  }
  const w = world();
  await rejects(w.replay.play(['c5']), 'REPLAY_TIMEOUT');
  await rejects(w.replay.play(['r:spd']), 'REPLAY_TIMEOUT');
});

// Reviewer finding 5: no frame runs while the page is hidden; that time does not count toward the step timeout.
await test('time spent hidden does not time a step out', async () => {
  const w = world();
  w.view.rendered = false;
  w.onFrame.push(() => { w.wait(10000); w.onFrame.push(() => w.onFrame.push(() => { w.view.rendered = true; })); });
  await w.replay.play(['c0']);
  assert.deepEqual(w.log, ['c0']);
});

// Reviewer finding 6: each step's record is checked before the next step is played.
await test('a step that records something else stops the replay before the next step', async () => {
  const w = world();
  w.view.buttons[1].onClick = () => { w.view.accepted = true; w.recorded.push('c0'); };
  await rejects(w.replay.play(['c1', 'u', 'a']), 'REPLAY_RECORD_MISMATCH');
  assert.deepEqual([w.undo.clicks, w.confirm.clicks], [0, 0]);
  const v = world();
  v.undo.onClick = () => v.recorded.push('u', 'x');
  await rejects(v.replay.play(['u', 'a']), 'REPLAY_RECORD_MISMATCH');
  assert.equal(v.confirm.clicks, 0, 'an extra record stops the replay too');
});

await test('the career ending stops the replay', async () => {
  const w = world();
  w.view.rendered = false;
  w.onFrame.push(() => { w.S.done = true; });
  await rejects(w.replay.play(['c0']), 'REPLAY_CAREER_ENDED');
});

await test('an unknown number fails and closes the dialog it was answering', async () => {
  const w = world();
  w.openEntry();
  await rejects(w.replay.play(['j99']), 'REPLAY_MISMATCH');
  assert.equal(w.dialog.closed, 1);
  assert.equal(w.doc.dialog, null);
  assert.equal(w.pending(), null, 'the dialog settled its pending answer');
});

await test('a dialog opened by the replay is closed when a later step fails', async () => {
  const w = world({numbers: ['18']});
  await rejects(w.replay.play(['n7']), 'REPLAY_MISMATCH');
  assert.equal(w.board.clicks, 1);
  assert.equal(w.dialog.closed, 1);
});

await test('the record must equal the played steps', async () => {
  const w = world();
  w.view.buttons[1].onClick = () => { w.view.accepted = true; w.recorded.push('c0'); };
  await rejects(w.replay.play(['c1']), 'REPLAY_RECORD_MISMATCH');
  const v = world();
  v.undo.onClick = () => {};
  await rejects(v.replay.play(['u']), 'REPLAY_TIMEOUT');
  const x = world();
  x.undo.onClick = () => x.recorded.push('u', 'u');
  await rejects(x.replay.play(['u', 'a']), 'REPLAY_RECORD_MISMATCH');
  const invalid = new ChoiceReplay({getState: () => ({}), choiceViews: {get: () => null}, doc: {}, readSequence: () => null});
  await rejects(invalid.play(['c0']), 'REPLAY_NO_SEQUENCE');
});

await test('an unknown step kind is refused', async () => {
  const w = world();
  await rejects(w.replay.play(['q']), 'REPLAY_STEP');
});

console.log(`choice-replay.test PASS (${passed})`);
