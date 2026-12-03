import { restorePassport } from '../passport/summary.js';
import { initialMission, missionProgress, restoreMission } from '../mission/missionState.js';

// Remembers which account the progress cached in this browser belongs to, so
// a shared device (a museum kiosk, a jury laptop) never shows a previous
// visitor's journey once their session has ended.
export const ownerKey = 'horizon2046-account';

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
export function progressAfterSignIn({ owner, username, local, server }) {
  if (owner === username) return mergeProgress(local, server);
  if (owner) return normalizeProgress(server);
  return mergeProgress(server, local);
}
