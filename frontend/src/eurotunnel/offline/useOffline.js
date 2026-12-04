import { useCallback, useEffect, useRef, useState } from 'react';

const empty = { available: 0, total: 0 };
const initial = { state: 'NOT_PREPARED', required: empty, optional: empty };
const production = Boolean(import.meta.env?.PROD);
const assetBase = import.meta.env?.BASE_URL ?? '/';
let registrationPromise;

function workerRegistration(serviceWorker) {
  const base = new URL(assetBase, location.href);
  registrationPromise ??= serviceWorker.register(new URL('sw.js', base), {
    scope: base.pathname,
    updateViaCache: 'none',
  }).catch(error => {
    registrationPromise = undefined;
    throw error;
  });
  return registrationPromise;
}

export function offlineStatus(status, error, kind) {
  if (!status) return error ? 'FAILED' : 'CHECKING';
  if (status.running) return 'PREPARING';
  if (status.ready) return status.optional.available < status.optional.total ? 'OPTIONAL_INCOMPLETE' : 'READY';
  if (error && error !== 'cancelled' && kind !== 'optional') return 'FAILED';
  return status.required.available ? 'ESSENTIAL_INCOMPLETE' : 'NOT_PREPARED';
}

function communicate(worker, action) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    function finish() {
      clearTimeout(timer);
      channel.port1.close();
    }
    const timer = setTimeout(() => {
      finish();
      reject(new Error('worker-timeout'));
    }, action.startsWith('prepare') ? 180_000 : 8_000);
    channel.port1.onmessage = event => {
      finish();
      resolve(event.data);
    };
    try {
      worker.postMessage({ type: 'horizon:offline', action }, [channel.port2]);
    } catch (error) {
      finish();
      reject(error);
    }
  });
}

export function useOffline() {
  const [snapshot, setSnapshot] = useState(initial);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const browser = useRef(null);
  const alive = useRef(false);

  const accept = useCallback(({ status, error, failures, kind }) => {
    if (!alive.current) return;
    setSnapshot(previous => ({
      ...previous,
      ...status,
      state: offlineStatus(status, error, kind),
      error,
      failures: failures ?? previous.failures,
    }));
  }, []);

  const send = useCallback(async action => {
    const serviceWorker = browser.current;
    if (!serviceWorker) return;
    const controller = serviceWorker.controller;
    if (!controller) {
      if (alive.current) setSnapshot(previous => ({ ...previous, state: 'CHECKING' }));
      return;
    }
    if (action === 'check') {
      setSnapshot(previous => previous.running || previous.ready ? previous : { ...previous, state: 'CHECKING' });
    }
    if (action.startsWith('prepare')) {
      setSnapshot(previous => ({ ...previous, state: 'PREPARING', error: undefined, failures: [] }));
    }
    try {
      const result = await communicate(controller, action);
      if (controller === serviceWorker.controller) accept(result);
      return result;
    } catch {
      if (alive.current) setSnapshot(previous => ({ ...previous, state: 'FAILED', error: 'worker' }));
    }
  }, [accept]);

  const check = useCallback(() => send('check'), [send]);
  const prepare = useCallback(() => send('prepare'), [send]);
  const prepareOptional = useCallback(() => send('prepare-optional'), [send]);
  const cancel = useCallback(() => send('cancel'), [send]);

  useEffect(() => {
    alive.current = true;
    if (!production || !window.isSecureContext || !('serviceWorker' in navigator) || !('caches' in window)) {
      setSnapshot({ ...initial, state: 'UNSUPPORTED' });
      return () => { alive.current = false; };
    }
    const serviceWorker = navigator.serviceWorker;
    browser.current = serviceWorker;
    let live = true;
    let registered;
    let installing;
    const updateStatus = () => {
      if (live) setUpdateAvailable(Boolean(registered?.waiting));
    };
    const watchUpdate = () => {
      installing?.removeEventListener('statechange', updateStatus);
      installing = registered?.installing;
      installing?.addEventListener('statechange', updateStatus);
      updateStatus();
    };
    const onControllerChange = () => {
      updateStatus();
      check();
    };
    const onMessage = event => {
      if (event.source === serviceWorker.controller && event.data?.type === 'horizon:inventory') accept(event.data);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    serviceWorker.addEventListener('controllerchange', onControllerChange);
    serviceWorker.addEventListener('message', onMessage);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    if (serviceWorker.controller) check();
    workerRegistration(serviceWorker).then(registration => {
      if (!live) return;
      registered = registration;
      registered.addEventListener('updatefound', watchUpdate);
      watchUpdate();
      check();
    }).catch(() => {
      if (!live) return;
      if (serviceWorker.controller) check();
      else setSnapshot({ ...initial, state: 'FAILED', error: 'registration' });
    });
    return () => {
      live = false;
      alive.current = false;
      browser.current = null;
      registered?.removeEventListener('updatefound', watchUpdate);
      installing?.removeEventListener('statechange', updateStatus);
      serviceWorker.removeEventListener('controllerchange', onControllerChange);
      serviceWorker.removeEventListener('message', onMessage);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
    };
  }, [accept, check]);

  return {
    ...snapshot,
    progress: snapshot.running === 'optional' ? snapshot.optional : snapshot.required,
    state: updateAvailable && snapshot.ready && !snapshot.running ? 'UPDATE_REQUIRED' : snapshot.state,
    updateAvailable,
    prepare,
    prepareOptional,
    cancel,
    check,
  };
}
