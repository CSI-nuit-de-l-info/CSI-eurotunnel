import test from 'node:test';
import assert from 'node:assert/strict';
import { AccountError, createAccountClient } from '../src/account/accountClient.js';
import { emptyProgress, hasProgress, mergeProgress, normalizeProgress, progressAfterSignIn } from '../src/account/accountProgress.js';
import { initialMission, missionReducer } from '../src/mission/missionState.js';

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const member = { user: { username: 'ada', displayName: 'Ada' }, progress: {} };
const decided = missionReducer(initialMission(), { type: 'decide', choice: 'wait' });

function recorder(response) {
  const calls = [];
  const fetcher = async (url, init) => { calls.push({ url, init }); return typeof response === 'function' ? response() : response; };
  return { calls, fetcher };
}

test('mutating account calls send the CSRF cookie and JSON body', async () => {
  const { calls, fetcher } = recorder(json(201, member));
  const client = createAccountClient({ fetcher, cookies: () => 'theme=dark; csrftoken=abc%2B123' });
  const data = await client.signup({ username: 'ada', password: 'secret-long', displayName: 'Ada', progress: { passport: { visited: [] } } });
  assert.deepEqual(data, member);
  assert.equal(calls[0].url, '/api/account/signup/');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers['X-CSRFToken'], 'abc+123');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(calls[0].init.body).progress, { passport: { visited: [] } });
});

test('reading the account sends no CSRF header', async () => {
  const { calls, fetcher } = recorder(json(200, { user: null, progress: null }));
  await createAccountClient({ fetcher }).me();
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.headers['X-CSRFToken'], undefined);
});

test('account errors are classified for the interface', async () => {
  const fail = async (response, code) => {
    const client = createAccountClient({ fetcher: async () => { if (response instanceof Error) throw response; return response; } });
    await assert.rejects(client.login({ username: 'a', password: 'b' }), error => error instanceof AccountError && error.code === code);
  };
  await fail(new TypeError('network'), 'unavailable');
  await fail(json(404, null), 'unavailable');
  await fail(json(502, null), 'unavailable');
  await fail(json(429, {}), 'throttled');
  await fail(json(403, {}), 'forbidden');
  await fail(json(200, { unexpected: true }), 'invalid-response');
  const client = createAccountClient({ fetcher: async () => json(400, { username: ['Déjà pris.'], password: ['Trop court.', 'Trop commun.'] }) });
  await assert.rejects(client.signup({ username: 'a', password: 'b' }), error =>
    error.code === 'rejected' && error.fields.username === 'Déjà pris.' && error.fields.password === 'Trop court. Trop commun.');
  const invalid = createAccountClient({ fetcher: async () => json(400, { detail: 'Identifiant ou mot de passe incorrect.' }) });
  await assert.rejects(invalid.login({ username: 'a', password: 'b' }), { message: 'Identifiant ou mot de passe incorrect.' });
});

test('a slow server times out instead of blocking the visit', async () => {
  const fetcher = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
  await assert.rejects(createAccountClient({ fetcher, timeoutMs: 10 }).me(), { code: 'timeout' });
});

test('logout accepts an empty 204 response', async () => {
  const { fetcher } = recorder({ ok: true, status: 204, json: async () => { throw new Error('no body'); } });
  assert.equal(await createAccountClient({ fetcher }).logout(), null);
});

test('empty and invalid progress normalize to a fresh visit', () => {
  assert.deepEqual(normalizeProgress(null), emptyProgress());
  assert.deepEqual(normalizeProgress({ passport: { visited: 'webb' }, mission: { version: 99 } }), emptyProgress());
  assert.equal(hasProgress(emptyProgress()), false);
  assert.equal(hasProgress({ passport: { visited: ['webb'] } }), true);
  assert.equal(hasProgress({ mission: decided }), true);
});

test('merging keeps every discovery once and the most advanced mission', () => {
  const server = { passport: { visited: ['webb', 'crispr'] }, mission: initialMission() };
  const local = { passport: { visited: ['crispr', 'dart'], investigation: true }, mission: decided };
  const merged = mergeProgress(server, local);
  assert.deepEqual(merged.passport.visited, ['webb', 'crispr', 'dart']);
  assert.equal(merged.passport.investigation, true);
  assert.equal(merged.mission.namibDecision, 'wait');
  assert.deepEqual(mergeProgress(emptyProgress(), local).passport.visited, ['crispr', 'dart']);
  assert.deepEqual(mergeProgress(server, null).passport.visited, ['webb', 'crispr']);
});

test('progress cached for another account is never merged into a new session', () => {
  const server = { passport: { visited: ['webb'] } };
  const local = { passport: { visited: ['dart'] } };
  assert.deepEqual(progressAfterSignIn({ owner: 'grace', username: 'ada', local, server }).passport.visited, ['webb']);
  assert.deepEqual(progressAfterSignIn({ owner: 'ada', username: 'ada', local, server }).passport.visited, ['dart', 'webb']);
  assert.deepEqual(progressAfterSignIn({ owner: null, username: 'ada', local, server }).passport.visited, ['webb', 'dart']);
});

test('the mission reducer restores a saved journey through validation', () => {
  assert.equal(missionReducer(initialMission(), { type: 'restore', value: decided }).namibDecision, 'wait');
  assert.deepEqual(missionReducer(decided, { type: 'restore', value: { version: 3, namibDecision: 'hack' } }), initialMission());
});

test('a CSRF refusal refreshes the token once and retries', async () => {
  const replies = [json(403, { detail: 'CSRF Failed: CSRF token missing.' }), json(200, { user: null, progress: null }), json(200, member)];
  const { calls, fetcher } = recorder(() => replies.shift());
  const data = await createAccountClient({ fetcher }).login({ username: 'ada', password: 'x' });
  assert.deepEqual(data, member);
  assert.deepEqual(calls.map(call => call.url), ['/api/account/login/', '/api/account/', '/api/account/login/']);
  const always = createAccountClient({ fetcher: async ({ length }) => json(403, { detail: 'CSRF Failed: Origin checking failed.' }) });
  await assert.rejects(always.login({ username: 'ada', password: 'x' }), { code: 'csrf' });
});
