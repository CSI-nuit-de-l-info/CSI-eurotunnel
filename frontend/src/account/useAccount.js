import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';
import { missionKey } from '../mission/missionState.js';
import { AccountError, accountClient } from './accountClient.js';
import {
  createAccountQueue, emptyProgress, lockedProgressKey, lockAccountProgress,
  ownerKey, ownerReleased, progressAfterSignIn, readLockedProgress,
} from './accountProgress.js';

const SAVE_DELAY = 800;
const passportKey = 'horizon2046-passport';

export function useAccount(progress, restore, client = accountClient) {
  const [account, setAccount] = useState({ status: 'checking', user: null, expired: false });
  const [sync, setSync] = useState('idle');
  const [attempt, setAttempt] = useState(0);
  const serialized = JSON.stringify(progress);
  const latest = useRef({ serialized, restore });
  latest.current = { serialized, restore };
  const session = useRef(account);
  const owner = useRef(readStorage(ownerKey, null));
  const verifyingRetainedOwner = useRef(Boolean(owner.current));
  const locked = useRef(null);
  const saved = useRef(null);
  const queue = useRef(null);
  if (!queue.current) queue.current = createAccountQueue();
  const authRevision = useRef(0);

  function updateAccount(next) {
    session.current = next;
    setAccount(next);
  }

  function applyProgress(next, persist = true) {
    latest.current = { ...latest.current, serialized: JSON.stringify(next) };
    latest.current.restore(next);
    if (!persist) return false;
    const passportSaved = saveStorage(passportKey, next.passport);
    const missionSaved = saveStorage(missionKey, next.mission);
    return passportSaved && missionSaved;
  }

  function lockedRecords() {
    return locked.current ?? readLockedProgress(readStorage(lockedProgressKey, null));
  }

  function storeLocked(records) {
    const ok = saveStorage(lockedProgressKey, records);
    locked.current = ok ? null : records;
    return ok;
  }

  function quarantine(snapshot = JSON.parse(latest.current.serialized)) {
    if (!owner.current) return;
    const currentOwner = owner.current;
    const kept = storeLocked(lockAccountProgress(lockedRecords(), currentOwner, snapshot));
    const ownsSharedSlot = readStorage(ownerKey, null) === currentOwner;
    const cleared = applyProgress(emptyProgress(), ownsSharedSlot);
    // Keep a conservative ownership marker if either write failed. The
    // retained snapshot in memory is still available to the verified owner.
    if (kept && cleared && readStorage(ownerKey, null) === currentOwner) saveStorage(ownerKey, null);
    owner.current = null;
    saved.current = null;
  }

  function adopt(data, next) {
    saved.current = JSON.stringify(data.progress);
    owner.current = data.user.username;
    const marked = saveStorage(ownerKey, owner.current);
    if (applyProgress(next) && marked) {
      storeLocked(lockedRecords().filter(item => item.owner !== owner.current));
    }
    updateAccount({ status: 'member', user: data.user, expired: false });
    setSync('saved');
  }

  function adoptSession(data) {
    const local = JSON.parse(latest.current.serialized);
    const previousOwner = owner.current;
    if (previousOwner && previousOwner !== data.user.username) quarantine();
    adopt(data, progressAfterSignIn({
      owner: previousOwner, username: data.user.username, local, server: data.progress, locked: lockedRecords(),
    }));
  }

  function expire() {
    queue.current.invalidate();
    quarantine();
    updateAccount({ status: 'guest', user: null, expired: true });
    setSync('idle');
  }

  function leave() {
    const previousOwner = owner.current;
    owner.current = null;
    saved.current = null;
    const ownsSharedSlot = readStorage(ownerKey, null) === previousOwner;
    if (applyProgress(emptyProgress(), ownsSharedSlot) && ownsSharedSlot) saveStorage(ownerKey, null);
    if (previousOwner) storeLocked(lockedRecords().filter(item => item.owner !== previousOwner));
    updateAccount({ status: 'guest', user: null, expired: false });
    setSync('idle');
  }

  useLayoutEffect(() => {
    // A saved username is a custody marker, not proof of a live session.
    // Hide retained progress before the browser paints the unverified UI.
    quarantine({ passport: readStorage(passportKey, {}), mission: readStorage(missionKey, null) });
  }, []);

  useEffect(() => {
    let live = true;
    const expected = authRevision.current;
    function current() { return live && expected === authRevision.current; }
    if (attempt) updateAccount({ status: 'checking', user: null, expired: false });
    client.me().then(data => {
      if (!current()) return;
      if (data.user) adoptSession(data);
      else if (owner.current) expire();
      else updateAccount({ status: 'guest', user: null, expired: verifyingRetainedOwner.current });
      verifyingRetainedOwner.current = false;
    }).catch(() => {
      if (!current()) return;
      quarantine();
      updateAccount({ status: 'unavailable', user: null, expired: false });
    });
    return () => { live = false; };
  }, [client, attempt]);

  useEffect(() => {
    function ownerChanged(event) {
      if (event.key !== ownerKey || !owner.current || readStorage(ownerKey, null) === owner.current) return;
      authRevision.current++;
      // A sign-out in another tab must not be re-retained from this tab's memory.
      if (ownerReleased({ owner: owner.current, storedOwner: readStorage(ownerKey, null), locked: readStorage(lockedProgressKey, null) })) {
        queue.current.invalidate();
        leave();
      } else expire();
    }
    window.addEventListener('storage', ownerChanged);
    return () => window.removeEventListener('storage', ownerChanged);
  }, []);

  async function verifyCurrentOwner(username, current) {
    const active = await client.me();
    if (!current()) return false;
    const storedOwner = readStorage(ownerKey, null);
    if (active.user?.username === username && (!storedOwner || storedOwner === username)) return true;
    expire();
    return false;
  }

  async function saveCurrent(current, alreadyVerified = false) {
    const username = owner.current;
    if (!username || session.current.status !== 'member') return;
    const body = latest.current.serialized;
    if (body === saved.current) return;
    try {
      // Browser tabs share one Django session. Check who currently owns it
      // before sending any locally retained progress to the account endpoint.
      if (!alreadyVerified && !await verifyCurrentOwner(username, current)) return;
      await client.save(JSON.parse(body));
      if (!current()) return;
      saved.current = body;
      setSync(latest.current.serialized === body ? 'saved' : 'pending');
    } catch (error) {
      if (!current()) return;
      if (error.code === 'forbidden') expire();
      else setSync('error');
    }
  }

  useEffect(() => {
    if (account.status !== 'member' || serialized === saved.current) return;
    setSync('pending');
    const timer = setTimeout(() => queue.current.save(saveCurrent), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [account.status, serialized, client]);

  function changeAccount(task) {
    authRevision.current++;
    return queue.current.change(task);
  }

  return {
    ...account,
    sync,
    guestJourney: !owner.current,
    canPersistProgress: () => readStorage(ownerKey, null) === owner.current,
    retried: attempt > 0,
    retry() {
      queue.current.invalidate();
      setAttempt(previous => previous + 1);
    },
    signUp({ username, password, displayName, keep }) {
      return changeAccount(async () => {
        const carry = keep && !owner.current;
        const local = JSON.parse(latest.current.serialized);
        const data = await client.signup({ username, password, displayName, progress: carry ? local : undefined });
        if (owner.current && owner.current !== data.user.username) quarantine();
        adopt(data, carry ? local : emptyProgress());
      });
    },
    signIn({ username, password }) {
      return changeAccount(async () => adoptSession(await client.login({ username, password })));
    },
    signOut() {
      const username = owner.current;
      return changeAccount(async () => {
        const current = () => owner.current === username;
        if (!username || !await verifyCurrentOwner(username, current)) throw new AccountError('forbidden');
        await saveCurrent(current, true);
        if (!current()) throw new AccountError('forbidden');
        await client.logout();
        leave();
      });
    },
    remove(password) {
      const username = owner.current;
      return changeAccount(async () => {
        if (!username || !await verifyCurrentOwner(username, () => owner.current === username)) throw new AccountError('forbidden');
        await client.remove(password);
        leave();
      });
    },
  };
}
