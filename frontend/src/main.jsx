import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, readStorage, saveStorage } from '../museum.js';
import { Expedition, Surf } from './Workshops.jsx';
import { Investigation } from './Investigation.jsx';
import { CoastLab } from './CoastLab.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';
import '../styles.css';

const labels = { archive: 'Archive documentée', challenge: 'Défi historique', fiction: 'Fiction prospective' };
const filters = [['all', 'Toutes les salles'], ['archive', 'Archives'], ['challenge', 'Défis'], ['fiction', 'Fictions']];
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
const passportKey = 'horizon2046-passport';

function Catalogue({ exhibits, visited, onOpen }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);

  function clearSearch() {
    setQuery('');
    searchRef.current.focus();
  }
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  const visible = exhibits.filter(exhibit => {
    if (filter !== 'all' && filter !== exhibit.kind) return false;
    const searchable = normalize([exhibit.year, exhibit.topic, exhibit.title, exhibit.summary, exhibit.body].join(' '));
    return words.every(word => searchable.includes(word));
  });
  return <section className="wrap section" id="collections">
    <p className="eyebrow">Les salles</p><h2>Collections</h2>
    <div className="collection-tools">
      <div className="filters" role="group" aria-label="Filtrer les collections">
        {filters.map(([id, name]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}
      </div>
      <div className="search"><label htmlFor="catalogue-search">Rechercher</label>
        <div className="search-field">
          <input ref={searchRef} id="catalogue-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Un thème, une date, un mot…" />
          {query && <button type="button" onClick={clearSearch} aria-label="Effacer la recherche">Effacer</button>}
        </div>
      </div>
    </div>
    <p className="catalogue-count muted" role="status">{visible.length} {visible.length === 1 ? 'fiche' : 'fiches'}</p>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-4">{visible.map(exhibit => <article className="card flex flex-col" key={exhibit.id}>
      <div className="card-art" style={{ '--tone': exhibit.tone }}><span aria-hidden="true">{exhibit.year}</span>{visited.includes(exhibit.id) && <span className="visited">Visitée</span>}</div>
      <div className="card-content flex flex-1 flex-col items-start p-5"><p className="eyebrow">{exhibit.year} · {labels[exhibit.kind]} · {exhibit.topic}</p>
        <h3>{exhibit.title}</h3><p>{exhibit.summary}</p>
        <button type="button" onClick={event => onOpen(exhibit, event.currentTarget)} aria-label={'Ouvrir la fiche : ' + exhibit.title}>Ouvrir la fiche</button>
      </div>
    </article>)}</div>
    {!visible.length && <div className="empty-state">
      <p>Aucune fiche ne correspond à ces critères.</p>
      <button type="button" onClick={() => { setFilter('all'); clearSearch(); }}>Voir toutes les fiches</button>
    </div>}
  </section>;
}

function Timeline({ exhibits, onOpen }) {
  const [index, setIndex] = useState(0);
  const current = exhibits[index];
  const last = exhibits.length - 1;
  return <section className="timeline section" id="chronologie">
    <div className="wrap"><p className="eyebrow">2006 — 2046</p><h2>Traverser le temps</h2>
      <p className="muted">Choisissez une escale pour explorer son histoire.</p>
      <div className="timeline-panel">
        <div className="timeline-control">
          <label htmlFor="timeline-range">Escale sélectionnée</label>
          <input id="timeline-range" type="range" min="0" max={last} value={index}
            style={{ '--progress': (last ? index / last * 100 : 0) + '%' }}
            aria-valuetext={current.year + ' — ' + current.title} onChange={event => setIndex(Number(event.target.value))} />
          <div className="timeline-labels flex justify-between gap-2.5" aria-hidden="true"><span>{exhibits[0].year}</span><span>{exhibits[last].year}</span></div>
          <div className="timeline-buttons flex justify-between gap-2.5">
            <button type="button" aria-disabled={index === 0} onClick={() => setIndex(Math.max(0, index - 1))}>Précédent</button>
            <button type="button" aria-disabled={index === last} onClick={() => setIndex(Math.min(last, index + 1))}>Suivant</button>
          </div>
          <div className="stop-list mt-4 flex flex-wrap gap-2" role="group" aria-label="Escales de la frise">
            {exhibits.map((exhibit, stop) => <button key={exhibit.id} type="button" aria-label={exhibit.year + ' — ' + exhibit.title}
              aria-pressed={stop === index} onClick={() => setIndex(stop)}>{exhibit.year}</button>)}
          </div>
        </div>
        <div className="timeline-preview" style={{ '--tone': current.tone }}>
          <div key={current.id} className="scene" role="status" aria-atomic="true"><p className="eyebrow">{current.year} · {labels[current.kind]}</p>
            <h3>{current.title}</h3><p>{current.summary}</p>
          </div>
          <button type="button" className="primary" onClick={event => onOpen(current, event.currentTarget)}>Ouvrir la fiche</button>
        </div>
      </div>
    </div>
  </section>;
}

function VisitDialog({ visit, exhibits, modalRef, onClose, onGo, onJump }) {
  const titleRef = useRef(null);
  const exhibit = visit && exhibits[visit.index];
  useEffect(() => {
    if (!visit) return;
    if (!modalRef.current.open) modalRef.current.showModal();
    titleRef.current.focus({ preventScroll: true });
  }, [visit, modalRef]);
  return <dialog ref={modalRef} aria-labelledby="exhibit-title" onClose={onClose}>
    {exhibit && <>
      <form className="close" method="dialog"><button>Fermer</button></form>
      <div className="scene" key={exhibit.id}>
        <p className="eyebrow">{exhibit.year} · {labels[exhibit.kind]}</p>
        <h2 id="exhibit-title" tabIndex="-1" ref={titleRef}>{exhibit.title}</h2>
        <p id="exhibit-body">{exhibit.body}</p>
        {exhibit.impact && <section id="exhibit-context"><h3>Ce que cette réussite a changé</h3><p>{exhibit.impact}</p></section>}
        {exhibit.link && <a id="exhibit-link" href={exhibit.link[1]} onClick={event => {
          if (exhibit.link[1].startsWith('#')) { event.preventDefault(); onJump(exhibit.link[1]); }
        }}>{exhibit.link[0]}</a>}
      </div>
      {visit.guided && <div id="tour-actions">
        <button type="button" disabled={visit.index === 0} onClick={() => onGo(visit.index - 1)}>Précédent</button>
        <span aria-live="polite">{visit.index + 1} / {exhibits.length}</span>
        <button type="button" className="primary" onClick={() => visit.index === exhibits.length - 1 ? modalRef.current.close() : onGo(visit.index + 1)}>
          {visit.index === exhibits.length - 1 ? 'Terminer' : 'Suivant'}
        </button>
      </div>}
    </>}
  </dialog>;
}

function App() {
  const [exhibits, setExhibits] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [visit, setVisit] = useState(null);
  const [passport, setPassport] = useState(() => {
    const saved = readStorage(passportKey, {});
    return { visited: Array.isArray(saved?.visited) ? saved.visited : [], investigation: saved?.investigation === true };
  });
  const modalRef = useRef(null);
  const opener = useRef(null);
  const destination = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    api('exhibits', { signal: controller.signal }).then(setExhibits).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => { saveStorage(passportKey, passport); }, [passport]);

  function go(index, guided) {
    const id = exhibits[index].id;
    setPassport(previous => previous.visited.includes(id) ? previous : { ...previous, visited: [...previous.visited, id] });
    setVisit({ index, guided });
  }
  function open(exhibit, button) {
    opener.current = button;
    go(exhibits.indexOf(exhibit), false);
  }
  function close() {
    setVisit(null);
    if (destination.current) {
      const hash = destination.current;
      destination.current = null;
      const section = document.querySelector(hash);
      window.history.pushState(null, '', hash);
      section?.focus({ preventScroll: true });
      section?.scrollIntoView();
    } else {
      opener.current?.focus({ preventScroll: true });
    }
  }
  const visitedCount = exhibits?.filter(exhibit => passport.visited.includes(exhibit.id)).length ?? 0;
  return <>
    <a className="skip" href="#main">Aller au contenu</a>
    <header className="bar">
      <a className="brand" href="#main"><span aria-hidden="true">✳</span> HORIZON <strong>2046</strong></a>
      <nav aria-label="Navigation principale"><a href="#chronologie">Frise</a><a href="#collections">Collections</a><a href="#maquette">Maquette 3D</a><a href="#ateliers">Ateliers</a><a href="#enquete">Enquête</a></nav>
      <div className="header-actions flex flex-wrap gap-2"><ThemeToggle /><button type="button" disabled={!exhibits?.length} onClick={event => { opener.current = event.currentTarget; go(0, true); }}>Visite guidée</button></div>
    </header>
    <main id="main" tabIndex="-1">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-sky" aria-hidden="true"></div>
        <div className="wrap"><p className="eyebrow">Nuit de l’Info 2026 · Musée numérique</p>
          <h1 id="hero-title">Les réussites<br />de l’<em>humanité.</em></h1>
          <p className="lede">Vous revenez de 2046 avec des fragments d’archives. Traversez quarante ans de découvertes, puis prenez part à un futur possible.</p>
          <div className="hero-actions flex flex-wrap items-center gap-2.5 min-[381px]:gap-3.5"><a href="#chronologie" className="primary">Parcourir le temps</a><a href="#maquette" className="outline-link">Imaginer en 3D</a></div>
        </div>
        <p className="image-credit"><a href="https://esawebb.org/images/weic2205a/">Nébuleuse de la Carène</a> · NASA, ESA, CSA, STScI</p>
      </section>
      {exhibits?.length ? <>
        <section className="passport wrap" aria-labelledby="passport-title">
          <div><p className="eyebrow">Votre parcours</p><h2 id="passport-title">Passeport de visite</h2></div>
          <div><label htmlFor="passport-progress">{visitedCount} / {exhibits.length} salles visitées</label><progress id="passport-progress" value={visitedCount} max={exhibits.length} /></div>
          <a href="#enquete">{passport.investigation ? 'Enquête terminée' : 'Enquête à découvrir'}</a>
        </section>
        <Timeline exhibits={exhibits} onOpen={open} />
        <Catalogue exhibits={exhibits} visited={passport.visited} onOpen={open} />
      </> : <section className="wrap section" id="chronologie">
        <span id="collections"></span>
        <p role="status">{error ? 'Les archives ne répondent pas.' : 'Chargement des archives…'}</p>
        {error && <button type="button" onClick={() => { setError(false); setAttempt(value => value + 1); }}>Réessayer</button>}
      </section>}
      <section className="workshops" id="ateliers"><div className="wrap section">
        <p className="eyebrow">Défis historiques</p><h2>À vous d’expérimenter</h2>
        <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] items-start gap-4"><Expedition /><Surf /></div>
      </div></section>
      <CoastLab />
      <Investigation onComplete={() => setPassport(previous => ({ ...previous, investigation: true }))} />
    </main>
    <footer className="wrap bar footer"><span>Horizon 2046</span><span>La Nuit de l’Info · 20e édition</span></footer>
    <VisitDialog visit={visit} exhibits={exhibits} modalRef={modalRef} onClose={close}
      onGo={index => go(index, true)} onJump={hash => { destination.current = hash; modalRef.current.close(); }} />
  </>;
}

createRoot(document.getElementById('root')).render(<App />);

