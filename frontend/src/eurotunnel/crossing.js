const minute = 60_000;
const demo = [
  ['departure', 0], ['tunnel', 25_000], ['turbulence', minute],
  ['family', 85_000], ['british', 150_000], ['arrival', 185_000],
  ['french', 200_000], ['complete', 230_000],
];
const outbound = [
  ['departure', 0], ['tunnel', 3 * minute], ['turbulence', 12 * minute],
  ['family', 16 * minute], ['british', 27 * minute], ['arrival', 33 * minute],
  ['complete', 35 * minute],
];
const inbound = [
  ['departure', 0], ['tunnel', 3 * minute], ['turbulence', 12 * minute],
  ['family', 16 * minute], ['french', 33 * minute], ['complete', 35 * minute],
];

export const crossingKey = 'horizon2046-crossing-v1';
export const initialCrossing = { version: 1, status: 'idle' };
const active = state => state.status === 'running' || state.status === 'paused';
const schedule = state => state.mode === 'demo' ? demo : state.leg === 'return' ? inbound : outbound;
const duration = state => schedule(state).at(-1)[1];

export function crossingView(state, now) {
  if (!active(state) && state.status !== 'completed') return { stage: state.status, progress: 0 };
  const elapsed = Math.min(duration(state),
    state.elapsed + (state.status === 'running' ? Math.max(0, now - state.startedAt) : 0));
  const stage = schedule(state).findLast(([, time]) => elapsed >= time)[0];
  const tunnel = elapsed >= schedule(state)[1][1]
    && !['british', 'arrival', 'french', 'complete'].includes(stage);
  const locale = stage === 'french' ? 'fr' : ['british', 'arrival'].includes(stage) ? 'en' : null;
  return { elapsed, stage, progress: elapsed / duration(state), theme: tunnel ? 'dark' : null, locale };
}

export function restoreCrossing(value) {
  if (!value || value.version !== 1 || !['running', 'paused', 'completed'].includes(value.status)
    || !['demo', 'normal'].includes(value.mode) || !['outbound', 'return'].includes(value.leg)
    || typeof value.id !== 'string' || !Number.isFinite(value.elapsed) || value.elapsed < 0
    || value.elapsed > duration(value) || (value.status === 'running' && !Number.isFinite(value.startedAt))) {
    return initialCrossing;
  }
  const { status, id, mode, leg, elapsed, startedAt, familyDismissed, limited } = value;
  return { version: 1, status, id, mode, leg, elapsed, startedAt: status === 'running' ? startedAt : null,
    familyDismissed: familyDismissed === true, limited: limited === true };
}

export function crossingReducer(state, action) {
  switch (action.type) {
    case 'board':
      return { ...initialCrossing, status: 'boarding' };
    case 'start':
      if (state.status !== 'boarding' && state.status !== 'completed') return state;
      if (!['demo', 'normal'].includes(action.mode) || !['outbound', 'return'].includes(action.leg)
        || !Number.isFinite(action.now) || typeof action.id !== 'string') return state;
      return { version: 1, status: 'running', id: action.id, mode: action.mode, leg: action.leg,
        elapsed: 0, startedAt: action.now, familyDismissed: false, limited: action.limited === true };
    case 'pause':
      return state.status === 'running'
        ? { ...state, status: 'paused', elapsed: crossingView(state, action.now).elapsed, startedAt: null }
        : state;
    case 'resume':
      return state.status === 'paused' ? { ...state, status: 'running', startedAt: action.now } : state;
    case 'tick':
      return active(state) && crossingView(state, action.now).stage === 'complete'
        ? { ...state, status: 'completed', elapsed: duration(state), startedAt: null } : state;
    case 'dismiss-family':
      return active(state) ? { ...state, familyDismissed: true } : state;
    case 'exit':
      return { ...initialCrossing, status: 'cancelled' };
    default:
      return state;
  }
}
