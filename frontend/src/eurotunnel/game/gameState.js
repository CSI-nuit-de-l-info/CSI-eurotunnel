export const gameStorageKey = 'horizon2046-chrono-express-v1';
export const difficulties = Object.freeze({ discovery: 3, explorer: 4, archivist: 5 });
export const roundCount = 3;

function catalogueMap(exhibits) {
  return new Map(exhibits.filter(item => Number.isInteger(item.year)).map(item => [item.id, item]));
}

function shuffle(values, seed) {
  const result = [...values];
  let state = seed >>> 0;
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const other = state % (index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function roundIds(exhibits, difficulty, seed, round) {
  const items = catalogueMap(exhibits);
  const size = Object.hasOwn(difficulties, difficulty) ? difficulties[difficulty] : 0;
  if (size === 0 || items.size < size) return [];
  const deck = shuffle([...items.keys()].sort(), seed);
  const start = round * size;
  const cards = Array.from({ length: size }, (_, index) => deck[(start + index) % deck.length]);
  if (difficulty === 'archivist' && round === roundCount - 1) {
    const ties = new Map();
    for (const id of deck) {
      const { year } = items.get(id);
      if (!ties.has(year)) ties.set(year, []);
      ties.get(year).push(id);
    }
    const equalYear = [...ties.values()].find(group => group.length > 1);
    if (equalYear) cards.splice(0, size, ...[...equalYear.slice(0, 2), ...cards, ...deck]
      .filter((id, index, all) => all.indexOf(id) === index).slice(0, size));
  }
  if (firstInversion(cards, exhibits) === -1) {
    const different = cards.findIndex(id => items.get(id).year !== items.get(cards[0]).year);
    if (different > 0) [cards[0], cards[different]] = [cards[different], cards[0]];
  }
  return cards;
}

export function firstInversion(order, exhibits) {
  const items = catalogueMap(exhibits);
  return order.findIndex((id, i) => i < order.length - 1 && items.get(id)?.year > items.get(order[i + 1])?.year);
}

export function orderedPairs(order, exhibits) {
  const items = catalogueMap(exhibits);
  return order.reduce((count, id, i) => count
    + (i < order.length - 1 && items.get(id)?.year <= items.get(order[i + 1])?.year ? 1 : 0), 0);
}

export function startGame(exhibits, difficulty, seed) {
  const order = roundIds(exhibits, difficulty, seed, 0);
  return order.length ? { version: 1, difficulty, seed, round: 0, order, hints: 0, hintPair: null, status: 'playing' } : null;
}

export function restoreGame(value, exhibits) {
  if (!value || value.version !== 1 || !Object.hasOwn(difficulties, value.difficulty)
      || !Number.isInteger(value.seed) || value.seed < 0 || value.seed > 0xffffffff
      || !Number.isInteger(value.round) || value.round < 0 || value.round >= roundCount
      || !Number.isInteger(value.hints) || value.hints < 0 || value.hints > 3
      || !['playing', 'solved', 'complete'].includes(value.status)) return null;
  const expected = roundIds(exhibits, value.difficulty, value.seed, value.round);
  if (!expected.length || !Array.isArray(value.order) || value.order.length !== expected.length
      || new Set(value.order).size !== expected.length || !value.order.every(id => expected.includes(id))) return null;
  if (value.status === 'complete' && value.round !== roundCount - 1) return null;
  if (value.status !== 'playing' && firstInversion(value.order, exhibits) !== -1) return null;
  const { difficulty, seed, round, status, hints } = value;
  const hintPair = Array.isArray(value.hintPair) && value.hintPair.length === 2
    && value.hintPair.every(id => expected.includes(id)) && value.hintPair[0] !== value.hintPair[1]
    && hints > 0 && status === 'playing' ? [...value.hintPair] : null;
  return { version: 1, difficulty, seed, round, order: [...value.order], hints, hintPair, status };
}

export function updateGame(state, action, exhibits) {
  if (action.type === 'start') return startGame(exhibits, action.difficulty, action.seed);
  if (!state) return state;
  if (action.type === 'next' && state.status === 'solved') {
    const round = state.round + 1;
    if (round === roundCount) return { ...state, status: 'complete' };
    return { ...state, round, order: roundIds(exhibits, state.difficulty, state.seed, round), hints: 0, hintPair: null, status: 'playing' };
  }
  if (state.status !== 'playing') return state;
  if (action.type === 'move') {
    const from = state.order.indexOf(action.id);
    const to = from + action.delta;
    if (from < 0 || ![-1, 1].includes(action.delta) || to < 0 || to >= state.order.length) return state;
    const order = [...state.order];
    [order[from], order[to]] = [order[to], order[from]];
    return { ...state, order, hintPair: null };
  }
  const inversion = firstInversion(state.order, exhibits);
  if (action.type === 'check' && inversion === -1) return { ...state, status: 'solved', hintPair: null };
  if (action.type === 'hint' && inversion !== -1 && state.hints < 3) {
    return { ...state, hints: state.hints + 1, hintPair: state.order.slice(inversion, inversion + 2) };
  }
  return state;
}
