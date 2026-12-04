import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesAsset, matchesNavigation, packageResources, responseMatchesResource } from '../src/eurotunnel/offline/cachePolicy.js';
import { offlineStatus } from '../src/eurotunnel/offline/useOffline.js';

const scope = 'https://example.test/museum/';
const manifest = [
  { url: 'index.html', revision: 'revision' },
  { url: 'assets/index-bundle.js', revision: null },
  { url: 'assets/coastScene-extra.js', revision: null },
  { url: 'assets/exhibit-raster.png', revision: null },
  { url: '../api/account/', revision: 'never' },
  { url: 'horizon-connectivity.txt', revision: 'never' },
  { url: 'https://elsewhere.test/museum/assets/data.js', revision: 'never' },
];
const resources = packageResources(manifest, scope);

test('manifest admits public build assets and classifies the optional 3D chunk', () => {
  assert.equal(resources.length, 4);
  assert.equal(resources.filter(file => file.optional).length, 1);
  assert.equal(resources.at(-1).fetchUrl, scope);
  assert.equal(resources.at(-1).shell, true);
});

test('only app navigation can receive its HTML; account API, assets and probes cannot', () => {
  const navigation = url => matchesNavigation({ method: 'GET', mode: 'navigate', url }, scope);
  assert.equal(navigation(scope + '?view=map'), true);
  assert.equal(navigation(scope + 'index.html?exhibit=webb'), true);
  for (const path of ['../admin/', '../api/account/', 'assets/index-bundle.js', 'horizon-connectivity.txt']) {
    assert.equal(navigation(new URL(path, scope).href), false);
  }
  assert.equal(matchesNavigation({ method: 'GET', mode: 'cors', url: scope }, scope), false);
});

test('only exact cached public GET assets can match; no ranges, probe or mutation', () => {
  const request = (url, options) => new Request(new URL(url, scope), options);
  assert.ok(matchesAsset(request('assets/index-bundle.js'), resources));
  assert.equal(matchesAsset(request('assets/index-bundle.js?probe=1'), resources), null);
  assert.equal(matchesAsset(request('assets/index-bundle.js', { headers: { Range: 'bytes=0-1' } }), resources), null);
  assert.equal(matchesAsset(request('assets/index-bundle.js', { method: 'POST' }), resources), null);
  assert.equal(matchesAsset(request('horizon-connectivity.txt'), resources), null);
});

test('reject unsuccessful, partial, personalized, and wrongly typed responses', () => {
  const script = resources.find(file => file.url.includes('index-bundle'));
  const make = (status, headers) => new Response('body', { status, headers: { 'Content-Type': 'text/javascript', ...headers } });
  assert.equal(responseMatchesResource(make(200), script), true);
  assert.equal(responseMatchesResource(make(206), script), false);
  assert.equal(responseMatchesResource(make(404), script), false);
  assert.equal(responseMatchesResource(make(200, { 'Cache-Control': 'private' }), script), false);
  assert.equal(responseMatchesResource(make(200, { Vary: 'Accept, Cookie' }), script), false);
  assert.equal(responseMatchesResource(make(200, { 'Content-Type': 'text/html' }), script), false);
  assert.equal(responseMatchesResource(make(200, { 'Content-Type': 'application/octet-stream' }), script), false);
});

test('images labelled as generic binary by the host are accepted, HTML never is', () => {
  const image = { url: 'http://localhost/assets/carina-gallery-1a2b.webp', shell: false };
  const make = type => new Response('body', { status: 200, headers: { 'Content-Type': type } });
  assert.equal(responseMatchesResource(make('image/webp'), image), true);
  assert.equal(responseMatchesResource(make('application/octet-stream'), image), true);
  assert.equal(responseMatchesResource(make('text/html; charset=utf-8'), image), false);
});

test('missing essential files and missing optional files have different readiness states', () => {
  const status = (ready, available, optional = 0) => ({
    ready, required: { available, total: 3 }, optional: { available: optional, total: 1 },
  });
  assert.equal(offlineStatus(status(false, 0)), 'NOT_PREPARED');
  assert.equal(offlineStatus(status(false, 1)), 'ESSENTIAL_INCOMPLETE');
  assert.equal(offlineStatus(status(false, 1), 'resource', 'required'), 'FAILED');
  assert.equal(offlineStatus(status(true, 3)), 'OPTIONAL_INCOMPLETE');
  assert.equal(offlineStatus(status(true, 3, 1)), 'READY');
});
