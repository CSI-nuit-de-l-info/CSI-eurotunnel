import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { difficulties, firstInversion, orderedPairs, restoreGame, roundCount, roundIds, startGame, updateGame } from '../src/eurotunnel/game/gameState.js';

const exhibits = JSON.parse(readFileSync(new URL('../../backend/museum_api/exhibits.json', import.meta.url), 'utf8'));
const byId = new Map(exhibits.map(item => [item.id, item]));

test('three deterministic difficulties draw unique source-backed cards and make every exhibit eligible', () => {
  for (const [difficulty, size] of Object.entries(difficulties)) {
    const eligible = new Set();
    for (let seed = 0; seed < 20; seed++) {
      for (let round = 0; round < roundCount; round++) {
        const cards = roundIds(exhibits, difficulty, seed, round);
        assert.deepEqual(roundIds(exhibits, difficulty, seed, round), cards);
        assert.equal(cards.length, size);
        assert.equal(new Set(cards).size, size);
        assert.notEqual(firstInversion(cards, exhibits), -1);
        for (const id of cards) { assert.ok(byId.has(id)); eligible.add(id); }
      }
    }
    assert.equal(eligible.size, exhibits.length);
  }
});

test('Archivist finale includes a same-year comparison', () => {
  for (let seed = 0; seed < 20; seed++) {
    const cards = roundIds(exhibits, 'archivist', seed, 2);
    assert.ok(new Set(cards.map(id => byId.get(id).year)).size < cards.length);
  }
});

test('canonical chronology accepts either ordering of equal-year archive entries', () => {
  assert.equal(firstInversion(['kigali', 'alphago', 'webb', 'dart'], exhibits), -1);
  assert.equal(firstInversion(['alphago', 'kigali', 'dart', 'webb'], exhibits), -1);
  assert.equal(firstInversion(['dart', 'webb', 'alphago', 'kigali'], exhibits), 1);
});

test('incorrect checks preserve ordering, hints identify a pair and moves preserve ID membership', () => {
  const state = startGame(exhibits, 'explorer', 613);
  assert.strictEqual(updateGame(state, { type: 'check' }, exhibits), state);
  assert.strictEqual(updateGame(state, { type: 'move', id: state.order[0], delta: -1 }, exhibits), state);
  const hint = updateGame(state, { type: 'hint' }, exhibits);
  const wrongIndex = firstInversion(state.order, exhibits);
  assert.deepEqual(hint.hintPair, state.order.slice(wrongIndex, wrongIndex + 2));
  assert.equal(hint.hints, 1);
  const moved = updateGame(hint, { type: 'move', id: state.order[0], delta: 1 }, exhibits);
  assert.deepEqual(moved.order.slice(0, 2), [state.order[1], state.order[0]]);
  assert.equal(moved.hintPair, null);
  assert.equal(moved.hints, 1);
  assert.deepEqual(restoreGame(moved, exhibits), moved);
});

test('wrong version, invalid rounds, fabricated solved states and unknown IDs do not resume', () => {
  const state = startGame(exhibits, 'archivist', 342);
  assert.equal(restoreGame({ ...state, version: 2 }, exhibits), null);
  assert.equal(restoreGame({ ...state, round: roundCount }, exhibits), null);
  assert.equal(restoreGame({ ...state, order: ['x', ...state.order.slice(1)] }, exhibits), null);
  assert.equal(restoreGame({ ...state, status: 'solved' }, exhibits), null);
  assert.equal(restoreGame({ ...state, status: 'complete' }, exhibits), null);
});

test('full three-round completion and restart remain independent of presentation locale', () => {
  let state = startGame(exhibits, 'discovery', 2146);
  const translated = exhibits.map(item => ({ ...item, title: 'EN ' + item.title }));
  for (let round = 0; round < roundCount; round++) {
    assert.equal(state.round, round);
    assert.deepEqual(restoreGame(state, translated), state);
    state = { ...state, order: [...state.order].sort((a, b) => byId.get(a).year - byId.get(b).year) };
    state = updateGame(state, { type: 'check' }, translated);
    assert.equal(state.status, 'solved');
    state = updateGame(state, { type: 'next' }, translated);
  }
  assert.equal(state.status, 'complete');
  assert.deepEqual(restoreGame(state, exhibits), state);
  const replay = updateGame(state, { type: 'start', difficulty: 'archivist', seed: 2890 }, exhibits);
  assert.equal(replay.status, 'playing');
  assert.equal(replay.round, 0);
  assert.equal(replay.order.length, 5);
});

test('structural hint counts neighbouring links in order without revealing years and treats ties as ordered', () => {
  assert.equal(orderedPairs(['kigali', 'alphago', 'webb', 'dart'], exhibits), 3);
  assert.equal(orderedPairs(['dart', 'webb', 'alphago', 'kigali'], exhibits), 2);
  assert.equal(orderedPairs(['rivage', 'froid', 'refuges'], exhibits), 0);
});

test('Archivist rounds always mix at least two topics', () => {
  for (let seed = 0; seed < 30; seed++) {
    for (let round = 0; round < roundCount; round++) {
      const cards = roundIds(exhibits, 'archivist', seed, round);
      assert.ok(new Set(cards.map(id => byId.get(id).topic)).size >= 2);
    }
  }
});
