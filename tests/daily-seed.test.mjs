import assert from 'node:assert/strict';
import { dailyLabel, dailySeed, initializeDailySeed } from '../docs/src/ui/daily-seed.js';

// The day changes at midnight Japan time (UTC+9, no daylight saving).
assert.equal(dailySeed(new Date('2026-12-12T14:59:59.999Z')), 'daily-2026-12-12');
assert.equal(dailySeed(new Date('2026-12-12T15:00:00.000Z')), 'daily-2026-12-13');
assert.equal(dailySeed(new Date('2026-12-31T15:00:00Z')), 'daily-2027-01-01', 'year boundary');
assert.equal(dailySeed(new Date('2028-02-28T15:00:00Z')), 'daily-2028-02-29', 'leap day');
assert.equal(dailySeed(new Date('2026-01-05T00:00:00Z')), 'daily-2026-01-05', 'two-digit month and day');
assert.equal(dailyLabel(new Date('2026-12-12T15:00:00Z')), '今日のシード（12/13）');
assert.equal(dailyLabel(new Date('2026-01-05T00:00:00Z')), '今日のシード（1/5）', 'no leading zeros in the label');

// The seed survives the start-time normalization unchanged (NFKC, trim, control characters, 24 characters).
for (const seed of [dailySeed(new Date('2026-12-13T00:00:00Z')), dailySeed(new Date('9999-12-31T00:00:00Z'))]) {
  assert.equal([...seed.normalize('NFKC').trim().replace(/[\u0000-\u001f\u007f-\u009f]/g, '')].slice(0, 24).join(''), seed);
  assert.ok(seed.length <= 24);
}

function fakeDocument({ trigger = true, field = true } = {}) {
  const listeners = {};
  const nodes = {
    'seed-daily': trigger ? { textContent: '今日のシード', addEventListener: (type, fn) => { listeners[type] = fn; } } : null,
    'seed-show': field ? { value: 'abc12345' } : null,
  };
  return { documentRef: { getElementById: id => nodes[id] ?? null }, nodes, listeners };
}

// The entry shows today's date and, when pressed, only fills the seed field with the date at that moment.
{
  let now = new Date('2026-12-13T14:59:00Z');
  const { documentRef, nodes, listeners } = fakeDocument();
  initializeDailySeed({ documentRef, now: () => now });
  assert.equal(nodes['seed-daily'].textContent, '今日のシード（12/13）');
  assert.equal(nodes['seed-show'].value, 'abc12345', 'loading does not change the seed');
  now = new Date('2026-12-13T15:00:00Z');
  let prevented = 0;
  listeners.click({ preventDefault: () => { prevented++; } });
  assert.equal(prevented, 1, 'the link does not navigate');
  assert.equal(nodes['seed-show'].value, 'daily-2026-12-14', 'the date is taken when pressed');
  assert.equal(nodes['seed-daily'].textContent, '今日のシード（12/14）');
}

// Missing nodes are ignored.
for (const options of [{ trigger: false }, { field: false }]) {
  const { documentRef, listeners } = fakeDocument(options);
  assert.doesNotThrow(() => initializeDailySeed({ documentRef, now: () => new Date() }));
  assert.equal(listeners.click, undefined);
}

console.log('daily-seed.test: PASS');
