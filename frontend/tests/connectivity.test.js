import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeConnectivity, reportPublicObservation, stateFor, subscribeToPublicObservations } from '../src/eurotunnel/connectivity/connectivity.js';
import { createMuseumClient } from '../src/data/museumClient.js';

test('origin and backend evidence stay distinct', () => {
  assert.equal(stateFor({ origin: 'reachable', backend: 'absent', backendExpected: false }), 'ONLINE');
  assert.equal(stateFor({ origin: 'reachable', backend: 'absent', backendExpected: true }), 'DEGRADED');
  assert.equal(stateFor({ origin: 'reachable', backend: 'unreachable' }), 'DEGRADED');
  assert.equal(stateFor({ origin: 'reachable', backend: 'reachable', slowObservations: 2 }), 'DEGRADED');
  assert.equal(stateFor({ origin: 'unreachable', backend: 'unreachable', browserHint: 'online' }), 'OFFLINE');
  assert.equal(stateFor({ origin: 'degraded', backend: 'degraded', browserHint: 'online' }), 'DEGRADED');
});

test('the origin probe requires a fresh uncredentialed response with the expected marker', async () => {
  const reqs = [];
  const fixture = { base: 'https://example.test/', signal: new AbortController().signal, nonce: 'test' };
  const probes = await probeConnectivity({ ...fixture, fetcher: (url, init) => {
    reqs.push({ url, init });
    if (url.pathname === '/horizon-connectivity.txt') {
      return Promise.resolve(new Response('horizon2046-connectivity-v1', { headers: { 'Content-Type': 'text/plain' } }));
    }
    return Promise.resolve(new Response('[]', { headers: { 'Content-Type': 'application/json' } }));
  } });
  assert.deepEqual(probes, { origin: 'reachable', backend: 'reachable' });
  assert.ok(reqs.every(({ url, init }) => url.search === '?probe=test'
    && init.cache === 'no-store' && init.credentials === 'omit' && init.redirect === 'error'));
  const navigationFallback = await probeConnectivity({ ...fixture, backendMode: 'static', fetcher: async () =>
    new Response('<html>not the probe</html>', { headers: { 'Content-Type': 'text/html' } }) });
  assert.deepEqual(navigationFallback, { origin: 'degraded', backend: 'absent' });
});

test('reject and caller cancellation observations do not affect network diagnosis', () => {
  const seen = [];
  const stop = subscribeToPublicObservations(detail => seen.push(detail.outcome));
  for (const outcome of ['rejected', 'cancelled', 'timeout', 'success']) reportPublicObservation({ outcome });
  stop();
  reportPublicObservation({ outcome: 'unavailable' });
  assert.deepEqual(seen, ['timeout', 'success']);
});

test('public request failures are observed before the museum falls back to its local snapshot', async () => {
  const sequence = [];
  const museum = createMuseumClient({
    fetcher: async () => new Response('{}', { status: 503 }),
    loadSnapshot: async () => { sequence.push('snapshot'); return { exhibits: [], mission: {} }; },
    observe: ({ outcome, status }) => sequence.push([outcome, status]),
  });
  assert.deepEqual(await museum.catalogue(), { source: 'offline', data: [] });
  assert.deepEqual(sequence, [['unavailable', 503], 'snapshot']);
});
