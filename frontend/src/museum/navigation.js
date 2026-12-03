const hubs = new Set(['timeline', 'map', 'catalogue', 'passport', 'connexion', 'inscription', 'compte']);
const legacy = { '#chronologie': 'timeline', '#collections': 'catalogue', '#passeport': 'passport' };
const slug = value => typeof value === 'string' && /^[a-z0-9-]+$/.test(value) ? value : null;

export function readRoute(search, hash = '') {
  const query = new URLSearchParams(search);
  const exhibit = slug(query.get('exhibit'));
  const room = slug(query.get('room'));
  const view = query.get('view');
  const stop = slug(query.get('stop'));
  const mapRoom = slug(query.get('mapRoom'));
  if (exhibit) {
    const back = room ? { page: 'room', id: room } :
      view === 'timeline' ? { page: view, id: stop ?? exhibit } :
        ['catalogue', 'passport'].includes(view) ? { page: view } : mapRoom ? { page: 'map', id: mapRoom } : { page: 'map' };
    const annotation = exhibit === 'webb' ? slug(query.get('annotation')) : null;
    return { page: 'exhibit', id: exhibit, back, ...(annotation ? { annotation } : {}) };
  }
  if (view === 'passport' && ['#legacy-mission', '#legacy-next'].includes(hash)) return { page: view, anchor: hash.slice(1) };
  if (hubs.has(view)) return { page: view, id: view === 'map' ? room : view === 'timeline' ? stop : null };
  if (room) return { page: 'room', id: room };
  if (legacy[hash]) return { page: legacy[hash] };
  return { page: 'home', anchor: /^#[a-z][a-z0-9-]*$/.test(hash) ? hash.slice(1) : null };
}

export function routeHref(route) {
  const params = new URLSearchParams();
  if (route.page === 'home') return route.anchor ? '/#' + route.anchor : '/';
  if (route.page === 'exhibit') {
    params.set('exhibit', route.id);
    if (route.id === 'webb' && route.annotation) params.set('annotation', route.annotation);
    const back = route.back;
    if (back?.page === 'map' && back.id) params.set('mapRoom', back.id);
    if (back?.page === 'room') params.set('room', back.id);
    if (['timeline', 'catalogue', 'passport'].includes(back?.page)) params.set('view', back.page);
    if (back?.page === 'timeline' && back.id) params.set('stop', back.id);
  } else if (route.page === 'room') {
    params.set('room', route.id);
  } else {
    params.set('view', route.page);
    if (route.page === 'timeline' && route.id) params.set('stop', route.id);
    if (route.page === 'map' && route.id) params.set('room', route.id);
  }
  return '/?' + params;
}

export function adjacent(exhibits, id) {
  const index = Math.max(0, exhibits.findIndex(exhibit => exhibit.id === id));
  return { current: exhibits[index] ?? null, before: exhibits[index - 1] ?? null, after: exhibits[index + 1] ?? null };
}
