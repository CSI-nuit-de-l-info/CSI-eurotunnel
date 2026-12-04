import React, { useEffect, useRef, useState } from 'react';
import { localizeRoom, museumRooms } from '../museumRooms.js';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import { localizeExhibit } from '../i18n/science.js';
import { art, conceptualScenes, localizeArt, thumbnailOf } from './art.js';
import { ExhibitSources } from './Exhibitions.jsx';
import { ExhibitLink, MuseumLink } from './Links.jsx';
import { RoomIcon } from './MuseumMap.jsx';
import { RoomInteraction } from './RoomInteraction.jsx';

// Status labels shown on every exhibition: real facts and imagined futures
// must never be confused.
export const statusLabels = {
  archive: 'Réalisation historique',
  challenge: 'Archive de la Nuit de l’Info',
  fiction: 'Innovation prospective',
};
const englishStatus = { archive: 'Historical achievement', challenge: 'Nuit de l’Info archive', fiction: 'Speculative innovation' };
const englishChapters = {
  entree: ['Back from the future', '2046'],
  traversee: ['Journey through time', '2006–2026'],
  salles: ['Human achievements', '6 rooms'],
  laboratoires: ['Laboratories of the future', '2034–2046'],
  enquete: ['The scientific investigation', '2046'],
  heritage: ['The 2046 Legacy', 'Passport'],
};

export const journeyChapters = [
  { id: 'entree', label: 'De retour du futur', period: '2046' },
  { id: 'traversee', label: 'Traversée temporelle', period: '2006–2026' },
  { id: 'salles', label: 'Les réussites de l’Humanité', period: '6 salles' },
  { id: 'laboratoires', label: 'Les laboratoires du futur', period: '2034–2046' },
  { id: 'enquete', label: 'L’enquête scientifique', period: '2046' },
  { id: 'heritage', label: 'L’Héritage 2046', period: 'Passeport' },
];

const futureScenes = { refuges: 'aquagenesis', froid: 'terrapulse', rivage: 'oceanguard' };
const roomScenes = { exploration: art.carina, oceans: art.coast, future: conceptualScenes.aquagenesis };
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  target.focus({ preventScroll: true });
}

// Progressive reveal of [data-reveal] elements. Content is visible by default
// (no JavaScript, reduced motion); motion is only added when allowed.
export function useReveal(dependency) {
  useEffect(() => {
    if (reducedMotion() || !('IntersectionObserver' in window)) return;
    const pending = [...document.querySelectorAll('[data-reveal]:not([data-revealed])')];
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.dataset.revealed = '';
      observer.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    pending.forEach(element => {
      const box = element.getBoundingClientRect();
      if (box.top < innerHeight && box.bottom > 0) element.dataset.revealed = '';
      else { element.dataset.hidden = ''; observer.observe(element); }
    });
    return () => observer.disconnect();
  }, [dependency]);
}

export function InlineExhibit({ exhibit: canonical, visited, onVisit, navigate, back, compact = false, label }) {
  const { locale, t } = useLocale();
  const exhibit = localizeExhibit(canonical, locale);
  return <details className="inline-exhibit" data-kind={exhibit.kind} onToggle={event => { if (event.currentTarget.open) onVisit(exhibit.id); }}>
    {label ? <summary className="inline-exhibit-label">
      <span className="inline-exhibit-heading"><strong>{label}</strong></span>
      <span className="inline-exhibit-toggle" aria-hidden="true" />
    </summary> : <summary>
      <span className="inline-exhibit-year">{exhibit.year}</span>
      <span className="inline-exhibit-heading">
        <span className="inline-exhibit-status">{t(statusLabels[exhibit.kind], englishStatus[exhibit.kind])} · {exhibit.topic}{visited ? t(' · Visitée', ' · Visited') : ''}</span>
        <strong>{exhibit.title}</strong>
        {!compact && <span className="inline-exhibit-summary">{exhibit.summary}</span>}
      </span>
      <span className="inline-exhibit-toggle" aria-hidden="true" />
    </summary>}
    <div className="inline-exhibit-body">
      <p>{exhibit.body}</p>
      {exhibit.impact && <p className="inline-exhibit-impact"><strong>{t('Ce que cela a changé', 'What this changed')}</strong> {exhibit.impact}</p>}
      <ExhibitSources sources={exhibit.sources} />
      <ExhibitLink exhibit={exhibit} back={back} navigate={navigate} className="inline-exhibit-more">{t('Exposition complète et activités', 'Full exhibit and activities')}</ExhibitLink>
    </div>
  </details>;
}

export function Chronicle({ exhibits, visited, onVisit, navigate, onOpenArchive, archives }) {
  const { t } = useLocale();
  const real = exhibits.filter(exhibit => exhibit.year <= 2026 && (archives || exhibit.kind !== 'challenge'));
  return <section className="journey-chapter chronicle" id="traversee" tabIndex="-1" aria-labelledby="traversee-title">
    <div className="wrap">
      <header className="chapter-heading" data-reveal>
        <p className="eyebrow">{t('Chapitre I · 2006–2026', 'Chapter I · 2006–2026')}</p>
        <h2 id="traversee-title">{t('Traversée temporelle', 'Journey through time')}</h2>
        <p>{t('Vingt ans de découvertes réelles, sourcées et datées. Ouvrez une date pour lire l’exposition sans quitter le parcours.', 'Twenty years of real discoveries, with dates and sources. Open a date to read the exhibit without leaving the journey.')}</p>
      </header>
      <ol className="chronicle-line">{real.map(exhibit => <li key={exhibit.id} data-reveal data-kind={exhibit.kind}>
        <span className="chronicle-node" aria-hidden="true" />
        <InlineExhibit exhibit={exhibit} visited={visited.includes(exhibit.id)} onVisit={onVisit} navigate={navigate} back={{ page: 'timeline', id: exhibit.id }} />
        {exhibit.kind === 'challenge' && <button type="button" className="chronicle-archive" onClick={() => onOpenArchive(exhibit.id)}>
          {t('Ouvrir l’atelier commémoratif', 'Open the commemorative workshop')} {exhibit.year}
        </button>}
      </li>)}</ol>
    </div>
  </section>;
}

function RoomCard({ room, projects, count, total, selected, onSelect, navigate, visited }) {
  const { locale, t } = useLocale();
  const scene = roomScenes[room.id];
  return <li className="gallery-entry" data-reveal data-open={selected || undefined} style={{ '--room-accent': room.accent }}>
    <button type="button" className="gallery-door" aria-expanded={selected} aria-controls="gallery-room-panel"
      style={{ '--room-art': scene ? 'url(' + scene.src + ')' : 'none' }} onClick={() => onSelect(selected ? null : room.id)}>
      <span className="gallery-door-art" aria-hidden="true"><RoomIcon name={room.icon} /></span>
      <span className="gallery-door-theme">{room.theme}</span>
      <strong className="gallery-door-title">{room.title}</strong>
      <span className="gallery-door-question">{room.question}</span>
      <span className="gallery-door-progress">
        <span className="gallery-door-meter" aria-hidden="true"><span style={{ width: total ? (100 * count / total) + '%' : 0 }} /></span>
        {count} / {total} {t(count > 1 ? 'visitées' : 'visitée', 'visited')}
      </span>
    </button>
    {projects.length > 0 && <ul className="gallery-projects" aria-label={t('Expositions de la salle ', 'Exhibits in ') + room.title}>
      {projects.map(exhibit => {
        const thumb = thumbnailOf(exhibit.id);
        return <li key={exhibit.id}>
          <ExhibitLink exhibit={exhibit} back={{ page: 'room', id: room.id }} navigate={navigate} className="gallery-project">
            <span className="gallery-project-thumb" aria-hidden="true">{thumb
              ? <img src={thumb} alt="" loading="lazy" decoding="async" width="48" height="36" />
              : <RoomIcon name={room.icon} />}</span>
            <span className="gallery-project-year">{exhibit.year}</span>
            <span className="gallery-project-title">{localizeExhibit(exhibit, locale).title}</span>
            {visited.includes(exhibit.id) && <span className="gallery-project-seen">{t('Visitée', 'Visited')}</span>}
          </ExhibitLink>
        </li>;
      })}
    </ul>}
  </li>;
}

function RoomPanel({ room, exhibits, visited, onVisit, navigate, onClose }) {
  const { locale, t } = useLocale();
  const items = room.exhibits.map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean);
  const featured = items.find(exhibit => exhibit.id === room.featured) ?? items[0];
  const scene = roomScenes[room.id];
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [room.id]);
  return <div className={'gallery-room room-' + room.id} key={room.id} style={{ '--room-accent': room.accent }}>
    <header className="gallery-room-head">
      {scene && <img src={scene.src} alt="" loading="lazy" decoding="async" />}
      <div>
        <p className="eyebrow">{room.theme}</p>
        <h3 id="gallery-room-title" tabIndex="-1" ref={heading}>{room.title}</h3>
        <p>{room.intro}</p>
        <div className="gallery-room-actions">
          {featured && <ExhibitLink className="primary" exhibit={featured} back={{ page: 'room', id: room.id }} navigate={navigate}>{t('Exposition phare :', 'Featured exhibit:')} {localizeExhibit(featured, locale).title}</ExhibitLink>}
          <MuseumLink route={{ page: 'room', id: room.id }} navigate={navigate}>{t('Plein écran', 'Full screen')}</MuseumLink>
          <button type="button" onClick={onClose}>{t('Fermer la salle', 'Close the room')}</button>
        </div>
      </div>
    </header>
    <div className="gallery-room-body">
      <div className="gallery-room-exhibits">{items.map(exhibit => <InlineExhibit key={exhibit.id} exhibit={exhibit} compact
        visited={visited.includes(exhibit.id)} onVisit={onVisit} navigate={navigate} back={{ page: 'room', id: room.id }} />)}</div>
      <RoomInteraction key={room.id} room={room.id} />
    </div>
  </div>;
}

export function MuseumGalleries({ exhibits, visited, selected, onSelect, onVisit, navigate, archives }) {
  const { locale, t } = useLocale();
  const rooms = museumRooms.filter(room => room.open).map(room => localizeRoom(room, locale));
  const room = rooms.find(item => item.id === selected);
  const available = id => exhibits.some(exhibit => exhibit.id === id) && (archives || !['namib', 'surf'].includes(id));
  return <section className="journey-chapter galleries" id="salles" tabIndex="-1" aria-labelledby="salles-title">
    <div className="wrap">
      <header className="chapter-heading" data-reveal>
        <p className="eyebrow">{t('L’atrium · six salles', 'The atrium · six rooms')}</p>
        <h2 id="salles-title">{t('Les réussites de l’Humanité', 'Human achievements')}</h2>
        <p>{t('Approchez une salle pour découvrir ses expositions et entrez directement dans celle qui vous intrigue. Ouvrir la salle dévoile aussi son expérience à manipuler.', 'Explore a room to discover its exhibits and enter the one that interests you. Opening a room also reveals a hands-on activity.')}</p>
      </header>
      <ul className="gallery-doors">{rooms.map(item => {
        const ids = item.exhibits.filter(available);
        return <RoomCard key={item.id} room={{ ...item, exhibits: ids }} total={ids.length} navigate={navigate} visited={visited}
          projects={ids.map(id => exhibits.find(exhibit => exhibit.id === id)).filter(Boolean)}
          count={ids.filter(id => visited.includes(id)).length} selected={selected === item.id} onSelect={onSelect} />;
      })}</ul>
      <div id="gallery-room-panel" className="gallery-room-panel" role="region" aria-labelledby={room ? 'gallery-room-title' : undefined} hidden={!room}>
        {room && <RoomPanel room={{ ...room, exhibits: room.exhibits.filter(available) }} exhibits={exhibits} visited={visited}
          onVisit={onVisit} navigate={navigate} onClose={() => onSelect(null)} />}
      </div>
    </div>
  </section>;
}

export function FutureLabs({ exhibits, visited, onVisit, navigate }) {
  const { locale, t } = useLocale();
  const labs = exhibits.filter(exhibit => exhibit.kind === 'fiction').map(exhibit => localizeExhibit(exhibit, locale));
  return <section className="journey-chapter labs" id="laboratoires" tabIndex="-1" aria-labelledby="labs-title">
    <div className="wrap">
      <header className="chapter-heading" data-reveal>
        <p className="eyebrow">{t('Chapitre III · 2034–2046 · Fictions prospectives', 'Chapter III · 2034–2046 · Speculative fiction')}</p>
        <h2 id="labs-title">{t('Les laboratoires du futur', 'Laboratories of the future')}</h2>
        <p>{t('Trois inventions imaginées, inspirées de recherches réelles. Ce sont des continuités possibles, pas des faits : leurs limites sont indiquées.', 'Three fictional inventions inspired by real research. Each possible future explains the limits of its scenario.')}</p>
      </header>
      <div className="labs-grid">{labs.map(exhibit => {
        const scene = localizeArt(futureScenes[exhibit.id], locale);
        return <article className="lab-card" key={exhibit.id} data-reveal>
          {scene && <img src={scene.src} alt={scene.alt} loading="lazy" decoding="async" />}
          <div className="lab-card-copy">
            <p className="lab-card-year"><span>{exhibit.year}</span> {t(statusLabels.fiction, englishStatus.fiction)}</p>
            <h3>{exhibit.title}</h3>
            <p>{exhibit.summary}</p>
            <div className="lab-card-actions">
              {exhibit.id === 'rivage'
                ? <MuseumLink className="primary" href="/#maquette" navigate={navigate}>{t('Piloter OceanGuard ici', 'Operate OceanGuard here')}</MuseumLink>
                : <ExhibitLink className="primary" exhibit={exhibit} back={{ page: 'home' }} navigate={navigate}>{t('Entrer dans le laboratoire', 'Enter the laboratory')}</ExhibitLink>}
            </div>
            <InlineExhibit exhibit={exhibit} compact label={t('Fiche scientifique et limites', 'Scientific notes and limitations') + (visited.includes(exhibit.id) ? t(' · lue', ' · read') : '')} visited={visited.includes(exhibit.id)} onVisit={onVisit} navigate={navigate} back={{ page: 'home' }} />
          </div>
        </article>;
      })}</div>
    </div>
  </section>;
}

export function JourneyRail({ active }) {
  const { t } = useLocale();
  const [current, setCurrent] = useState(journeyChapters[0].id);
  useEffect(() => {
    if (!active || !('IntersectionObserver' in window)) return;
    const visible = new Map();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => visible.set(entry.target.id, entry.isIntersecting ? entry.boundingClientRect.top : null));
      const shown = journeyChapters.filter(chapter => Number.isFinite(visible.get(chapter.id)));
      if (shown.length) setCurrent(shown[shown.length - 1].id);
    }, { rootMargin: '-35% 0px -55% 0px' });
    journeyChapters.forEach(chapter => {
      const element = document.getElementById(chapter.id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [active]);
  if (!active) return null;
  return <nav className="journey-rail" aria-label={t('Chapitres du parcours', 'Journey chapters')}>
    <ol>{journeyChapters.map((chapter, index) => <li key={chapter.id}>
      <a href={'#' + chapter.id} aria-current={current === chapter.id ? 'step' : undefined}
        onClick={event => { event.preventDefault(); scrollToSection(chapter.id); }}>
        <span className="journey-rail-dot" aria-hidden="true">{index + 1}</span>
        <span className="journey-rail-label"><strong>{t(chapter.label, englishChapters[chapter.id][0])}</strong><small>{t(chapter.period, englishChapters[chapter.id][1])}</small></span>
      </a>
    </li>)}</ol>
  </nav>;
}
