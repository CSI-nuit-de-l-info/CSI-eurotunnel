import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveMessage, journeyMessage, networkMessage, signalBars, stageLabels } from '../src/eurotunnel/communications.js';
import { heartbeatDelay } from '../src/eurotunnel/connectivity/useConnectivity.js';
import { crossingReducer, initialCrossing } from '../src/eurotunnel/crossing.js';

const pairs = message => [message.title, message.body];

test('every network message pairs a creative title with plain French and English text', () => {
  for (const [from, to] of [['ONLINE', 'DEGRADED'], ['DEGRADED', 'OFFLINE'], ['OFFLINE', 'RECOVERING'], ['RECOVERING', 'ONLINE']]) {
    for (const ready of [true, false]) {
      const message = networkMessage(from, to, ready);
      assert.ok(message, from + '→' + to);
      for (const [fr, en] of pairs(message)) {
        assert.ok(fr.length > 5 && en.length > 5);
        assert.notEqual(fr, en);
      }
    }
  }
});

test('no announcement for the first diagnosis or a repeated state', () => {
  assert.equal(networkMessage('UNKNOWN', 'ONLINE', true), null);
  assert.equal(networkMessage('OFFLINE', 'OFFLINE', true), null);
  assert.equal(networkMessage('ONLINE', 'UNKNOWN', true), null);
});

test('offline messages never promise prepared archives that do not exist', () => {
  const unprepared = networkMessage('ONLINE', 'OFFLINE', false);
  assert.equal(unprepared.title[0], 'Archives incomplètes');
  assert.doesNotMatch(unprepared.body[0], /prennent le relais/);
  const prepared = networkMessage('ONLINE', 'OFFLINE', true);
  assert.equal(prepared.title[0], 'Liaison temporelle interrompue');
  assert.match(prepared.body[1], /prepared archives/);
});

test('recovery never claims synchronisation succeeded', () => {
  for (const message of [networkMessage('RECOVERING', 'ONLINE', true), networkMessage('OFFLINE', 'RECOVERING', true)]) {
    assert.doesNotMatch(message.body.join(' '), /synchronis/i);
  }
});

test('archive notices follow real preparation outcomes only', () => {
  assert.equal(archiveMessage('PREPARING', 'READY').title[0], 'Archives embarquées');
  assert.match(archiveMessage('PREPARING', 'OPTIONAL_INCOMPLETE').body[0], /facultative/);
  assert.equal(archiveMessage('PREPARING', 'FAILED').title[0], 'Archives incomplètes');
  assert.equal(archiveMessage('CHECKING', 'READY'), null);
  assert.equal(archiveMessage('READY', 'READY'), null);
});

test('every required journey event has a bilingual announcement and stage label', () => {
  for (const stage of ['boarding', 'departure', 'tunnel', 'turbulence', 'family', 'british', 'arrival', 'french', 'complete']) {
    const message = journeyMessage(stage);
    assert.equal(message.kind, 'journey');
    assert.equal(stageLabels[stage].length, 2);
  }
  assert.equal(journeyMessage('cancelled'), undefined);
});

test('signal ticks reflect state and the idle heartbeat backs off without polling fast', () => {
  assert.deepEqual(['ONLINE', 'DEGRADED', 'RECOVERING', 'OFFLINE'].map(signalBars), [4, 2, 1, 0]);
  assert.equal(heartbeatDelay('ONLINE', 0), 45_000);
  assert.deepEqual([0, 1, 2, 3, 9].map(misses => heartbeatDelay('DEGRADED', misses)), [8_000, 16_000, 32_000, 60_000, 60_000]);
});

test('exit, restart and family dismissal touch only crossing state', () => {
  const board = crossingReducer(initialCrossing, { type: 'board' });
  const first = crossingReducer(board, { type: 'start', mode: 'demo', leg: 'outbound', id: 'a', now: 0 });
  assert.equal(crossingReducer(board, { type: 'pause', now: 1 }), board);
  const dismissed = crossingReducer(first, { type: 'dismiss-family' });
  assert.equal(dismissed.familyDismissed, true);
  const exited = crossingReducer(dismissed, { type: 'exit' });
  assert.deepEqual(exited, { version: 1, status: 'cancelled' });
  const restarted = crossingReducer(crossingReducer(exited, { type: 'board' }), { type: 'start', mode: 'demo', leg: 'outbound', id: 'b', now: 5 });
  assert.equal(restarted.id, 'b');
  assert.equal(restarted.familyDismissed, false);
});
