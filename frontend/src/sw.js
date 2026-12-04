import { cachePrefix, matchesAsset, matchesNavigation, packageResources, responseMatchesResource } from './eurotunnel/offline/cachePolicy.js';

const scope = self.registration.scope;
const base = new URL(scope);
const resources = packageResources(self.__WB_MANIFEST, scope);
const required = resources.filter(file => !file.optional);
const optional = resources.filter(file => file.optional);
const shell = required.find(file => file.shell);
const revision = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(resources)))
  .then(bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join(''));
const cacheName = revision.then(value => cachePrefix + value);
const openCache = async () => caches.open(await cacheName);
let operation;

async function count(cache, files) {
  let available = 0;
  for (const file of files) if (await cache.match(file.url)) available++;
  return { available, total: files.length };
}

async function inventory(cache = null) {
  const activeCache = cache ?? await openCache();
  const [core, extra] = await Promise.all([count(activeCache, required), count(activeCache, optional)]);
  return {
    revision: await revision,
    required: core,
    optional: extra,
    running: operation?.kind ?? null,
    ready: Boolean(shell) && core.available === core.total,
  };
}

async function validateShell(response) {
  const html = await response.clone().text();
  const links = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)]
    .map(match => new URL(match[1], scope).href);
  const runtime = links.filter(link => /\/assets\/[^/]+\.(?:js|css)$/.test(link));
  return runtime.some(link => /\.js$/.test(link))
    && runtime.every(link => required.some(file => file.url === link));
}

async function store(cache, file, signal) {
  if (await cache.match(file.url)) return;
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  signal.throwIfAborted();
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(file.fetchUrl, {
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
    });
    if (!responseMatchesResource(response, file) || (file.shell && !await validateShell(response))) {
      throw new Error('resource');
    }
    controller.signal.throwIfAborted();
    await cache.put(file.url, response);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

async function publishInventory() {
  const status = await inventory();
  for (const client of await self.clients.matchAll({ type: 'window' })) {
    client.postMessage({ type: 'horizon:inventory', status });
  }
}

async function prepare(cache, files, signal, onProgress = () => {}) {
  if (!shell || required.length < 2) throw new Error('manifest');
  const items = files.filter(file => !file.shell);
  const failed = [];
  let quotaError;
  const lanes = Array.from({ length: Math.min(items.length, 4) }, async () => {
    while (items.length && !signal.aborted) {
      const file = items.shift();
      try { await store(cache, file, signal); }
      catch (error) {
        if (error.name === 'QuotaExceededError') quotaError = error;
        failed.push(new URL(file.url).pathname);
      }
      await onProgress();
    }
  });
  await Promise.all(lanes);
  signal.throwIfAborted();
  if (quotaError) throw quotaError;
  if (!failed.length && files.includes(shell)) {
    try { await store(cache, shell, signal); }
    catch (error) {
      if (error.name === 'QuotaExceededError') throw error;
      failed.push(new URL(shell.url).pathname);
    }
  }
  signal.throwIfAborted();
  return failed;
}

self.addEventListener('install', event => {
  // The first visitor explicitly downloads their travel package. An update
  // stages its replacement before waiting so the active version stays usable.
  if (self.registration.active) {
    event.waitUntil((async () => {
      const failures = await prepare(await openCache(), required, new AbortController().signal);
      if (failures.length) throw new Error('Offline update has missing required assets.');
    })());
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const current = await cacheName;
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== current)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function navigate(request) {
  try {
    const cache = await openCache();
    const entry = shell && await cache.match(shell.url);
    if (entry && (await count(cache, required)).available === required.length) return entry;
  } catch { /* Fall back to normal delivery when storage is blocked. */ }
  try { return await fetch(request); }
  catch {
    return new Response(
      '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Horizon 2046</title><h1>Archives indisponibles</h1><p>Reconnectez-vous pour préparer les archives.</p><p lang="en">Archives unavailable. Reconnect to prepare the archives.</p></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
    );
  }
}

async function loadAsset(request, asset) {
  try {
    const cache = await openCache();
    const cached = await cache.match(asset.url);
    if (cached) return cached;
  } catch { /* A miss or disabled storage is a normal network read. */ }
  return fetch(request);
}

self.addEventListener('fetch', event => {
  if (matchesNavigation(event.request, scope)) {
    event.respondWith(navigate(event.request));
    return;
  }
  const asset = matchesAsset(event.request, resources);
  if (asset) event.respondWith(loadAsset(event.request, asset));
});

async function answer({ action, clientId, port }) {
  if (action === 'cancel') {
    if (operation?.clientId === clientId) operation.controller.abort();
    port.postMessage({ status: await inventory() });
    return;
  }
  if (action === 'check' || operation) {
    port.postMessage({ status: await inventory() });
    return;
  }
  const kind = action === 'prepare-optional' ? 'optional' : 'required';
  const controller = new AbortController();
  operation = { kind, controller, clientId };
  let failures = [];
  let error;
  try {
    await publishInventory();
    failures = await prepare(await openCache(), kind === 'optional' ? optional : required, controller.signal, publishInventory);
    if (failures.length) error = 'resource';
  } catch (failure) {
    error = controller.signal.aborted ? 'cancelled' : failure.name === 'QuotaExceededError' ? 'quota' : 'storage';
  } finally {
    operation = null;
  }
  const status = await inventory();
  await publishInventory();
  port.postMessage({ status, failures, error, kind });
}

self.addEventListener('message', event => {
  const port = event.ports[0];
  const { type, action } = event.data ?? {};
  if (!port || type !== 'horizon:offline' || !event.source?.url) return;
  const source = new URL(event.source.url);
  if (source.origin !== base.origin || !source.pathname.startsWith(base.pathname)) return;
  if (!['check', 'prepare', 'prepare-optional', 'cancel'].includes(action)) return;
  event.waitUntil(answer({ action, clientId: event.source.id, port }).catch(() => port.postMessage({ error: 'storage' })));
});
