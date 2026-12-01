import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decisionRecord } from '../src/investigation/atlasDecisions.js';
import { evaluateEvidence } from '../src/investigation/evaluateEvidence.js';
import { deviceEvidence } from '../src/device/deviceEvidence.js';
import { initialDevice } from '../src/device/deviceSimulation.js';
import { createOfflineDemo } from '../src/data/offlineDemo.js';
import { isEvidence, sampleObservation, sameEvidence, surfEvidence } from '../src/mission/evidence.js';
import { canVisit, initialMission, missionProgress, missionReducer, restoreMission } from '../src/mission/missionState.js';

const raw = JSON.parse(readFileSync(new URL('../../backend/museum_api/mission.json', import.meta.url), 'utf8'));
const demo = createOfflineDemo({ mission: raw, exhibits: [] });
const personal = surfEvidence({ date: '2026-11-08', spot: 'Biarritz', observation: 'Eau trouble', notes: 'Après la pluie' }, 'visitor-1');
const start = () => missionReducer(initialMission(), { type: 'decide', choice: 'wait' });
const withEvidence = () => missionReducer(start(), { type: 'observe', evidence: sampleObservation });

const recordDevice = state => missionReducer(state, {
  type: 'record-device', evidence: deviceEvidence(initialDevice()),
  config: { mode: 'performance', reportEvery: 2, weather: 'calm', connected: true },
});
const readyForAtlas = () => recordDevice(withEvidence());

function checkpoint(stage, choiceId, history = []) {
  const result = demo.resolve({ stage: stage.id, choice: choiceId });
  const item = decisionRecord(stage, stage.choices.find(choice => choice.id === choiceId), result,
    evaluateEvidence(readyForAtlas()), history);
  return { stage, result, source: 'offline', history: [...history, item] };
}

test('validates evidence with provenance, type, timestamp and limitations', () => {
  assert.ok(isEvidence(sampleObservation));
  assert.ok(isEvidence(personal));
  assert.equal(personal.status, 'visitor-provided');
  assert.match(personal.limitations, /ne permet pas/);
  for (const value of [null, { ...personal, timestamp: '2026-02-30' }, { ...personal, status: 'real' }, { ...personal, limitations: '' }]) {
    assert.equal(isEvidence(value), false);
  }
  assert.ok(isEvidence({ ...sampleObservation, id: 'future', type: 'measurement', status: 'simulated' }));
  assert.equal(sameEvidence(personal, { ...personal, id: 'another-local-id' }), true);
});

test('requires recorded actions before advancing and supports revisits', () => {
  const first = initialMission();
  assert.equal(canVisit(first, 'surf'), false);
  assert.equal(canVisit(first, 'enquete'), false);
  assert.equal(missionReducer(first, { type: 'observe', evidence: personal }), first);
  assert.equal(missionReducer(first, { type: 'visit', stage: 'enquete' }), first);
  assert.equal(missionReducer(first, { type: 'decide', choice: 'constructor' }), first);
  assert.equal(canVisit(start(), 'surf'), true);
  assert.equal(canVisit(withEvidence(), 'oceanguard'), true);
  assert.equal(canVisit(withEvidence(), 'enquete'), false);
  assert.equal(canVisit(readyForAtlas(), 'enquete'), true);
  const revisited = missionReducer(withEvidence(), { type: 'visit', stage: 'namib' });
  assert.equal(revisited.stage, 'namib');
  assert.deepEqual(missionProgress(revisited).completed, ['namib', 'surf']);
});

test('derives one completion per actual activity and records decisions from the case', () => {
  const first = checkpoint(demo.investigation(), 'observation');
  const last = checkpoint(first.result.next, 'contexte', first.history);
  const partial = missionReducer(readyForAtlas(), { type: 'save-case', checkpoint: first });
  assert.deepEqual(missionProgress(partial).completed, ['namib', 'surf', 'oceanguard']);
  const completed = missionReducer(partial, { type: 'save-case', checkpoint: last });
  assert.deepEqual(missionProgress(completed).completed, ['namib', 'surf', 'oceanguard', 'enquete']);
  assert.equal(missionProgress(completed).decisions.length, 3);
  assert.deepEqual(missionProgress(missionReducer(completed, { type: 'save-case', checkpoint: last })), missionProgress(completed));
  assert.equal(missionReducer(completed, { type: 'observe', evidence: sampleObservation }), completed);
  assert.equal(missionReducer(completed, { type: 'decide', choice: 'wait' }), completed);
  assert.equal(missionReducer(completed, { type: 'decide', choice: 'assume' }).checkpoint, null);
  assert.equal(missionReducer(completed, { type: 'observe', evidence: personal }).checkpoint, null);
});

test('hydrates a versioned checkpoint and safely handles malformed and old records', () => {
  const partial = checkpoint(demo.investigation(), 'confirmation');
  const visited = missionReducer(readyForAtlas(), { type: 'visit', stage: 'enquete' });
  const saved = missionReducer(visited, { type: 'save-case', checkpoint: partial });
  assert.deepEqual(restoreMission(JSON.parse(JSON.stringify(saved))), saved);
  assert.deepEqual(restoreMission(null), initialMission());
  assert.deepEqual(restoreMission({ ...saved, version: 0 }), initialMission());
  assert.deepEqual(restoreMission({ ...saved, namibDecision: '__proto__' }), initialMission());
  assert.equal(restoreMission({ ...saved, observation: { id: 'invalid' } }).stage, 'namib');
  assert.equal(restoreMission({ ...saved, checkpoint: { ...partial, history: [] } }).checkpoint, null);
  assert.deepEqual(missionReducer(saved, { type: 'reset' }), initialMission());
});

test('migrates Phase 2 decisions and observations and explains reopening a published case', () => {
  const old = { version: 1, stage: 'enquete', namibDecision: 'wait', observation: personal,
    checkpoint: checkpoint(demo.investigation(), 'observation') };
  const migrated = restoreMission(old);
  assert.equal(migrated.version, 3);
  assert.equal(migrated.stage, 'oceanguard');
  assert.equal(migrated.namibDecision, old.namibDecision);
  assert.deepEqual(migrated.observation, personal);
  assert.equal(migrated.checkpoint, null);
  assert.equal(migrated.migrationNotice, true);
  assert.equal(restoreMission({ ...old, checkpoint: null }).migrationNotice, false);
  assert.equal(missionReducer(migrated, { type: 'dismiss-migration' }).migrationNotice, false);
  assert.deepEqual(missionProgress(migrated).completed, ['namib', 'surf']);
  assert.equal(recordDevice(migrated).device.config.reportEvery, 2);
  const completeDevice = recordDevice(migrated);
  assert.equal(recordDevice(completeDevice), completeDevice);
});

test('retains Phase 3 device evidence but invalidates old journals and mismatched evidence checkpoints', () => {
  const saved = readyForAtlas();
  const first = checkpoint(demo.investigation(), 'observation');
  const old = restoreMission({ ...saved, version: 2, stage: 'enquete', checkpoint: first });
  assert.deepEqual(old.device, saved.device);
  assert.equal(old.stage, 'oceanguard');
  assert.equal(old.checkpoint, null);
  assert.equal(old.migrationNotice, true);

  const changed = missionReducer(saved, { type: 'observe', evidence: personal });
  assert.equal(missionReducer(changed, { type: 'save-case', checkpoint: first }), changed);
  assert.equal(restoreMission({ ...changed, checkpoint: first }).checkpoint, null);

  const mutable = deviceEvidence(initialDevice());
  const committed = missionReducer(withEvidence(), {
    type: 'record-device', evidence: mutable, config: { mode: 'performance', reportEvery: 2, weather: 'calm', connected: true },
  });
  mutable.lastValue = 99;
  assert.equal(committed.device.evidence.lastValue, 4);
});
