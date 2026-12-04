import { restorePassport } from '../passport/summary.js';
import { initialMission, missionProgress, restoreMission } from '../mission/missionState.js';

// Remembers which account the progress cached in this browser belongs to, so
// a shared device (a museum kiosk, a jury laptop) never shows a previous
// visitor's journey once their session has ended.
export const ownerKey = 'horizon2046-account';
export const lockedProgressKey = 'horizon2046-account-locked-v1';

export function emptyProgress() {
  return { passport: restorePassport({}), mission: initialMission() };
}

export function normalizeProgress(value) {
  return { passport: restorePassport(value?.passport ?? {}), mission: restoreMission(value?.mission ?? null) };
}

function missionSteps(mission) {
  return missionProgress(mission).completed.length;
}

export function hasProgress(value) {
  const { passport, mission } = normalizeProgress(value);
  return passport.visited.length > 0 || passport.investigation || Boolean(passport.standalone)
    || Boolean(mission.namibDecision);
}

// Combines two saved journeys without losing discoveries. `primary` wins for
// anything that cannot be merged (the guided mission, the last investigation)
// unless the other journey is further along in the mission.
export function mergeProgress(primary, secondary) {
  const first = normalizeProgress(primary);
  const second = normalizeProgress(secondary);
  if (!hasProgress(first)) return second;
  if (!hasProgress(second)) return first;
  return {
    passport: {
      visited: [...new Set([...first.passport.visited, ...second.passport.visited])],
      investigation: first.passport.investigation || second.passport.investigation,
      standalone: first.passport.standalone ?? second.passport.standalone,
    },
    mission: missionSteps(second.mission) > missionSteps(first.mission) ? second.mission : first.mission,
  };
}

// Chooses what to show after the server reports who is signed in.
export function readLockedProgress(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(entry => typeof entry?.owner === 'string' && entry.owner.length > 0)
    .map(({ owner, progress }) => ({ owner, progress: normalizeProgress(progress) }));
}

export function lockAccountProgress(value, owner, progress) {
  const records = readLockedProgress(value);
  if (!owner) return records;
  const retained = records.find(item => item.owner === owner)?.progress;
  return [...records.filter(item => item.owner !== owner), { owner, progress: mergeProgress(progress, retained) }];
}

// Another tab cleared the shared owner marker. An expiry always stores the
// owner's locked snapshot before clearing the marker; an explicit sign-out or
// deletion removes it. Only the latter must drop this tab's copy for good.
export function ownerReleased({ owner, storedOwner, locked }) {
  return Boolean(owner) && storedOwner === null
    && !readLockedProgress(locked).some(item => item.owner === owner);
}

export function progressAfterSignIn({ owner, username, local, server, locked }) {
  const retained = readLockedProgress(locked).find(item => item.owner === username)?.progress;
  if (owner === username) return mergeProgress(local, mergeProgress(retained, server));
  const recovered = retained ? mergeProgress(retained, server) : normalizeProgress(server);
  return owner ? recovered : mergeProgress(recovered, local);
}

export function createAccountQueue() {
  let pending = Promise.resolve();
  let generation = 0;
  let changingAccount = false;
  return {
    invalidate() { generation++; },
    save(task) {
      if (changingAccount) return pending;
      const expected = generation;
      const current = () => generation === expected && !changingAccount;
      const result = pending.then(() => current() && task(current));
      pending = result.catch(() => {});
      return result;
    },
    change(task) {
      if (changingAccount) return Promise.reject(new Error('Account change already in progress'));
      changingAccount = true;
      generation++;
      const result = pending.then(task).finally(() => { changingAccount = false; });
      pending = result.catch(() => {});
      return result;
    },
  };
}
