import { useCallback, useEffect, useRef, useState } from 'react';
import { readStorage, saveStorage } from '../../museum.js';
import { readRoute, routeHref } from './navigation.js';

const key = 'horizon2046-last-visit';
const currentHref = () => location.pathname + location.search + location.hash;
const readLocation = () => readRoute(location.search, location.hash);

export function useMuseumNavigation() {
  const current = useRef(currentHref());
  const [entry, setEntry] = useState(() => ({ route: readLocation(), initial: true }));
  const [lastVisit, setLastVisit] = useState(() => {
    const saved = readStorage(key, null);
    return typeof saved === 'string' && saved.startsWith('/?') ? saved : null;
  });

  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const restore = event => {
      const href = currentHref();
      if (href === current.current) return;
      current.current = href;
      setEntry({ route: readLocation(), scroll: event.state?.museumScroll });
    };
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      history.scrollRestoration = previous;
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, []);

  useEffect(() => {
    if (!['room', 'exhibit', 'timeline'].includes(entry.route.page)) return;
    const href = routeHref(entry.route);
    setLastVisit(href);
    saveStorage(key, href);
  }, [entry.route]);

  useEffect(() => {
    if (entry.initial && !entry.route.anchor) return;
    if (entry.keepPosition) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(entry.route.anchor ?? 'museum-view');
      target?.focus({ preventScroll: true });
      if (Number.isFinite(entry.scroll)) window.scrollTo({ top: entry.scroll, behavior: 'instant' });
      else if (entry.route.anchor) target?.scrollIntoView({ block: 'start', behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [entry]);

  const navigate = useCallback((href, options = {}) => {
    const target = new URL(href, location.href);
    const previous = currentHref();
    const next = target.pathname + target.search + target.hash;
    if (previous !== next) {
      history.replaceState({ ...history.state, museumScroll: window.scrollY }, '', previous);
      history.pushState(null, '', next);
    }
    current.current = next;
    setEntry({ route: readRoute(target.search, target.hash), keepPosition: options.keepPosition });
  }, []);

  return { route: entry.route, navigate, lastVisit };
}
