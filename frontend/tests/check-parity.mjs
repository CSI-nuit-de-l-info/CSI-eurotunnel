import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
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
assert.deepEqual(JSON.parse(run.stdout), {
  exhibits: demo.catalogue(), start: demo.investigation(), decisions: cases.map(item => demo.resolve(item)),
});
console.log('Online/offline parity: catalogue, first stage, and ' + cases.length + ' decisions match.');
