import { useEffect, useRef, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';
import { accountClient } from './accountClient.js';
import { emptyProgress, ownerKey, progressAfterSignIn } from './accountProgress.js';

const SAVE_DELAY = 800;

// status: checking → guest | member | unavailable (no API: static/offline demo)
// sync:   idle | pending | saved | error
export function useAccount(progress, restore, client = accountClient) {
  const [account, setAccount] = useState({ status: 'checking', user: null, expired: false });
  const [sync, setSync] = useState('idle');
  const [attempt, setAttempt] = useState(0);
  const serialized = JSON.stringify(progress);
  const latest = useRef({ serialized, restore });
  latest.current = { serialized, restore };
  const saved = useRef(null);

  function adopt(data, next) {
    saved.current = JSON.stringify(data.progress);
    saveStorage(ownerKey, data.user.username);
    latest.current.restore(next);
    setAccount({ status: 'member', user: data.user, expired: false });
    setSync('saved');
  }

  function leave(expired = false) {
    saveStorage(ownerKey, null);
    saved.current = null;
    if (!expired) latest.current.restore(emptyProgress());
    setAccount({ status: 'guest', user: null, expired });
    setSync('idle');
  }

  useEffect(() => {
    let live = true;
    if (attempt) setAccount(previous => ({ ...previous, status: 'checking' }));
    client.me().then(data => {
      if (!live) return;
      const owner = readStorage(ownerKey, null);
      if (!data.user) {
        if (owner) leave();
        else setAccount({ status: 'guest', user: null, expired: false });
        return;
      }
      const local = JSON.parse(latest.current.serialized);
      adopt(data, progressAfterSignIn({ owner, username: data.user.username, local, server: data.progress }));
    }).catch(() => {
      if (live) setAccount({ status: 'unavailable', user: null, expired: false });
    });
    return () => { live = false; };
  }, [client, attempt]);

  // Saves run strictly one after another and always send the newest state.
  // Parallel requests could otherwise finish out of order on the server and
  // overwrite a recent journey with an older one.
  const chain = useRef(Promise.resolve());
  const member = useRef(false);
  member.current = account.status === 'member';
  function queueSave() {
    chain.current = chain.current.then(async () => {
      const body = latest.current.serialized;
      if (!member.current || body === saved.current) return;
      try {
        await client.save(JSON.parse(body));
        saved.current = body;
        setSync(latest.current.serialized === body ? 'saved' : 'pending');
      } catch (error) {
        if (error.code === 'forbidden') leave(true);
        else setSync('error');
      }
    });
    return chain.current;
  }

  useEffect(() => {
    if (account.status !== 'member' || serialized === saved.current) return;
    setSync('pending');
    const timer = setTimeout(queueSave, SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [account.status, serialized, client]);

  async function flush() {
    if (account.status === 'member') await queueSave();
  }

  return {
    ...account,
    sync,
    guestJourney: !readStorage(ownerKey, null),
    retried: attempt > 0,
    retry: () => setAttempt(previous => previous + 1),
    async signUp({ username, password, displayName, keep }) {
      // Only an anonymous journey may be carried into a new account.
      const carry = keep && !readStorage(ownerKey, null);
      const local = JSON.parse(latest.current.serialized);
      const data = await client.signup({ username, password, displayName, progress: carry ? local : undefined });
      adopt(data, carry ? local : emptyProgress());
    },
    async signIn({ username, password }) {
      const data = await client.login({ username, password });
      const local = JSON.parse(latest.current.serialized);
      const owner = readStorage(ownerKey, null);
      adopt(data, progressAfterSignIn({ owner, username: data.user.username, local, server: data.progress }));
    },
    async signOut() {
      await flush();
      await client.logout();
      leave();
    },
    async remove(password) {
      await client.remove(password);
      leave();
    },
  };
}
