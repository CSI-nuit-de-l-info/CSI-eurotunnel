import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceReducer, deviceStatus, historyLimit, initialDevice, timestamp } from '../src/device/deviceSimulation.js';
import { deviceCaseGuidance, deviceEvidence } from '../src/device/deviceEvidence.js';
import { isDeviceEvidence } from '../src/mission/evidence.js';

const set = (state, type, value) => deviceReducer(state, { type, value });
const tick = { type: 'tick' };
const advance = (state, minutes) => Array.from({ length: minutes }, () => tick).reduce(deviceReducer, state);

test('clock and replay are deterministic, and reset restores the baseline', () => {
  const program = [{ type: 'weather', value: 'storm' }, tick, tick, { type: 'mode', value: 'economy' }, tick];
  const replay = () => program.reduce(deviceReducer, initialDevice());
  assert.deepEqual(replay(), replay());
  assert.equal(replay().minute, 3);
  assert.equal(timestamp(3), '2046-12-03T08:15:00.000Z');
  assert.deepEqual(advance(initialDevice(), 3), [tick, tick, tick].reduce(deviceReducer, initialDevice()));
  assert.deepEqual(set(replay(), 'reset'), initialDevice());
});

test('sampling, reporting and battery reflect the active mode and frequency', () => {
  const performance = advance(initialDevice(), 10);
  const economy = advance(set(initialDevice(), 'mode', 'economy'), 10);
  const slower = advance(set(initialDevice(), 'interval', 10), 10);
  assert.equal(advance(initialDevice(), 2).battery, 987);
  assert.ok(economy.battery > performance.battery);
  assert.equal(economy.history.length, 3);
  assert.equal(slower.history.length, 2);
  assert.ok(slower.battery > performance.battery);
  const delayed = advance(set(set(initialDevice(), 'mode', 'economy'), 'interval', 2), 6);
  assert.equal(delayed.history.at(-1).taken, 5);
  assert.equal(delayed.history.at(-1).received, 6);
  assert.equal(deviceStatus(delayed).age, 1);
});

test('connection loss stops reception while sampling, then restoration waits for a report', () => {
  const disconnected = advance(set(initialDevice(), 'connection', false), 7);
  assert.equal(disconnected.onboard.taken, 6);
  assert.equal(deviceStatus(disconnected).reading.received, 0);
  assert.ok(deviceStatus(disconnected).alerts.some(alert => alert.includes('ancienne')));
  const restored = set(disconnected, 'connection', true);
  assert.equal(restored.history.length, 1);
  assert.equal(advance(restored, 1).history.at(-1).received, 8);
  assert.equal(deviceStatus(advance(restored, 1)).recent, true);
});

test('pre-storm measurements are immediately inapplicable; storm affects new measurements and battery', () => {
  const storm = set(initialDevice(), 'weather', 'storm');
  assert.equal(deviceStatus(storm).recent, false);
  assert.equal(deviceStatus(storm).age, 0);
  const later = advance(storm, 2);
  assert.equal(later.history.at(-1).turbidity, 16);
  assert.ok(later.battery < advance(initialDevice(), 2).battery);
  assert.equal(deviceStatus(later).recent, true);
  const low = advance(storm, 300);
  assert.equal(low.battery, 0);
  assert.ok(deviceStatus(low).alerts.some(alert => alert.includes('Batterie faible')));
});

test('received history is bounded, with chronological and distinct samples', () => {
  const state = advance(set(initialDevice(), 'mode', 'economy'), 190);
  assert.equal(state.history.length, historyLimit);
  assert.ok(state.history.every((reading, index) => index === 0 || state.history[index - 1].taken < reading.taken));
  assert.equal(state.history.at(-1).received, 190);
});

test('device evidence validates and distinguishes a fresh reading from a reporting gap', () => {
  const reading = deviceEvidence(advance(set(initialDevice(), 'weather', 'storm'), 2));
  const gap = deviceEvidence(set(initialDevice(), 'weather', 'storm'));
  for (const item of [reading, gap]) assert.ok(isDeviceEvidence(item));
  assert.equal(reading.value, 16);
  assert.equal(gap.value, null);
  assert.equal(gap.type, 'reporting-gap');
  assert.notEqual(deviceCaseGuidance(reading).publication, deviceCaseGuidance(gap).publication);
  assert.equal(isDeviceEvidence({ ...reading, age: 10 }), false);
  const fast = advance(set(initialDevice(), 'weather', 'storm'), 6);
  const slow = advance(set(set(initialDevice(), 'weather', 'storm'), 'interval', 10), 6);
  assert.equal(deviceEvidence(fast).type, 'measurement');
  assert.equal(deviceEvidence(slow).type, 'reporting-gap');
});
