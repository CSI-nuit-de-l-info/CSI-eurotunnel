import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { caseStageView, decisionRecord } from '../src/investigation/atlasDecisions.js';
import { evaluateEvidence } from '../src/investigation/evaluateEvidence.js';
import { contexts } from './atlasFixtures.mjs';
import { createOfflineDemo } from '../src/data/offlineDemo.js';

const backend = new URL('../../backend/', import.meta.url);
const content = name => JSON.parse(readFileSync(new URL('museum_api/' + name + '.json', backend), 'utf8'));
const mission = content('mission');
const demo = createOfflineDemo({ exhibits: content('exhibits'), mission });
const cases = Object.entries(mission).flatMap(([stage, item]) => item.choices.map(({ id }) => ({ stage, choice: id })));
const python = process.argv[2] ? resolve(process.argv[2]) : 'python';
const program = `
import json
import os
import sys

import django
from django.test import Client

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'museum_api.settings')
django.setup()
client = Client(HTTP_HOST='localhost')

def body(response):
    assert response.status_code == 200, response.content
    return response.json()

cases = json.load(sys.stdin)
data = {
    'exhibits': body(client.get('/api/exhibits/')),
    'start': body(client.get('/api/investigation/')),
    'decisions': [
        body(client.post('/api/investigation/resolve/', case, content_type='application/json'))
        for case in cases
    ],
}
print(json.dumps(data))
`;
const run = spawnSync(python, ['-B', '-c', program], {
  cwd: fileURLToPath(backend),
  input: JSON.stringify(cases),
  encoding: 'utf8',
});
if (run.error) throw run.error;
assert.equal(run.status, 0, run.stderr);
const online = JSON.parse(run.stdout);
assert.deepEqual(online, {
  exhibits: demo.catalogue(), start: demo.investigation(), decisions: cases.map(item => demo.resolve(item)),
});
console.log('Online/offline parity: catalogue, first stage, and ' + cases.length + ' decisions match.');

const onlineDecisions = new Map(cases.map((item, index) => [item.stage + ':' + item.choice, online.decisions[index]]));
function play(context, opening, resolveChoice) {
  return opening.choices.flatMap(firstChoice => {
    const resolve = (stage, id, history) => {
      const choice = caseStageView(stage, context, history).choices.find(choice => choice.id === id);
      const result = resolveChoice({ stage: stage.id, choice: id });
      return { result, record: decisionRecord(stage, choice, result, context, history) };
    };
    const first = resolve(opening, firstChoice.id, []);
    return first.result.next.choices.map(choice => [first.record, resolve(first.result.next, choice.id, [first.record]).record]);
  });
}
for (const input of Object.values(contexts)) {
  const context = evaluateEvidence(input);
  assert.deepEqual(play(context, online.start, item => onlineDecisions.get(item.stage + ':' + item.choice)),
    play(context, demo.investigation(), item => demo.resolve(item)));
}
console.log('Dynamic parity: ' + Object.keys(contexts).length + ' evidence contexts, 4 complete paths each, including journal records.');
