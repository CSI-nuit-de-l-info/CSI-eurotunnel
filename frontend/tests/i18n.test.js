import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isCatalogue, isResolution, isStage } from '../src/data/contracts.js';
import { createOfflineDemo } from '../src/data/offlineDemo.js';
import { localizeDecision, localizeExhibit, localizeResolution, localizeStage } from '../src/i18n/science.js';
import { localizeEvidence } from '../src/i18n/mission.js';
import { decisionRecord } from '../src/investigation/atlasDecisions.js';
import { sampleObservation, surfEvidence } from '../src/mission/evidence.js';
import { localizeRoom, museumRooms, roomKeywords } from '../src/museumRooms.js';

const snapshot = name => JSON.parse(readFileSync(new URL(`../../backend/museum_api/${name}.json`, import.meta.url), 'utf8'));
const exhibits = snapshot('exhibits');
const mission = snapshot('mission');

test('all canonical exhibit fields have English presentation without changing museum identity', () => {
  assert.equal(exhibits.length, 14);
  const translated = exhibits.map(exhibit => localizeExhibit(exhibit, 'en'));
  assert.ok(isCatalogue(translated));
  for (const [index, exhibit] of exhibits.entries()) {
    const display = translated[index];
    assert.equal(localizeExhibit(exhibit, 'fr'), exhibit);
    for (const key of ['id', 'year', 'kind', 'tone']) assert.equal(display[key], exhibit[key]);
    for (const key of ['title', 'topic', 'summary', 'body', 'impact']) {
      if (Object.hasOwn(exhibit, key)) assert.equal(typeof display[key], 'string', `${exhibit.id}.${key}`);
    }
    assert.notEqual(display.title, exhibit.title, `${exhibit.id}.title`);
    if (exhibit.link) {
      assert.notEqual(display.link[0], exhibit.link[0]);
      assert.equal(display.link[1], exhibit.link[1]);
    }
    assert.equal(display.sources?.length, exhibit.sources?.length);
    for (const [sourceIndex, [name, url]] of (exhibit.sources ?? []).entries()) {
      assert.notEqual(display.sources[sourceIndex][0], name);
      assert.equal(display.sources[sourceIndex][1], url);
    }
  }
});

test('every investigation stage, evidence item and resolution has an English presentation', () => {
  const demo = createOfflineDemo({ exhibits, mission });
  const queue = [demo.investigation()];
  const seen = new Set();
  while (queue.length) {
    const stage = queue.shift();
    if (seen.has(stage.id)) continue;
    seen.add(stage.id);
    const display = localizeStage(stage, 'en');
    assert.ok(isStage(display));
    assert.equal(localizeStage(stage, 'fr'), stage);
    assert.equal(display.id, stage.id);
    assert.notEqual(display.title, stage.title);
    assert.notEqual(display.prompt, stage.prompt);
    for (const [index, item] of stage.evidence.entries()) {
      assert.equal(display.evidence[index].id, item.id);
      for (const key of ['time', 'title', 'detail']) assert.notEqual(display.evidence[index][key], item[key]);
    }
    for (const [index, choice] of stage.choices.entries()) {
      assert.equal(display.choices[index].id, choice.id);
      assert.notEqual(display.choices[index].label, choice.label);
      assert.notEqual(display.choices[index].preview, choice.preview);
      const result = demo.resolve({ stage: stage.id, choice: choice.id });
      const translated = localizeResolution(result, stage.id, choice.id, 'en');
      assert.ok(isResolution(translated));
      assert.equal(localizeResolution(result, stage.id, choice.id, 'fr'), result);
      assert.notEqual(translated.feedback, result.feedback);
      assert.equal(translated.next?.id, result.next?.id);
      if (result.outcome) assert.notEqual(translated.outcome, result.outcome);
      else queue.push(result.next);
      const record = decisionRecord(stage, choice, result, null, []);
      const localRecord = localizeDecision(record, 'en');
      assert.equal(localRecord.choiceId, record.choiceId);
      assert.equal(localRecord.stageId, record.stageId);
      assert.notEqual(localRecord.consequence, record.consequence);
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(mission)));
});

test('room translation preserves routing and group membership and supplies English search keywords', () => {
  for (const room of museumRooms) {
    const display = localizeRoom(room, 'en');
    assert.equal(localizeRoom(room, 'fr'), room);
    assert.equal(display.id, room.id);
    assert.equal(display.exhibits, room.exhibits);
    for (const key of ['title', 'theme', 'intro', 'question']) assert.notEqual(display[key], room[key]);
  }
  assert.match(roomKeywords('webb', 'en'), /Space and exploration/);
});

test('evidence localization leaves visitor-entered information unchanged', () => {
  const observation = surfEvidence({
    date: '2046-12-03', spot: 'Plage internationale', observation: 'Film', notes: 'Lecture trop ancienne',
  }, 'visitor-sample');
  const display = localizeEvidence(observation, 'en');
  assert.equal(display.id, observation.id);
  assert.equal(display.timestamp, observation.timestamp);
  assert.equal(display.location, observation.location);
  assert.equal(display.description, observation.description);
  assert.notEqual(display.limitations, observation.limitations);
  assert.notEqual(localizeEvidence(sampleObservation, 'en').description, sampleObservation.description);
});

test('predefined surf categories are translated while visitor notes stay as entered', () => {
  const observation = surfEvidence({
    date: '2046-12-03', spot: 'Plage internationale', observation: 'Film en surface', notes: 'Lecture trop ancienne',
  }, 'visitor-category');
  const display = localizeEvidence(observation, 'en');
  assert.equal(display.description, 'Surface film · Lecture trop ancienne');
  assert.equal(localizeEvidence(observation, 'fr').description, observation.description);
  assert.equal(observation.description, 'Film en surface · Lecture trop ancienne');
});
