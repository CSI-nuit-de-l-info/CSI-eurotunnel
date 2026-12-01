import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readStorage, saveStorage } from '../museum.js';
import { museum } from './data/museum.js';
import { Expedition, Surf } from './Workshops.jsx';
import { Investigation } from './Investigation.jsx';
import { CoastLab } from './CoastLab.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';
import { useMission } from './mission/useMission.js';
import { stages } from './mission/missionState.js';
import { MissionNavigation, NamibMission, SurfMission } from './mission/Mission.jsx';
import { roomKeywords } from './museumRooms.js';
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
    const searchable = normalize([exhibit.year, exhibit.topic, exhibit.title, exhibit.summary, exhibit.body, roomKeywords(exhibit.id)].join(' '));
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
  const [activeId, setActiveId] = useState(exhibits[0].id);
  const index = Math.max(0, exhibits.findIndex(exhibit => exhibit.id === activeId));
  const current = exhibits[index];
  const last = exhibits.length - 1;
  const setIndex = position => setActiveId(exhibits[position].id);
  return <section className="timeline section" id="chronologie" tabIndex="-1">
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
  const mission = useMission();
  const guidedCase = mission.active && mission.state.device;
  const selectObservation = evidence => mission.dispatch({ type: 'observe', evidence });
  const [catalogue, setCatalogue] = useState({ status: 'loading', items: [], source: null });
  const exhibits = catalogue.items;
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
    museum.catalogue({ signal: controller.signal }).then(({ data, source }) => {
      if (!controller.signal.aborted) setCatalogue({ status: 'ready', items: data, source });
    }).catch(() => {
      if (controller.signal.aborted) return;
      setCatalogue(previous => ({ ...previous, status: 'error' }));
    });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => { saveStorage(passportKey, passport); }, [passport]);

  function go(index, guided, items = exhibits) {
    const id = items[index].id;
    setPassport(previous => previous.visited.includes(id) ? previous : { ...previous, visited: [...previous.visited, id] });
    setVisit({ index, guided, items });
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
  function retryCatalogue() {
    setCatalogue(previous => ({ ...previous, status: 'loading' }));
    setAttempt(previous => previous + 1);
  }

  const visitedCount = exhibits.filter(exhibit => passport.visited.includes(exhibit.id)).length;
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
          <h1 id="hero-title" tabIndex="-1">Les réussites<br />de l’<em>humanité.</em></h1>
          <p className="lede">De retour de 2046, vous avez rapporté des fragments de mémoire. Explorez les réussites de l’humanité ou suivez quatre étapes pour décider ce que votre futur atlas publiera.</p>
          <div className="hero-actions flex flex-wrap items-center gap-2.5 min-[381px]:gap-3.5"><button type="button" className="primary" onClick={() => mission.visit(mission.state.stage)}>
            {mission.progress.completed.length === stages.length ? 'Revoir la mission' : mission.progress.completed.length ? 'Reprendre la mission' : 'Commencer la mission'}
          </button><a href="#chronologie" className="outline-link" onClick={event => {
            if (mission.active) { event.preventDefault(); mission.exit('chronologie'); }
          }}>Explorer librement</a></div>
        </div>
        <p className="image-credit"><a href="https://esawebb.org/images/weic2205a/">Nébuleuse de la Carène</a> · NASA, ESA, CSA, STScI</p>
      </section>
      {catalogue.source === 'offline' && <aside className="wrap museum-notice">
        <p role="status"><strong>Démonstration hors ligne.</strong> Les archives affichées proviennent du musée embarqué.</p>
        <button type="button" onClick={retryCatalogue} disabled={catalogue.status === 'loading'}>
          {catalogue.status === 'loading' ? 'Connexion en cours…' : 'Réessayer la connexion'}
        </button>
        {catalogue.status === 'error' && <p role="status">Les archives en ligne restent indisponibles.</p>}
      </aside>}
        <section className="passport wrap" aria-labelledby="passport-title">
          <div><p className="eyebrow">Votre parcours</p><h2 id="passport-title">Passeport de visite</h2></div>
          <div><label htmlFor="passport-progress">{visitedCount} / {exhibits.length} salles visitées</label><progress id="passport-progress" value={visitedCount} max={exhibits.length || 1} /></div>
          <a href="#enquete">{passport.investigation ? 'Enquête terminée' : 'Enquête à découvrir'}</a>
          <div className="passport-mission">
            <p><strong>{mission.progress.completed.length} / {stages.length}</strong> activités de mission accomplies</p>
            <p><strong>{mission.progress.decisions.length}</strong> décision(s) enregistrée(s)</p>
          </div>
        </section>
      {exhibits.length ? <>
        <Timeline exhibits={exhibits} onOpen={open} />
        <Catalogue exhibits={exhibits} visited={passport.visited} onOpen={open} />
      </> : <section className="wrap section" id="chronologie" tabIndex="-1">
        <span id="collections"></span>
        {catalogue.status === 'ready' ? <>
          <h2>Collections</h2><p role="status">Aucune archive à afficher pour le moment.</p>
          <button type="button" onClick={retryCatalogue}>Actualiser les archives</button>
        </> : <>
          <p role="status">{catalogue.status === 'error'
            ? 'Les archives et la démonstration ne sont pas disponibles.' : 'Chargement des archives…'}</p>
          {catalogue.status === 'error' && <button type="button" onClick={retryCatalogue}>Réessayer</button>}
        </>}
      </section>}
      {mission.active && <MissionNavigation mission={mission} />}
      <section className="workshops" id="ateliers"><div className="wrap section">
        <p className="eyebrow">Défis historiques</p><h2>À vous d’expérimenter</h2>
        <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] items-start gap-4"><Expedition>{mission.active && <NamibMission decision={mission.state.namibDecision}
            hasCase={Boolean(mission.state.checkpoint)} onDecide={choice => mission.dispatch({ type: 'decide', choice })} onContinue={() => mission.visit('surf')} />}</Expedition>
          <Surf onSelectObservation={mission.active && mission.state.namibDecision ? selectObservation : undefined}
            selectedObservation={mission.state.observation}>
            {mission.active && mission.state.namibDecision && <SurfMission selected={mission.state.observation} hasCase={Boolean(mission.state.checkpoint)}
              onSelect={selectObservation} onContinue={() => mission.visit('oceanguard')} />}
          </Surf></div>
      </div></section>
      <CoastLab mission={mission.active && mission.state.observation ? {
        selected: mission.state.device,
        onSelect: (evidence, config) => mission.dispatch({ type: 'record-device', evidence, config }),
        onContinue: () => mission.visit('enquete'),
      } : undefined} />
      <Investigation key={guidedCase ? mission.state.namibDecision + ':' + mission.state.observation.id + ':' + JSON.stringify(guidedCase) : 'free'}
        mission={guidedCase ? {
          observation: mission.state.observation, device: guidedCase, namibDecision: mission.state.namibDecision, checkpoint: mission.state.checkpoint,
          onCheckpoint: checkpoint => mission.dispatch({ type: 'save-case', checkpoint }),
          onRestart: () => mission.dispatch({ type: 'restart-case' }),
        } : undefined}
        onComplete={() => setPassport(previous => ({ ...previous, investigation: true }))} />
    </main>
    <footer className="wrap bar footer"><span>Horizon 2046</span><span>La Nuit de l’Info · 20e édition</span></footer>
    <VisitDialog visit={visit} exhibits={visit?.items ?? exhibits} modalRef={modalRef} onClose={close}
      onGo={index => go(index, true, visit.items)} onJump={hash => { destination.current = hash; modalRef.current.close(); }} />
  </>;
}

createRoot(document.getElementById('root')).render(<App />);

