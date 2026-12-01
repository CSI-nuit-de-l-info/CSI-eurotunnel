import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacent, readRoute, routeHref } from '../src/museum/navigation.js';
import { museumRooms } from '../src/museumRooms.js';

const roundTrip = route => {
  const url = new URL(routeHref(route), 'http://localhost');
  return readRoute(url.search, url.hash);
};

test('direct URLs encode route context and the selected milestone for return links', () => {
  for (const route of [
    { page: 'map', id: 'oceans' },
    { page: 'room', id: 'exploration' },
    { page: 'exhibit', id: 'webb', back: { page: 'room', id: 'exploration' }, annotation: 'stars' },
    { page: 'exhibit', id: 'rivage', back: { page: 'timeline', id: 'webb' } },
    { page: 'exhibit', id: 'webb', back: { page: 'catalogue' } },
    { page: 'exhibit', id: 'kigali', back: { page: 'map', id: 'sustainability' } },
    { page: 'home', anchor: 'oceanguard' },
  ]) assert.deepEqual(roundTrip(route), route);
  assert.deepEqual(readRoute('?exhibit=webb'), { page: 'exhibit', id: 'webb', back: { page: 'map' } });
});

test('preserves existing anchors and safely handles malformed input', () => {
  assert.equal(readRoute('', '#chronologie').page, 'timeline');
  assert.equal(readRoute('', '#collections').page, 'catalogue');
  assert.deepEqual(readRoute('', '#namib'), { page: 'home', anchor: 'namib' });
  assert.equal(readRoute('?room=https://external.invalid').page, 'home');
  assert.equal(readRoute('', '#%3Cbad%3E').anchor, null);
});

test('pilot room metadata and timeline navigation retain stable exhibit identifiers', () => {
  assert.equal(museumRooms.length, 6);
  assert.deepEqual(museumRooms.filter(room => room.open).map(room => room.id), ['exploration', 'oceans']);
  assert.ok(museumRooms.filter(room => room.open).every(room => room.exhibits.includes(room.featured)));
  const items = [{ id: 'pluton' }, { id: 'webb' }, { id: 'dart' }];
  assert.deepEqual(adjacent(items, 'webb'), { before: items[0], current: items[1], after: items[2] });
  assert.equal(adjacent(items, 'missing').before, null);
  assert.equal(adjacent(items, 'dart').after, null);
});
