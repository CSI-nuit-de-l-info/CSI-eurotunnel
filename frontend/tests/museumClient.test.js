import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMuseumClient } from '../src/data/museumClient.js';
import { createOfflineDemo } from '../src/data/offlineDemo.js';

const content = name => JSON.parse(readFileSync(new URL('../../backend/museum_api/' + name + '.json', import.meta.url), 'utf8'));
const snapshot = { exhibits: content('exhibits'), mission: content('mission') };
const demo = createOfflineDemo(snapshot);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });

function client(fetcher, timeoutMs) {
  return createMuseumClient({ fetcher, loadSnapshot: async () => snapshot, timeoutMs });
}

test('a valid empty catalogue stays online and does not use the snapshot', async () => {
  const museum = createMuseumClient({
    fetcher: async () => json([]),
    loadSnapshot: async () => { assert.fail('Snapshot should not load'); },
  });
  assert.deepEqual(await museum.catalogue(), { data: [], source: 'online' });
});

test('uses the embedded data after a network error, missing route, server error, or invalid response', async () => {
  for (const fetcher of [
    async () => { throw new TypeError('Connection refused'); },
    async () => json({}, 404),
    async () => json({}, 503),
    async () => json([{}]),
    async () => new Response('<html>'),
    async () => json([{ ...snapshot.exhibits[0], link: ['Unsafe', 'javascript:alert(1)'] }]),
  ]) {
    const { source, data } = await client(fetcher).catalogue();
    assert.equal(source, 'offline');
    assert.equal(data.length, snapshot.exhibits.length);
  }
});

test('bounds a pending fetch with a timeout, and does not fallback on caller cancellation', async () => {
  const fetcher = (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  assert.equal((await client(fetcher, 5).catalogue()).source, 'offline');
  const controller = new AbortController();
  const pending = client(fetcher).catalogue({ signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

test('validates stages and results and retains the choice when the server rejects it', async () => {
  const invalid = client(async () => json({ id: 'unexpected' }));
  assert.deepEqual(await invalid.investigation(), { data: demo.investigation(), source: 'offline' });
  const payload = { stage: 'signalement', choice: 'observation' };
  assert.deepEqual(await invalid.resolve(payload), { data: demo.resolve(payload), source: 'offline' });
  const rejected = client(async () => json({ choice: ['Invalid'] }, 400));
  await assert.rejects(rejected.resolve(payload), { code: 'rejected', status: 400 });
});

test('an offline case resolves locally without another network request and rejects unknown choices', async () => {
  let requests = 0;
  const museum = client(async () => { requests += 1; return json({}, 501); });
  assert.equal((await museum.investigation()).source, 'offline');
  assert.equal((await museum.resolve({ stage: 'signalement', choice: 'confirmation' }, { mode: 'offline' })).data.next.id, 'correction');
  assert.equal(requests, 1);
  await assert.rejects(museum.resolve({ stage: 'signalement', choice: 'historique' }, { mode: 'offline' }), { code: 'offline-unavailable' });
});

test('reports an unusable snapshot and allows retry', async () => {
  let attempts = 0;
  const museum = createMuseumClient({
    fetcher: async () => json({}, 503),
    loadSnapshot: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('Snapshot unavailable');
      return snapshot;
    },
  });
  await assert.rejects(museum.catalogue(), { code: 'offline-unavailable' });
  assert.equal((await museum.catalogue()).source, 'offline');
});
