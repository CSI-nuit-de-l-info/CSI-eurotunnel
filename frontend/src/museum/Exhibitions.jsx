import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { localizeRoom, museumRooms } from '../museumRooms.js';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import { englishChapterTitles, exhibitChapter, labels, localizeGuide, narrativeChapters } from './art.js';
import { Artwork } from './Artwork.jsx';
import { ExhibitLink, MuseumLink } from './Links.jsx';
import { jumpProfile, prefersReducedMotion } from './motion.js';
import { adjacent, routeHref } from './navigation.js';
import { RoomInteraction } from './RoomInteraction.jsx';
import { TemporalClock } from './TemporalClock.jsx';
import { WebbAnnotations } from './WebbAnnotations.jsx';
import './chronosphere.css';

const displayBack = { passport: ['Retour au passeport', 'Back to the passport'], map: ['Retour au musée', 'Back to the museum'], room: ['Retour à la salle', 'Back to the room'], timeline: ['Retour à la traversée', 'Back to the timeline'], catalogue: ['Retour au catalogue', 'Back to the catalogue'] };
const kindsEn = { archive: 'Documented archive', challenge: 'Historical challenge', fiction: 'Speculative fiction' };

function TemporaryPresentation() {
  const { t } = useLocale();
  return <p className="museum-placeholder">{t('Présentation provisoire · Illustration à venir', 'Preview · Illustration forthcoming')}</p>;
}

export function ExhibitSources({ sources }) {
  const { t } = useLocale();
  if (!sources?.length) return null;
  return <section className="exhibit-sources">
    <h3>{t('Repères scientifiques', 'Scientific sources')}</h3>
    <ul>{sources.map(([label, url]) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
  </section>;
}

function CuratorialConnection({ exhibit, exhibits, back, navigate }) {
  const { locale, t } = useLocale();
  const guide = localizeGuide(exhibit.id, locale);
  const next = exhibits.find(item => item.id === guide?.next);
  if (!next) return null;
  return <aside className="museum-connection">
    <p className="eyebrow">{next.kind === 'fiction' ? t('Prolongement fictif', 'Fictional extension') : t('Écho dans le musée', 'Related exhibition')}</p>
    <p>{guide.legacy}</p><ExhibitLink exhibit={next} back={back} navigate={navigate}>{next.title}</ExhibitLink>
  </aside>;
}

// Temporal Jump stages, as [stage, duration in ms]. A minor jump (adjacent,
// short span) is a single short crossfade; a major jump is a staged sequence.
const MINOR_JUMP = [['shift', 280]];
const MAJOR_JUMP = [['acquire', 180], ['displace', 370], ['arrive', 300], ['reveal', 350]];

// Presentational choreography for timeline navigation. The content is always
// the current route's (the scene is keyed by stop); this only decides which
// stage of the jump is painted. One timer at a time: every new stop, and the
// unmount, cancels the running chain, so the latest navigation always wins.
function useTemporalJump(stop) {
  const [jump, setJump] = useState({ stage: 'idle', direction: 'forward' });
  const arrived = useRef(stop);
  const timer = useRef(0);

  // Layout effect: the first stage is set before the new scene is painted.
  useLayoutEffect(() => {
    const previous = arrived.current;
    if (previous.id === stop.id) return undefined;
    arrived.current = stop;
    const profile = jumpProfile(previous.year, stop.year, Math.abs(stop.index - previous.index));
    const direction = profile.direction === 'none'
      ? (stop.index < previous.index ? 'backward' : 'forward')
      : profile.direction;
    if (prefersReducedMotion()) {
      setJump({ stage: 'idle', direction });
      return undefined;
    }
    const stages = profile.major ? MAJOR_JUMP : MINOR_JUMP;
    const run = position => {
      if (position >= stages.length) {
        timer.current = 0;
        setJump(state => ({ ...state, stage: 'idle' }));
        return;
      }
      const [stage, duration] = stages[position];
      setJump({ stage, direction, major: profile.major });
      timer.current = window.setTimeout(() => run(position + 1), duration);
    };
    run(0);
    return () => {
      window.clearTimeout(timer.current);
      timer.current = 0;
    };
    // Only a change of stop starts a jump; the stop's year and index are read from it.
  }, [stop.id]);

  return jump;
}

export function TimeJourney({ route, navigate, exhibits }) {
  const { locale, t } = useLocale();
  const milestone = item => localizeGuide(item.id, locale)?.milestone ?? item.title;
  const { current, before, after } = adjacent(exhibits, route.id);
  const step = id => ({ page: 'timeline', id });
  const index = exhibits.indexOf(current);
  const jump = useTemporalJump({ id: current.id, year: current.year, index });
  const clockStops = exhibits.map(item => ({ id: item.id, year: item.year, title: milestone(item), kind: item.kind }));
  const stopHref = useCallback(id => routeHref({ page: 'timeline', id }), []);
  const selectStop = useCallback(id => navigate(routeHref({ page: 'timeline', id }), { keepPosition: true }), [navigate]);
  const guide = localizeGuide(current.id, locale);
  const chapter = exhibitChapter(current.id) ?? narrativeChapters[0];
  const firstHistorical = exhibits.find(item => item.kind !== 'fiction');
  return <section className="wrap museum-section" id="chronologie">
    <header className="museum-heading"><p className="eyebrow">2006 — 2046</p><h1>{t('Traverser le temps', 'Travel through time')}</h1></header>
    <nav className="museum-chapters" aria-label={t('Chapitres de la traversée', 'Timeline chapters')}>
      {narrativeChapters.map((item, chapterIndex) => {
        const id = item.id ?? firstHistorical?.id;
        if (!id || !exhibits.some(exhibit => exhibit.id === id)) return null;
        return <MuseumLink key={item.period} route={step(id)} navigate={navigate} keepPosition
          aria-current={item === chapter ? 'step' : undefined}><strong>{item.period}</strong> {t(item.title, englishChapterTitles[chapterIndex])}</MuseumLink>;
      })}
    </nav>
    <div className="era-controls">
      <button type="button" aria-disabled={!before} onClick={() => before && navigate(routeHref(step(before.id)), { keepPosition: true })}><span aria-hidden="true">← </span>{t('Précédent', 'Previous')}</button>
      <span>{index + 1} / {exhibits.length} {t('escales', 'stops')}</span>
      <button type="button" aria-disabled={!after} onClick={() => after && navigate(routeHref(step(after.id)), { keepPosition: true })}>{t('Suivant', 'Next')}<span aria-hidden="true"> →</span></button>
    </div>
    <p className="sr" role="status">{current.year} · {t(labels[current.kind], kindsEn[current.kind])} · {current.title}</p>
    <div className="chronosphere">
      <div className="chrono-instrument">
        <TemporalClock stops={clockStops} currentId={current.id} onSelect={selectStop} getHref={stopHref}
          announce={false} />
      </div>
      <article key={current.id} className={'era-scene era-' + current.kind + (chapter.id ? ' era-illustrated-future' : '')}
        data-direction={jump.direction} data-stage={jump.stage} data-jump={jump.major ? 'major' : 'minor'}>
        <div className="era-visual">
          <Artwork name={guide?.art} />
          <p className="era-year">{current.year}</p>
          <div className="era-warp" aria-hidden="true" />
          <div className="era-streaks" aria-hidden="true" />
        </div>
        <div className="era-copy">
          <p className="era-meta"><span className="status-tag" data-kind={current.kind}>{t(labels[current.kind], kindsEn[current.kind])}</span>
            <span className="eyebrow">{current.topic}</span></p>
          <h2>{exhibitChapter(current.id) ? current.title : milestone(current)}</h2><p className="era-summary">{current.summary}</p>
          <p className="era-why">{guide?.why ?? current.impact}</p>
          <ExhibitLink className="primary" exhibit={current} back={step(current.id)} navigate={navigate}>{t('Entrer dans l’exposition', 'Enter exhibition')}</ExhibitLink>
        </div>
      </article>
    </div>
    <ol className="era-stops" aria-label={t('Escales de la frise', 'Timeline stops')}>
      {exhibits.map(item => <li key={item.id}>
        <MuseumLink navigate={navigate} route={step(item.id)} keepPosition aria-current={current.id === item.id ? 'step' : undefined}
          className={'stop-' + item.kind}>
          <strong>{item.year}</strong><span>{milestone(item)}</span>
        </MuseumLink>
      </li>)}
    </ol>
    <CuratorialConnection exhibit={current} exhibits={exhibits} back={step(current.id)} navigate={navigate} />
  </section>;
}

export function MuseumRoom({ route, navigate, exhibits, visited }) {
  const { locale, t } = useLocale();
  const rooms = museumRooms.map(item => localizeRoom(item, locale));
  const room = rooms.find(item => item.id === route.id && item.open);
  if (!room) return <section className="wrap museum-section"><h1>{t('Salle en préparation', 'Room under preparation')}</h1>
    <MuseumLink navigate={navigate} route={{ page: 'map', id: route.id }}>{t('Retour au plan', 'Back to the map')}</MuseumLink>
  </section>;
  const featured = exhibits.find(exhibit => exhibit.id === room.featured);
  const secondary = room.exhibits.filter(id => id !== room.featured).map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean);
  const openRooms = rooms.filter(item => item.open);
  const other = openRooms[(openRooms.indexOf(room) + 1) % openRooms.length];
  const back = { page: 'room', id: room.id };
  const connection = exhibits.find(exhibit => exhibit.id === room.connection);
  return <section className={'wrap museum-section museum-room room-' + room.id} style={{ '--gallery-accent': room.accent }}>
    <div className="museum-breadcrumb">
      <MuseumLink navigate={navigate} route={{ page: 'map', id: room.id }}>{t('Retour au plan', 'Back to the map')}</MuseumLink>
      {other && <MuseumLink navigate={navigate} route={{ page: 'room', id: other.id }}>{other.title}</MuseumLink>}
    </div>
    <div className="room-arrival">
      {room.art ? <Artwork name={room.art} /> : <TemporaryPresentation />}
      <div><p className="eyebrow">{room.theme}</p><h1>{room.title}</h1><p>{room.intro}</p></div>
    </div>
    <div className="room-content">
      <div className="room-feature">
        <p className="eyebrow">{t('À découvrir', 'Featured')}</p><h2>{featured?.title ?? room.title}</h2><p>{room.question}</p>
        {featured && <ExhibitLink className="primary" exhibit={featured} back={back} navigate={navigate}>{t('Entrer dans l’exposition', 'Enter exhibition')}</ExhibitLink>}
        {room.id === 'oceans' && <MuseumLink href="/#oceanguard" navigate={navigate}>{t('Inspecter OceanGuard 2046', 'Inspect OceanGuard 2046')}</MuseumLink>}
      </div>
      <section className="room-objects" aria-labelledby="room-objects-title">
        <h2 id="room-objects-title">{t('Dans cette salle', 'In this room')}</h2>
        <ul className="museum-text-list">{secondary.map(exhibit => <li key={exhibit.id}>
          <ExhibitLink exhibit={exhibit} back={back} navigate={navigate}>{exhibit.title}</ExhibitLink>
          <small>{exhibit.year} · {t(labels[exhibit.kind], kindsEn[exhibit.kind])}{visited.includes(exhibit.id) ? t(' · Visitée', ' · Visited') : ''}</small>
        </li>)}</ul>
        {connection && <ExhibitLink exhibit={connection} back={back} navigate={navigate}>
          {connection.kind === 'fiction' ? t('Prolongement fictif', 'Fictional extension') : t('Écho historique', 'Historical connection')} · {connection.title}
        </ExhibitLink>}
      </section>
    </div>
    <RoomInteraction key={room.id} room={room.id} />
  </section>;
}

export function ExhibitView({ route, navigate, exhibits }) {
  const { locale, t } = useLocale();
  const exhibit = exhibits.find(item => item.id === route.id);
  const back = route.back;
  if (!exhibit) return <section className="wrap museum-section"><h1>{t('Exposition introuvable', 'Exhibition not found')}</h1>
    <MuseumLink route={back} navigate={navigate}>{t(...displayBack[back.page])}</MuseumLink>
  </section>;
  const guide = localizeGuide(exhibit.id, locale);
  const chapter = exhibitChapter(exhibit.id);
  const contextRoom = museumRooms.map(room => localizeRoom(room, locale))
    .find(room => room.id === back.id && ['room', 'map'].includes(back.page) && room.exhibits.includes(exhibit.id));
  const neighbours = contextRoom ? contextRoom.exhibits.map(id => exhibits.find(item => item.id === id)).filter(Boolean) : exhibits;
  const { before, after } = adjacent(neighbours, exhibit.id);

  return <article key={exhibit.id} className={'wrap museum-section exhibit-view exhibit-' + exhibit.kind}>
    <div className="museum-breadcrumb">
      <MuseumLink route={back} navigate={navigate}>{t(...displayBack[back.page])}</MuseumLink>
      {back.page !== 'map' && <MuseumLink route={{ page: 'map' }} navigate={navigate}>{t('Plan du musée', 'Museum map')}</MuseumLink>}
    </div>
    {contextRoom && <nav className="exhibit-switcher" aria-label={t('Autres expositions de la salle ', 'Other exhibitions in ') + contextRoom.title} style={{ '--room-accent': contextRoom.accent }}>
      <span className="exhibit-switcher-room">{contextRoom.title}</span>
      <ul>{neighbours.map(item => <li key={item.id}>
        <ExhibitLink exhibit={item} back={back} navigate={navigate} aria-current={item.id === exhibit.id ? 'page' : undefined}>
          <span className="exhibit-switcher-year">{item.year}</span> {item.title}
        </ExhibitLink>
      </li>)}</ul>
    </nav>}
    <header className="museum-heading"><p className="eyebrow">{exhibit.year} · {t(labels[exhibit.kind], kindsEn[exhibit.kind])} · {exhibit.topic}</p>
      <h1>{exhibit.title}</h1><p>{exhibit.summary}</p>{chapter && <p><strong>{t(chapter.title, englishChapterTitles[narrativeChapters.indexOf(chapter)])}</strong></p>}</header>
    {exhibit.id === 'webb' ? <WebbAnnotations annotation={route.annotation} onSelect={annotation => navigate(routeHref({ ...route, annotation }), { keepPosition: true })} /> : <Artwork name={guide?.art} className={chapter ? "exhibit-visual future-exhibit-visual" : "exhibit-visual"} />}
    <div className="exhibit-reading">
      <section><h2>{exhibit.kind === 'fiction' ? t('Le scénario imaginé', 'The imagined scenario') : t('Contexte', 'Context')}</h2>{exhibit.body.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}</section>
      <section><h2>{t('Ce que cette exposition montre', 'What this exhibition shows')}</h2><p>{exhibit.impact ?? guide?.why ?? exhibit.summary}</p>
        {exhibit.id === 'rivage' && <p><MuseumLink href="/#oceanguard" navigate={navigate}>{t('Inspecter la bouée simulée', 'Inspect the simulated buoy')}</MuseumLink></p>}
        {exhibit.link && (exhibit.link[1].startsWith('#') ? <MuseumLink href={'/' + exhibit.link[1]} navigate={navigate}>{exhibit.link[0]}</MuseumLink> :
          <a href={exhibit.link[1]}>{exhibit.link[0]}</a>)}</section>
    </div>
    <ExhibitSources sources={exhibit.sources} />
    <CuratorialConnection exhibit={exhibit} exhibits={exhibits} back={back} navigate={navigate} />
    <nav className="exhibit-neighbours" aria-label={t('Expositions voisines', 'Neighbouring exhibitions')}>
      {before && <ExhibitLink exhibit={before} back={back} navigate={navigate}>{t('Précédente', 'Previous')} · {before.title}</ExhibitLink>}
      {after && <ExhibitLink exhibit={after} back={back} navigate={navigate}>{t('Suivante', 'Next')} · {after.title}</ExhibitLink>}
    </nav>
  </article>;
}
