// QA-REPLAY-01 phase 2a (tasks/QA_REPLAY_PLAN.md §9): the in-memory choice recorder keeps the start inputs and the
// compact steps, ignores product-made inputs inside quiet(), marks instead of throwing on a bad step, hands out copies,
// and never touches S or the RNG (it receives neither). Career-length replay of the record is qa-replay-e2e (audit).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ChoiceRecorder, CHOICE_STEP, CHOICE_SEQUENCE_FORMAT, CHOICE_SEQUENCE_SCHEMA} from '../docs/src/engine/choice-recorder.js';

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

console.log('choice-recorder.test PASS');
