import test from 'node:test';
import assert from 'node:assert/strict';
import { crossingReducer, crossingView, initialCrossing, restoreCrossing } from '../src/eurotunnel/crossing.js';

function start(mode = 'demo', leg = 'outbound') {
  return crossingReducer(crossingReducer(initialCrossing, { type: 'board' }),
    { type: 'start', mode, leg, id: 'example', now: 0 });
}

test('the accelerated crossing visits required events and clears its overrides', () => {
  const state = start();
  assert.equal(crossingView(state, 25_000).theme, 'dark');
  assert.equal(crossingView(state, 60_000).stage, 'turbulence');
  assert.equal(crossingView(state, 85_000).stage, 'family');
  assert.equal(crossingView(state, 150_000).locale, 'en');
  assert.equal(crossingView(state, 200_000).locale, 'fr');
  const complete = crossingReducer(state, { type: 'tick', now: 230_000 });
  assert.equal(complete.status, 'completed');
  assert.equal(crossingView(complete, 230_000).locale, null);
  assert.equal(crossingView(complete, 230_000).theme, null);
});

test('pause and resume preserve elapsed time through restoration', () => {
  const paused = crossingReducer(start(), { type: 'pause', now: 30_000 });
  const restored = restoreCrossing(JSON.parse(JSON.stringify(paused)));
  assert.equal(crossingView(restored, 250_000).stage, 'tunnel');
  const resumed = crossingReducer(restored, { type: 'resume', now: 250_000 });
  assert.equal(crossingView(resumed, 280_000).stage, 'turbulence');
  assert.equal(restoreCrossing({ ...resumed, elapsed: -1 }), initialCrossing);
});

test('normal outbound and French return are separate itineraries', () => {
  assert.equal(crossingView(start('normal'), 33 * 60_000).locale, 'en');
  assert.equal(crossingView(start('normal', 'return'), 33 * 60_000).locale, 'fr');
});
