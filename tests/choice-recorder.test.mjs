// QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9): the in-memory choice recorder keeps the start inputs and the
// compact steps, ignores product-made inputs inside quiet(), marks instead of throwing on a bad step, hands out copies,
// and never touches S or the RNG (it receives neither). Career-length replay of the record is qa-replay-e2e (audit).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ChoiceRecorder, CHOICE_STEP, CHOICE_SEQUENCE_FORMAT, CHOICE_SEQUENCE_SCHEMA, encodeChoiceSequence, decodeChoiceSequence, reportChoiceSequence, REPORT_CHOICES_LIMIT} from '../docs/src/engine/choice-recorder.js';

const source = readFileSync(new URL('../docs/src/engine/choice-recorder.js', import.meta.url), 'utf8');
assert.ok(!/\bimport\b|\bS\b|\bR\(|careerRng|document|window|localStorage|indexedDB/.test(source.replace(/^\/\/.*$/gm, '')), 'pure data module');

for (const ok of ['c0', 'c12', 'r:pow', 'r:sta', 'u', 'x', 'a', 'j18', 'j00', 'j-', 'n7']) assert.ok(CHOICE_STEP.test(ok), ok);
for (const bad of ['', 'c', 'c-1', 'r:', 'r:POW', 'j', 'n', 'n-', 'b1', 'u ', 'cx']) assert.ok(!CHOICE_STEP.test(bad), bad);

const recorder = new ChoiceRecorder({gameVersion: '9.9.9'});
recorder.record('c0');
assert.equal(recorder.snapshot(), null, 'nothing is kept before a career starts');

recorder.start({seed: 's1', pos: 'IF', name: '守田巧'});
for (const step of ['c1', 'r:pow', 'u', 'r:con', 'x', 'r:pow', 'a', 'c1', 'j51']) recorder.record(step);
recorder.quiet(() => recorder.record('c0'));
assert.equal(recorder.quiet(() => 42), 42, 'quiet returns the action result');
assert.throws(() => recorder.quiet(() => { throw new Error('boom'); }), /boom/);
recorder.record('n7');
const first = recorder.snapshot();
assert.deepEqual(first, {format: CHOICE_SEQUENCE_FORMAT, schemaVersion: CHOICE_SEQUENCE_SCHEMA, gameVersion: '9.9.9',
  start: {seed: 's1', pos: 'IF', name: '守田巧'}, from: {kind: 'START'},
  steps: ['c1', 'r:pow', 'u', 'r:con', 'x', 'r:pow', 'a', 'c1', 'j51', 'n7']}, 'quiet() step skipped, quiet depth restored after a throw');

first.steps.push('c9'); first.start.name = 'x';
assert.equal(recorder.snapshot().steps.length, 10, 'snapshot is a copy');
assert.equal(recorder.snapshot().start.name, '守田巧');

recorder.record('bogus');
assert.equal(recorder.snapshot().invalid, true, 'a bad step marks the sequence instead of throwing');
assert.equal(recorder.snapshot().steps.length, 10);

recorder.resume({seed: 's2', pos: 'P', name: '投山翔太', year: 2031});
assert.deepEqual(recorder.snapshot(), {format: CHOICE_SEQUENCE_FORMAT, schemaVersion: 2, gameVersion: '9.9.9',
  start: {seed: 's2', pos: 'P', name: '投山翔太'}, from: {kind: 'SAVE', year: 2031}, steps: []}, 'resume starts a new sequence');
recorder.start({seed: 's3', pos: 'C', name: '強肩剛'});
assert.deepEqual(recorder.snapshot().steps, [], 'start clears the previous career');
assert.equal(recorder.snapshot().invalid, undefined);

// Phase 2d (tasks/QA_REPLAY_PLAN.md §11): the year-start save keeps the steps as one string; a continued career goes on
// with the saved sequence, and a sequence that cannot continue it is dropped with a reason (Q3) instead of throwing.
{
  const career = {seed: 's4', pos: 'OF', name: '外野守', year: 2033};
  const playing = new ChoiceRecorder({gameVersion: '9.9.9'});
  playing.start(career);
  for (const step of ['c2', 'r:spd', 'a', 'j07']) playing.record(step);
  const snapshot = playing.snapshot();
  const saved = encodeChoiceSequence(snapshot);
  assert.deepEqual(saved, {...snapshot, steps: 'c2 r:spd a j07'});
  assert.deepEqual(snapshot.steps, ['c2', 'r:spd', 'a', 'j07'], 'encoding leaves the snapshot alone');
  assert.equal(encodeChoiceSequence(null), null);
  const savedCopy = JSON.parse(JSON.stringify(saved));
  const decoded = decodeChoiceSequence(saved, career);
  assert.deepEqual(decoded, {sequence: snapshot, reason: null});
  assert.deepEqual(saved, savedCopy, 'decoding leaves the saved data alone');
  decoded.sequence.start.name = 'x'; decoded.sequence.from.kind = 'x';
  assert.deepEqual(saved, savedCopy, 'decoded nested data is a copy');

  const continued = new ChoiceRecorder({gameVersion: '10.0.0'});
  assert.equal(continued.resume({...career, saved}), null, 'no drop reason');
  continued.record('c1');
  assert.deepEqual(continued.snapshot(), {...snapshot, steps: [...snapshot.steps, 'c1']},
    'the saved sequence goes on: same start, from and recorded gameVersion (Q5)');
  assert.deepEqual(saved, savedCopy, 'resume leaves the saved data alone');
  const later = structuredClone(saved);continued.resume({...career, saved: later});later.start.name = 'x';later.steps = 'c9';
  assert.deepEqual(continued.snapshot(), snapshot, 'resume keeps its own copy');

  const warnings = [], warn = console.warn;console.warn = (...args) => warnings.push(args);
  try {
    assert.equal(continued.resume({...career, saved: {...saved, steps: 'c2 bogus'}}), 'CHOICE_SEQUENCE_STEP');
    assert.deepEqual(continued.snapshot(), {format: CHOICE_SEQUENCE_FORMAT, schemaVersion: 2, gameVersion: '10.0.0',
      start: {seed: 's4', pos: 'OF', name: '外野守'}, from: {kind: 'SAVE', year: 2033}, steps: []}, 'a dropped sequence starts anew at the save year');
    assert.deepEqual(warnings, [['CHOICE_SEQUENCE_DROPPED', 'CHOICE_SEQUENCE_STEP']]);
    assert.equal(continued.resume({...career, saved: null}), null);
    assert.deepEqual(continued.snapshot().from, {kind: 'SAVE', year: 2033}, 'v2/v3 save: new sequence');
    assert.equal(warnings.length, 1, 'no sequence is not warned');
  } finally { console.warn = warn; }

  assert.deepEqual(decodeChoiceSequence(null, career), {sequence: null, reason: null}, 'no sequence is not a fault');
  assert.deepEqual(decodeChoiceSequence({...saved, steps: ''}, career).sequence.steps, []);
  assert.equal(decodeChoiceSequence({...saved, invalid: true}, career).sequence.invalid, true, 'an unusable mark is kept');
  const fromSave = {...saved, from: {kind: 'SAVE', year: 2031}};
  assert.deepEqual(decodeChoiceSequence(fromSave, career).sequence.from, {kind: 'SAVE', year: 2031});
  assert.equal(decodeChoiceSequence({...saved, from: {kind: 'SAVE', year: 2033}}, career).reason, null);

  const drops = [
    ['CHOICE_SEQUENCE_SHAPE', {...saved, format: 'other'}],
    ['CHOICE_SEQUENCE_SHAPE', {...saved, schemaVersion: 1}],
    ['CHOICE_SEQUENCE_SHAPE', {...saved, gameVersion: '2.17'}],
    ['CHOICE_SEQUENCE_SHAPE', {...saved, extra: 1}],
    ['CHOICE_SEQUENCE_SHAPE', {...saved, invalid: false}],
    ['CHOICE_SEQUENCE_SHAPE', {...saved, steps: ['c2']}],
    ['CHOICE_SEQUENCE_SHAPE', (({from, ...rest}) => rest)(saved)],
    ['CHOICE_SEQUENCE_SHAPE', [saved]],
    ['CHOICE_SEQUENCE_SHAPE', 'c2 a'],
    ['CHOICE_SEQUENCE_START', {...saved, start: {...saved.start, seed: 's5'}}],
    ['CHOICE_SEQUENCE_START', {...saved, start: {...saved.start, pos: 'P'}}],
    ['CHOICE_SEQUENCE_START', {...saved, start: {...saved.start, name: '別人'}}],
    ['CHOICE_SEQUENCE_START', {...saved, start: {...saved.start, extra: 1}}],
    ['CHOICE_SEQUENCE_FROM', {...saved, from: {kind: 'SAVE'}}],
    ['CHOICE_SEQUENCE_FROM', {...saved, from: {kind: 'SAVE', year: 2034}}],
    ['CHOICE_SEQUENCE_FROM', {...saved, from: {kind: 'SAVE', year: 0}}],
    ['CHOICE_SEQUENCE_FROM', {...saved, from: {kind: 'START', year: 2031}}],
    ['CHOICE_SEQUENCE_FROM', {...saved, from: {kind: 'OTHER'}}],
    ['CHOICE_SEQUENCE_STEP', {...saved, steps: 'c2  a'}],
    ['CHOICE_SEQUENCE_STEP', {...saved, steps: 'c2 bogus'}],
    ['CHOICE_SEQUENCE_STEP', {...saved, steps: ' c2'}],
  ];
  for (const [reason, value] of drops) assert.deepEqual(decodeChoiceSequence(value, career), {sequence: null, reason}, reason + ' ' + JSON.stringify(value).slice(0, 80));
}

// UX-MOBILE-01 I-2: onRecord runs after each step the sequence takes and after the step that makes it unusable, never for
// quiet or pre-start inputs, and a throwing listener does not stop recording.
{
  const seen = [];
  let recorder;
  recorder = new ChoiceRecorder({gameVersion: '9.9.9', onRecord: () => seen.push(recorder.snapshot().steps.join(' ') + (recorder.snapshot().invalid ? '!' : ''))});
  recorder.record('c0');
  assert.deepEqual(seen, [], 'nothing before start');
  recorder.start({seed: 's', pos: 'P', name: 'n'});
  recorder.record('c0'); recorder.quiet(() => recorder.record('j7')); recorder.record('r:pow'); recorder.record('bad');
  assert.deepEqual(seen, ['c0', 'c0 r:pow', 'c0 r:pow!']);
  const warnings = [], warn = console.warn; console.warn = (...a) => warnings.push(a.join(' '));
  try {
    const failing = new ChoiceRecorder({gameVersion: '9.9.9', onRecord: () => { throw new Error('listener'); }});
    failing.start({seed: 's', pos: 'P', name: 'n'}); failing.record('c0'); failing.record('c1');
    assert.deepEqual(failing.snapshot().steps, ['c0', 'c1']);
    assert.deepEqual(warnings, ['CHOICE_RECORD_LISTENER listener', 'CHOICE_RECORD_LISTENER listener']);
  } finally { console.warn = warn; }
}

// Phase 2c (§12): the bug report attachment holds the whole sequence from the career start and never the player name.
{
  const base = {format: CHOICE_SEQUENCE_FORMAT, schemaVersion: 2, gameVersion: '9.9.9', start: {seed: '種', pos: 'IF', name: '秘密太郎'}, from: {kind: 'START'}, steps: ['c0', 'r:pow', 'j-']};
  const copy = structuredClone(base), made = reportChoiceSequence(base);
  assert.deepEqual(base, copy, 'the snapshot is not changed');
  assert.equal(made.steps, 3);
  assert.equal(made.text, '{"format":"yakyujinsei-choice-sequence","schemaVersion":2,"gameVersion":"9.9.9","start":{"seed":"種","pos":"IF"},"from":{"kind":"START"},"steps":"c0 r:pow j-"}');
  assert.ok(!reportChoiceSequence({...base, extra: '秘密太郎', start: {...base.start, extra: '秘密太郎'}}).text.includes('秘密太郎'), 'unknown fields are never copied');
  assert.equal(reportChoiceSequence(null), null, 'no career');
  assert.equal(reportChoiceSequence({...base, steps: []}), null, 'no step yet');
  assert.deepEqual(reportChoiceSequence({...base, from: {kind: 'SAVE', year: 2030}}), {reason: 'SAVE'});
  assert.deepEqual(reportChoiceSequence({...base, invalid: true}), {reason: 'INVALID'});
  const room = REPORT_CHOICES_LIMIT - reportChoiceSequence({...base, steps: ['a']}).text.length, fill = n => 'c' + '1'.repeat(n);
  assert.equal(reportChoiceSequence({...base, steps: [fill(room)]}).text.length, REPORT_CHOICES_LIMIT, 'exactly the limit is accepted');
  assert.deepEqual(reportChoiceSequence({...base, steps: [fill(room + 1)]}), {reason: 'SIZE'});
}

console.log('choice-recorder.test PASS');
