import { isCatalogue, isResolution, isStage } from './contracts.js';
import { createOfflineDemo } from './offlineDemo.js';

const routes = {
  catalogue: { url: '/api/exhibits/', validate: isCatalogue },
  investigation: { url: '/api/investigation/', validate: isStage },
  resolve: { url: '/api/investigation/resolve/', validate: isResolution },
};

export class MuseumError extends Error {
  constructor(code, status) {
    super(code);
    this.name = 'MuseumError';
    this.code = code;
    this.status = status;
  }
}

async function requestOnline(fetcher, route, payload, signal, timeoutMs) {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const init = payload === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    };
    const response = await fetcher(route.url, { ...init, signal: controller.signal });
    if (!response.ok) {
      const unavailable = response.status === 404 || response.status >= 500;
      throw new MuseumError(unavailable ? 'unavailable' : 'rejected', response.status);
    }
    let data;
    try { data = await response.json(); }
    catch { throw new MuseumError('invalid-response'); }
    if (!route.validate(data)) throw new MuseumError('invalid-response');
    return data;
  } catch (error) {
    signal?.throwIfAborted();
    if (controller.signal.aborted) throw new MuseumError('timeout');
    if (error instanceof MuseumError) throw error;
    throw new MuseumError('unavailable');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export function createMuseumClient({ fetcher, loadSnapshot, timeoutMs = 4000, observe }) {
  let snapshot;

  async function request(name, { payload, signal, mode = 'auto' } = {}) {
    const route = routes[name];
    signal?.throwIfAborted();
    if (mode !== 'offline') {
      const started = performance.now();
      function report(outcome, status) {
        try { observe?.({ route: name, outcome, status, elapsedMs: performance.now() - started }); }
        catch { /* A connectivity observer cannot change request behavior. */ }
      }
      try {
        const data = await requestOnline(fetcher, route, payload, signal, timeoutMs);
        report('success');
        return { data, source: 'online' };
      } catch (error) {
        report(signal?.aborted ? 'cancelled' : error.code ?? 'unavailable', error.status);
        signal?.throwIfAborted();
        if (mode === 'online' || !(error instanceof MuseumError) || error.code === 'rejected') throw error;
      }
    }
    try {
      snapshot ??= loadSnapshot().then(createOfflineDemo).catch(error => {
        snapshot = undefined;
        throw error;
      });
      const demo = await snapshot;
      signal?.throwIfAborted();
      const data = demo[name](payload);
      if (!route.validate(data)) throw new Error('Invalid demo data');
      return { data, source: 'offline' };
    } catch {
      signal?.throwIfAborted();
      throw new MuseumError('offline-unavailable');
    }
  }

  return {
    catalogue: options => request('catalogue', options),
    investigation: options => request('investigation', options),
    resolve: (payload, options) => request('resolve', { ...options, payload }),
  };
}
