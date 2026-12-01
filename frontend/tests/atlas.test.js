import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createOfflineDemo } from '../src/data/offlineDemo.js';
import { deviceReducer, initialDevice } from '../src/device/deviceSimulation.js';
import { caseStageView, decisionRecord, isRelevantLab, laboratory, publicationPlan } from '../src/investigation/atlasDecisions.js';
import { evaluateEvidence } from '../src/investigation/evaluateEvidence.js';
import { isDeviceEvidence } from '../src/mission/evidence.js';
import { contexts, inputs } from './atlasFixtures.mjs';

const mission = JSON.parse(readFileSync(new URL('../../backend/museum_api/mission.json', import.meta.url), 'utf8'));
const demo = createOfflineDemo({ mission, exhibits: [] });

function run(input, firstId = 'observation', secondId = 'contexte') {
  const context = evaluateEvidence(input);
  const history = [];
  let stage = demo.investigation();
  for (const id of [firstId, secondId]) {
    const choice = caseStageView(stage, context, history).choices.find(item => item.id === id);
    const result = demo.resolve({ stage: stage.id, choice: id });
    history.push(decisionRecord(stage, choice, result, context, history));
    stage = result.next;
  }
  return history;
}

test('evaluates weather, timing, location, provenance and freshness separately from radio connectivity', () => {
  for (const label of ['elevated', 'low', 'preEvent', 'stale', 'missing']) {
    assert.equal(evaluateEvidence(contexts[label]).classification, label);
  }
  const gap = evaluateEvidence(contexts.recentAndGap);
  assert.equal(gap.classification, 'elevated');
  assert.equal(gap.gap, true);
  assert.ok(isDeviceEvidence(contexts.recentAndGap.device.evidence));
  assert.equal(evaluateEvidence(contexts.unrelated).related, false);
  const wrongTime = { ...contexts.elevated, observation: { ...contexts.elevated.observation, timestamp: '2046-12-02T08:12:00Z' } };
  assert.equal(evaluateEvidence(wrongTime).related, false);
  assert.equal(evaluateEvidence(contexts.elevated).related, true);
  assert.equal(isDeviceEvidence({ ...contexts.elevated.device.evidence, receivedAt: '2046-12-03T08:11:00Z' }), false);
});

test('same action leads to different complete outcomes, reasoning, and laboratory availability', () => {
  const high = run(contexts.elevated);
  const low = run(contexts.low);
  const old = run(contexts.preEvent);
  assert.equal(high[1].ending, 'Prélèvement ciblé documenté');
  assert.equal(low[1].ending, 'Surveillance documentée');
  assert.equal(old[1].ending, 'Vérification en attente');
  assert.ok(high[1].evidence.some(record => record.id === 'atlas-lab-jetty'));
  assert.ok(!old[1].evidence.some(record => record.id === 'atlas-lab-jetty'));
  assert.ok(!high[0].evidence.some(record => record.id === 'atlas-lab-jetty'));
  assert.notEqual(high[0].wording, old[0].wording);
  assert.match(run(contexts.unrelated)[0].wording, /séparée/);
  assert.match(run(contexts.unrelated)[0].reasoning, /hypothèse faite au Namib/);
  assert.match(run(contexts.recentAndGap)[0].wording, /coupure/);
});

test('journal preserves chronological evidence, wording, consequence, reasoning and alternative', () => {
  const history = run(contexts.elevated, 'confirmation', 'historique');
  assert.deepEqual(history.map(record => record.sequence), [1, 2]);
  assert.ok(history.every(item => item.wording && item.consequence && item.reasoning && item.alternative));
  assert.ok(history.every(item => item.evidence.every(record => record.limitations)));
  assert.equal(laboratory(evaluateEvidence(contexts.elevated), history), null);
  const choice = demo.investigation().choices[0];
  const state = deviceReducer(deviceReducer(initialDevice(), { type: 'weather', value: 'storm' }), { type: 'interval', value: 10 });
  assert.match(publicationPlan('signalement', choice, evaluateEvidence(inputs(state)), []).alternative, /Raccourcir/);
});

test('checks fictional laboratory findings for location, scope and timing', () => {
  const context = evaluateEvidence(contexts.elevated);
  const finding = laboratory(context, [{ choiceId: 'observation' }]);
  assert.ok(isRelevantLab(finding, context));
  for (const item of [{ ...finding, location: 'Port voisin' }, { ...finding, timestamp: context.eventAt },
    { ...finding, scope: 'unrelated' }, null]) assert.equal(isRelevantLab(item, context), false);
});
