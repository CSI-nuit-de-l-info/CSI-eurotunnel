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
  assert.ok(museumRooms.every(room => room.open));
  assert.ok(museumRooms.filter(room => room.open).every(room => room.exhibits.includes(room.featured)));
  const items = [{ id: 'pluton' }, { id: 'webb' }, { id: 'dart' }];
  assert.deepEqual(adjacent(items, 'webb'), { before: items[0], current: items[1], after: items[2] });
  assert.equal(adjacent(items, 'missing').before, null);
  assert.equal(adjacent(items, 'dart').after, null);
});

test('journeys travel forward or backward in time and through rooms and portals', async () => {
  const { describeJourney } = await import('../src/museum/useMuseumNavigation.js');
  const years = { pluton: 2006, aquagenesis: 2034 };
  const yearOf = route => years[route.id] ?? null;
  const exhibit = id => ({ page: 'exhibit', id });
  assert.deepEqual(describeJourney(exhibit('pluton'), exhibit('aquagenesis'), yearOf), { kind: 'future', from: 2006, to: 2034, room: null });
  assert.equal(describeJourney(exhibit('aquagenesis'), exhibit('pluton'), yearOf).kind, 'past');
  assert.equal(describeJourney({ page: 'catalogue' }, exhibit('pluton'), yearOf).kind, 'past');
  assert.equal(describeJourney({ page: 'catalogue' }, exhibit('aquagenesis'), yearOf).kind, 'future');
  assert.deepEqual(describeJourney({ page: 'home' }, { page: 'room', id: 'oceans' }, yearOf), { kind: 'room', from: null, to: null, room: 'oceans' });
  assert.equal(describeJourney({ page: 'map' }, { page: 'connexion' }, yearOf).kind, 'portal');
  assert.equal(describeJourney({ page: 'map' }, { page: 'catalogue' }, yearOf).kind, 'drift');
  assert.equal(describeJourney({ page: 'map' }, { page: 'catalogue' }).kind, 'drift');
});
