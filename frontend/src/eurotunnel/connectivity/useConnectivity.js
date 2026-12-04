import { useCallback, useEffect, useRef, useState } from 'react';
import { observationIsSlow, probeConnectivity, stateFor, subscribeToPublicObservations } from './connectivity.js';

const initial = {
  state: 'UNKNOWN',
  browserHint: 'unknown',
  origin: 'unknown',
  backend: 'unknown',
  revision: 0,
};
const cooldownMs = 2500;
const retryMs = 1500;
// Idle visitors issue no requests, so silent loss or recovery needs a bounded
// heartbeat. It only runs while the page is visible and backs off when the
// signal is poor; the browser offline hint suspends it entirely.
export function heartbeatDelay(state, misses) {
  if (state === 'ONLINE') return 45_000;
  return Math.min(60_000, 8_000 * 2 ** Math.min(misses, 3));
}
const assetBase = import.meta.env?.BASE_URL ?? '/';
const proposedBackendMode = import.meta.env?.VITE_HORIZON_BACKEND_MODE;
const backendMode = ['integrated', 'static'].includes(proposedBackendMode) ? proposedBackendMode : 'auto';

const hint = () => navigator.onLine === false ? 'offline' : navigator.onLine === true ? 'online' : 'unknown';

export function useConnectivity() {
  const [snapshot, setSnapshot] = useState(initial);
  const checkRef = useRef(null);
  const check = useCallback(() => checkRef.current?.('manual'), []);

  useEffect(() => {
    const base = new URL(assetBase, location.href);
    let current = { ...initial, browserHint: hint() };
    let expected = backendMode === 'integrated';
    let active;
    let retry;
    let lastStarted = -Infinity;
    let slow = 0;
    let misses = 0;
    let beat;
    let live = true;

    function scheduleHeartbeat() {
      clearTimeout(beat);
      if (!live || document.visibilityState !== 'visible' || hint() === 'offline') return;
      beat = setTimeout(() => run('heartbeat'), heartbeatDelay(current.state, misses));
    }

    function publish(next, observations = {}) {
      if (!live) return;
      const changed = next !== current.state;
      current = {
        ...current,
        ...observations,
        state: next,
        revision: current.revision + Number(changed),
        changedAt: changed ? Date.now() : current.changedAt,
      };
      setSnapshot(current);
    }

    function cancel() {
      active?.abort();
      active = null;
      clearTimeout(retry);
    }

    async function run(source, followUp = false) {
      if (!live) return;
      const passive = source === 'request' || source === 'visible' || source === 'heartbeat';
      if (passive && (active || performance.now() - lastStarted < cooldownMs)) return;
      cancel();
      const browserHint = hint();
      if (source === 'online' || (source === 'manual' && ['OFFLINE', 'DEGRADED'].includes(current.state))) {
        publish('RECOVERING', { browserHint, source });
      }
      const runController = new AbortController();
      active = runController;
      lastStarted = performance.now();
      try {
        const result = await probeConnectivity({
          fetcher: fetch,
          base,
          signal: runController.signal,
          nonce: Date.now().toString(36),
          backendMode,
        });
        if (active !== runController || !live) return;
        if (result.backend === 'reachable') expected = true;
        const next = stateFor({ ...result, browserHint: hint(), backendExpected: expected, slowObservations: slow });
        publish(next, { ...result, browserHint: hint(), source });
        misses = next === 'ONLINE' ? 0 : misses + 1;
        if (next === 'DEGRADED' && !followUp) retry = setTimeout(() => run('retry', true), retryMs);
      } catch { /* A newer observation or disposal cancelled the probe. */ }
      finally {
        if (active === runController) {
          active = null;
          scheduleHeartbeat();
        }
      }
    }

    function markOffline() {
      cancel();
      publish('OFFLINE', { browserHint: 'offline', origin: 'unknown', backend: 'unknown', source: 'browser' });
      clearTimeout(beat);
    }
    const markOnline = () => run('online');
    const onVisible = () => {
      if (document.visibilityState === 'visible') run('visible');
      else clearTimeout(beat);
    };
    const unsubscribe = subscribeToPublicObservations(detail => {
      if (detail.outcome === 'success') {
        expected = true;
        slow = observationIsSlow(detail) ? slow + 1 : 0;
        if (slow >= 2 && current.state === 'ONLINE') {
          publish('DEGRADED', { backend: 'degraded', source: 'request' });
        }
        if (!observationIsSlow(detail) && ['DEGRADED', 'OFFLINE', 'UNKNOWN'].includes(current.state)) run('request');
        return;
      }
      run('request');
    });
    checkRef.current = run;
    window.addEventListener('offline', markOffline);
    window.addEventListener('online', markOnline);
    document.addEventListener('visibilitychange', onVisible);
    if (current.browserHint === 'offline') markOffline();
    else run('initial');
    return () => {
      live = false;
      cancel();
      clearTimeout(beat);
      unsubscribe();
      checkRef.current = null;
      window.removeEventListener('offline', markOffline);
      window.removeEventListener('online', markOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return { ...snapshot, check };
}
