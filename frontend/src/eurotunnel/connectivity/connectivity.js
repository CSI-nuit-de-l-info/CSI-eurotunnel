import { isCatalogue } from '../../data/contracts.js';

const sentinel = 'horizon2046-connectivity-v1';
const originTimeoutMs = 2500;
const backendTimeoutMs = 3500;

export function stateFor({ browserHint, origin, backend, backendExpected, slowObservations }) {
  if (origin === 'reachable') {
    if (backend === 'degraded' || backend === 'unreachable' || (backendExpected && backend === 'absent')
      || slowObservations >= 2) return 'DEGRADED';
    return 'ONLINE';
  }
  if (backend === 'reachable') return 'DEGRADED';
  if (browserHint === 'offline' || (origin === 'unreachable'
    && (backend === 'unreachable' || (!backendExpected && backend === 'absent')))) return 'OFFLINE';
  if (origin !== 'unknown') return 'DEGRADED';
  return 'UNKNOWN';
}

export function observationIsSlow(detail) {
  return detail.elapsedMs >= 1800 && detail.outcome === 'success';
}

const listeners = new Set();

export function reportPublicObservation(detail) {
  if (!detail || ['rejected', 'cancelled'].includes(detail.outcome)) return;
  for (const listen of listeners) listen(detail);
}

export function subscribeToPublicObservations(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function freshResponse(fetcher, url, timeout, signal, interpret) {
  signal.throwIfAborted();
  const controller = new AbortController();
  const cancel = () => controller.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetcher(url, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: controller.signal,
    });
    return await interpret(response);
  } catch {
    signal.throwIfAborted();
    return controller.signal.aborted ? 'degraded' : 'unreachable';
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

export function probeConnectivity({ fetcher, base, signal, nonce, backendMode = 'auto' }) {
  const originUrl = new URL('horizon-connectivity.txt', base);
  originUrl.searchParams.set('probe', nonce);
  const origin = freshResponse(fetcher, originUrl, originTimeoutMs, signal, async response => {
    if (!response.ok || !/^text\/plain\b/i.test(response.headers.get('content-type') ?? '')) return 'degraded';
    return (await response.text()).trim() === sentinel ? 'reachable' : 'degraded';
  });
  const backendUrl = new URL('/api/exhibits/', base);
  backendUrl.searchParams.set('probe', nonce);
  const backend = backendMode === 'static' ? Promise.resolve('absent') :
    freshResponse(fetcher, backendUrl, backendTimeoutMs, signal, async response => {
      const contentType = response.headers.get('content-type') ?? '';
      if (response.status === 404 || (response.ok && /^text\/html\b/i.test(contentType))) return 'absent';
      if (!response.ok || !/^(?:application\/json|[^;]+\+json)\b/i.test(contentType)) return 'degraded';
      try { return isCatalogue(await response.json()) ? 'reachable' : 'degraded'; }
      catch (error) {
        if (error.name === 'AbortError') throw error;
        return 'degraded';
      }
    });
  return Promise.all([origin, backend]).then(([origin, backend]) => ({ origin, backend }));
}
