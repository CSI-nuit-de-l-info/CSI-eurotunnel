import { deviceEvidence } from '../src/device/deviceEvidence.js';
import { deviceReducer, initialDevice } from '../src/device/deviceSimulation.js';
import { sampleObservation, surfEvidence } from '../src/mission/evidence.js';

const set = (state, type, value) => deviceReducer(state, { type, value });
const advance = (state, minutes) => Array.from({ length: minutes }, () => ({ type: 'tick' })).reduce(deviceReducer, state);
export function inputs(state, observation = sampleObservation, namibDecision = 'wait') {
  const { mode, reportEvery, weather, connected } = state;
  return { observation, namibDecision, device: { evidence: deviceEvidence(state), config: { mode, reportEvery, weather, connected } } };
}

const calm = initialDevice();
const storm = set(calm, 'weather', 'storm');
const high = advance(storm, 2);
const unrelated = surfEvidence({ spot: 'Biarritz', date: '2026-12-01', observation: 'Déchets' }, 'visitor');
const missing = inputs(high);
missing.device.evidence = { ...missing.device.evidence, location: 'Autre littoral' };
export const contexts = {
  elevated: inputs(high), low: inputs(calm), preEvent: inputs(storm),
  stale: inputs(advance(set(calm, 'connection', false), 10)),
  recentAndGap: inputs(set(high, 'connection', false)),
  unrelated: inputs(high, unrelated, 'assume'),
  missing,
};
