import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { labels } from './museum/art.js';
import { MuseumLink, ExhibitLink } from './museum/Links.jsx';
import { MuseumMap } from './museum/MuseumMap.jsx';
import { TimeWarp } from './museum/TimeWarp.jsx';
import { Chronicle, FutureLabs, JourneyRail, MuseumGalleries, scrollToSection, useReveal } from './museum/Journey.jsx';

// The 2018 and 2020 workshops are optional commemorative archives. Set to
// false to remove them from the journey without affecting anything else.
const SHOW_ARCHIVES = true;
const archiveAnchors = ['ateliers', 'namib', 'surf'];
import { ExhibitSources, ExhibitView, MuseumRoom, TimeJourney } from './museum/Exhibitions.jsx';
import { useMuseumNavigation } from './museum/useMuseumNavigation.js';
import '../styles.css';
import './museum/museum.css';
import './museum/cinematic.css';
import './passport/passport.css';
import { LegacyPassport } from './passport/LegacyPassport.jsx';
import { restorePassport } from './passport/summary.js';
import { EntranceDepth } from './museum/EntranceDepth.jsx';
import { useAccount } from './account/useAccount.js';
import { hasProgress, ownerKey } from './account/accountProgress.js';
import { AccountButton, AccountPage } from './account/AccountPage.jsx';
import { routeHref } from './museum/navigation.js';
import './account/account.css';
import './museum/timetravel.css';
import './museum/journey.css';
import './theme/refine.css';
import './theme/art-direction.css';
import './museum/museum-plan.css';
import { LocaleProvider, useLocale } from './i18n/LocaleProvider.jsx';
import { localizeExhibit } from './i18n/science.js';
import { useCrossing } from './eurotunnel/useCrossing.js';
import { CrossingPanel } from './eurotunnel/CrossingPanel.jsx';
import { useOffline } from './eurotunnel/offline/useOffline.js';
import { useConnectivity } from './eurotunnel/connectivity/useConnectivity.js';
import { ChronoExpress } from './eurotunnel/game/ChronoExpress.jsx';

const filters = [['all', 'Toutes les salles', 'All rooms'], ['archive', 'Archives', 'Archives'], ['challenge', 'Défis', 'Challenges'], ['fiction', 'Fictions', 'Fiction']];
const englishKinds = { archive: 'Documented archive', challenge: 'Historical challenge', fiction: 'Speculative fiction' };
const passportKey = 'horizon2046-passport';

const Catalogue = memo(function Catalogue({ exhibits, visited, navigate }) {
  const { locale, t, formatNumber } = useLocale();
  const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(locale);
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
    <header className="museum-heading"><p className="eyebrow">{t('Index des expositions', 'Exhibition index')}</p><h1>Catalogue</h1></header>
    <div className="collection-tools">
      <div className="filters" role="group" aria-label={t('Filtrer les collections', 'Filter the collections')}>
        {filters.map(([id, fr, en]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{t(fr, en)}</button>)}
      </div>
      <div className="search"><label htmlFor="catalogue-search">{t('Rechercher', 'Search')}</label>
        <div className="search-field">
          <input ref={searchRef} id="catalogue-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Un thème, une date, un mot…', 'A topic, date or keyword…')} />
          {query && <button type="button" onClick={clearSearch} aria-label={t('Effacer la recherche', 'Clear search')}>{t('Effacer', 'Clear')}</button>}
        </div>
      </div>
    </div>
    <p className="catalogue-count muted" role="status">{formatNumber(visible.length)} {visible.length === 1 ? t('fiche', 'entry') : t('fiches', 'entries')}</p>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-4">{visible.map(exhibit => <article className="card flex flex-col" key={exhibit.id}>
      <div className="card-art" style={{ '--tone': exhibit.tone }}><span aria-hidden="true">{exhibit.year}</span>{visited.includes(exhibit.id) && <span className="visited">{t('Visitée', 'Visited')}</span>}</div>
      <div className="card-content flex flex-1 flex-col items-start p-5"><p className="eyebrow">{exhibit.year} · {t(labels[exhibit.kind], englishKinds[exhibit.kind])} · {exhibit.topic}</p>
        <h3>{exhibit.title}</h3><p>{exhibit.summary}</p>
        <ExhibitLink className="catalogue-exhibit" exhibit={exhibit} back={{ page: 'catalogue' }} navigate={navigate}
          aria-label={t('Entrer dans l’exposition : ', 'Enter exhibition: ') + exhibit.title}>{t('Entrer dans l’exposition', 'Enter exhibition')}</ExhibitLink>
      </div>
    </article>)}</div>
    {!visible.length && <div className="empty-state">
      <p>{t('Aucune fiche ne correspond à ces critères.', 'No entries match these criteria.')}</p>
      <button type="button" onClick={() => { setFilter('all'); clearSearch(); }}>{t('Voir toutes les fiches', 'Show all entries')}</button>
    </div>}
  </section>;
});

function VisitDialog({ visit, exhibits, modalRef, onClose, onGo, onJump }) {
  const { t } = useLocale();
  const titleRef = useRef(null);
  const exhibit = visit && exhibits[visit.index];
  useEffect(() => {
    if (!visit) return;
    if (!modalRef.current.open) modalRef.current.showModal();
    titleRef.current.focus({ preventScroll: true });
  }, [visit, modalRef]);
  return <dialog ref={modalRef} aria-labelledby="exhibit-title" onClose={onClose}>
    {exhibit && <>
      <form className="close" method="dialog"><button>{t('Fermer', 'Close')}</button></form>
      <div className="scene" key={exhibit.id}>
        <p className="eyebrow">{exhibit.year} · {t(labels[exhibit.kind], englishKinds[exhibit.kind])}</p>
        <h2 id="exhibit-title" tabIndex="-1" ref={titleRef}>{exhibit.title}</h2>
        <p id="exhibit-body">{exhibit.body}</p>
        <ExhibitSources sources={exhibit.sources} />
        {exhibit.impact && <section id="exhibit-context"><h3>{t('Ce que cette réussite a changé', 'What this achievement changed')}</h3><p>{exhibit.impact}</p></section>}
        {exhibit.link && <a id="exhibit-link" href={exhibit.link[1]} onClick={event => {
          if (exhibit.link[1].startsWith('#')) { event.preventDefault(); onJump(exhibit.link[1]); }
        }}>{exhibit.link[0]}</a>}
      </div>
      {visit.guided && <div id="tour-actions">
        <button type="button" disabled={visit.index === 0} onClick={() => onGo(visit.index - 1)}>{t('Précédent', 'Previous')}</button>
        <span aria-live="polite">{visit.index + 1} / {exhibits.length}</span>
        <button type="button" className="primary" onClick={() => visit.index === exhibits.length - 1 ? modalRef.current.close() : onGo(visit.index + 1)}>
          {visit.index === exhibits.length - 1 ? t('Terminer', 'Finish') : t('Suivant', 'Next')}
        </button>
      </div>}
    </>}
  </dialog>;
}

function App({ crossing }) {
  const { locale, preference, setPreference, overridden, t } = useLocale();
  const offline = useOffline();
  const network = useConnectivity();
  const [gameOpen, setGameOpen] = useState(false);
  const gameTrigger = useRef(null);
  const gamePausedJourney = useRef(false);
  function openGame(event) {
    gameTrigger.current = event.currentTarget;
    if (crossing.state.status === 'running' && crossing.view.stage === 'family') {
      gamePausedJourney.current = true;
      crossing.dispatch({ type: 'pause', now: Date.now() });
    }
    setGameOpen(true);
  }
  function closeGame(options) {
    setGameOpen(false);
    if (gamePausedJourney.current) {
      gamePausedJourney.current = false;
      crossing.dispatch({ type: 'resume', now: Date.now() });
    }
    if (options?.restoreFocus !== false) requestAnimationFrame(() => gameTrigger.current?.focus());
  }
  const [hideStoredProgress] = useState(() => Boolean(readStorage(ownerKey, null)));
  const progressWritePermission = useRef(() => !hideStoredProgress);
  const mission = useMission(hideStoredProgress, progressWritePermission);
  const exhibitsRef = useRef([]);
  const yearOf = useCallback(route => (route.page === 'exhibit' || (route.page === 'timeline' && route.id))
    ? exhibitsRef.current.find(exhibit => exhibit.id === route.id)?.year ?? null : null, []);
  const { route, navigate, lastVisit, journey } = useMuseumNavigation(yearOf);
  const atHome = route.page === 'home';
  const guidedCase = mission.active && mission.state.device;
  const selectObservation = evidence => mission.dispatch({ type: 'observe', evidence });
  const [catalogue, setCatalogue] = useState({ status: 'loading', items: [], source: null });
  const exhibits = useMemo(() => catalogue.items.map(exhibit => localizeExhibit(exhibit, locale)), [catalogue.items, locale]);
  exhibitsRef.current = exhibits;
  const [attempt, setAttempt] = useState(0);
  const [visit, setVisit] = useState(null);
  const [passport, setPassport] = useState(() => restorePassport(hideStoredProgress ? {} : readStorage(passportKey, {})));
  const accountPages = ['connexion', 'inscription', 'compte'];
  const returnTo = useRef('/');
  useEffect(() => { if (!accountPages.includes(route.page)) returnTo.current = routeHref(route); }, [route]);
  const progress = useMemo(() => ({ passport, mission: mission.state }), [passport, mission.state]);
  const account = useAccount(progress, value => {
    mission.deactivate();
    setPassport(restorePassport(value.passport ?? {}));
    mission.dispatch({ type: 'restore', value: value.mission });
  });
  progressWritePermission.current = account.canPersistProgress;
  const visitor = account.status === 'member' ? account.user.displayName : null;
  const [openRoom, setOpenRoom] = useState(null);
  const [archivesOpen, setArchivesOpen] = useState(false);
  const recordVisit = useCallback(id => setPassport(previous => previous.visited.includes(id) ? previous : { ...previous, visited: [...previous.visited, id] }), []);
  function enterRoom(id) {
    setOpenRoom(id);
    requestAnimationFrame(() => scrollToSection(id ? 'gallery-room-panel' : 'salles'));
  }
  function openArchive(id) {
    setArchivesOpen(true);
    requestAnimationFrame(() => scrollToSection(id));
  }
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
  useEffect(() => {
    if (progressWritePermission.current()) saveStorage(passportKey, passport);
  }, [passport]);

  useEffect(() => {
    if (route.page !== 'exhibit' || !exhibits.some(exhibit => exhibit.id === route.id)) return;
    setPassport(previous => previous.visited.includes(route.id) ? previous : { ...previous, visited: [...previous.visited, route.id] });
  }, [exhibits, route.id, route.page]);

  function go(index, guided, items = exhibits) {
    const id = items[index].id;
    setPassport(previous => previous.visited.includes(id) ? previous : { ...previous, visited: [...previous.visited, id] });
    setVisit({ index, guided, items });
  }
  function close() {
    setVisit(null);
    if (destination.current) {
      const hash = destination.current;
      destination.current = null;
      navigate('/' + hash);
    } else {
      opener.current?.focus({ preventScroll: true });
    }
  }
  function retryCatalogue() {
    if (account.status === 'unavailable') account.retry();
    setCatalogue(previous => ({ ...previous, status: 'loading' }));
    setAttempt(previous => previous + 1);
  }

  useReveal(exhibits.length + ':' + openRoom + ':' + route.page);
  const visitedCount = exhibits.filter(exhibit => passport.visited.includes(exhibit.id)).length;
  const missionLabel = mission.progress.completed.length === stages.length ? t('Revoir la mission', 'Review the mission') :
    mission.progress.completed.length ? t('Reprendre la mission', 'Resume the mission') : t('Commencer la mission', 'Start the mission');
  const passportView = <section className="passport wrap" aria-labelledby="passport-title">
    <div><p className="eyebrow">{visitor ? t('Le parcours de ', 'Museum journey of ') + visitor : t('Votre parcours', 'Your journey')}</p><h2 id="passport-title">{t('Passeport de visite', 'Visitor passport')}</h2>
      {account.status === 'guest' && <p className="passport-account">{t('Visite enregistrée sur cet appareil.', 'Your visit is saved on this device.')}{' '}<MuseumLink route={{ page: 'inscription' }} navigate={navigate}>{t('Créer un compte', 'Create an account')}</MuseumLink>{' '}{t('pour la retrouver partout.', 'to access it anywhere.')}</p>}
      {visitor && account.sync === 'saved' && <p className="passport-account">{t('Synchronisé avec votre compte.', 'Synced with your account.')}</p>}</div>
    <div><label htmlFor="passport-progress">{visitedCount} / {exhibits.length} {t('expositions visitées', 'exhibitions visited')}</label>
      <progress id="passport-progress" value={visitedCount} max={exhibits.length || 1} /></div>
    <MuseumLink route={{ page: 'passport' }} navigate={navigate}>{t('Ouvrir mon passeport', 'Open my passport')}</MuseumLink>
    <div className="passport-mission">
      <p><strong>{mission.progress.completed.length} / {stages.length}</strong> {t('activités de mission accomplies', 'mission activities completed')}</p>
      <p><strong>{mission.progress.decisions.length}</strong> {t('décisions enregistrées', 'decisions recorded')}</p>
    </div>
  </section>;
  const archiveStatus = <section className="wrap section" id="chronologie" tabIndex="-1">
    <span id="collections"></span>
    {catalogue.status === 'ready' ? <>
      <h2>Collections</h2><p role="status">{t('Aucune archive à afficher pour le moment.', 'There are no archives to display right now.')}</p>
      <button type="button" onClick={retryCatalogue}>{t('Actualiser les archives', 'Refresh the archives')}</button>
    </> : <>
      <p role="status">{catalogue.status === 'error'
        ? t('Les archives et la démonstration ne sont pas disponibles.', 'The archives and local demonstration are unavailable.') : t('Chargement des archives…', 'Loading archives…')}</p>
      {catalogue.status === 'error' && <button type="button" onClick={retryCatalogue}>{t('Réessayer', 'Try again')}</button>}
    </>}
  </section>;

  return <>
    <a className="skip" href="#main" onClick={event => {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }}>{t('Aller au contenu', 'Skip to content')}</a>
    <header className="bar museum-bar">
      <MuseumLink className="brand" route={{ page: 'home' }} navigate={navigate}><span aria-hidden="true">✳</span> HORIZON <strong>2046</strong></MuseumLink>
      <nav aria-label={t('Navigation principale', 'Main navigation')}>{[
        ['timeline', t('Traversée', 'Timeline')], ['map', <>{t('Plan', 'Map')}<span className="nav-extra">{t(' du musée', ' of the museum')}</span></>], ['catalogue', t('Catalogue', 'Catalogue')], ['passport', t('Passeport', 'Passport')],
      ].map(([page, name]) => <MuseumLink key={page} route={{ page }} navigate={navigate} aria-current={route.page === page ? 'page' : undefined}
        data-progress={page === 'passport' && exhibits.length ? visitedCount + '/' + exhibits.length : undefined}
        aria-description={page === 'passport' && exhibits.length ? t(`${visitedCount} expositions visitées sur ${exhibits.length}`, `${visitedCount} of ${exhibits.length} exhibitions visited`) : undefined}>{name}</MuseumLink>)}</nav>
      <div className="header-actions flex flex-wrap gap-2"><ThemeToggle override={crossing.view.theme} locale={locale} />
        <label>{t('Langue', 'Language')}{' '}<select value={preference} onChange={event => setPreference(event.target.value)}
          aria-describedby={overridden ? 'journey-language' : undefined}>
          <option value="fr" lang="fr">Français</option><option value="en" lang="en">English</option>
        </select></label>
        {overridden && <small id="journey-language">{t('La traversée impose temporairement la langue de l’interface.', 'The crossing temporarily sets the interface language.')}</small>}
        <AccountButton account={account} navigate={navigate} active={accountPages.includes(route.page)} /><button type="button" disabled={!exhibits.length}
        onClick={event => { opener.current = event.currentTarget; go(0, true); }}>{t('Visite guidée', 'Guided tour')}</button></div>
    </header>
    <main id="main" tabIndex="-1">
      <CrossingPanel crossing={crossing} offline={offline} network={network} onGame={openGame} />
      {gameOpen && <ChronoExpress exhibits={exhibits} locale={locale} onClose={closeGame} navigate={navigate} />}
      {catalogue.source === 'offline' && <aside className="wrap museum-notice">
        <p role="status"><strong>{t('Archives locales.', 'Local archives.')}</strong>{' '}{t('Les archives affichées proviennent du musée embarqué.', 'The exhibits shown come from the onboard museum.')}</p>
        <button type="button" onClick={retryCatalogue} disabled={catalogue.status === 'loading'}>
          {catalogue.status === 'loading' ? t('Connexion en cours…', 'Connecting…') : t('Réessayer la connexion', 'Retry connection')}
        </button>
        {catalogue.status === 'error' && <p role="status">{t('Les archives en ligne restent indisponibles.', 'The online archives are still unavailable.')}</p>}
      </aside>}
      <div id="museum-view" tabIndex="-1">
        {route.page === 'map' && <MuseumMap roomId={route.id} navigate={navigate} exhibits={exhibits} visited={passport.visited} />}
        {route.page === 'room' && <MuseumRoom route={route} navigate={navigate} exhibits={exhibits} visited={passport.visited} />}
        {route.page === 'timeline' && (exhibits.length ? <TimeJourney route={route} navigate={navigate} exhibits={exhibits} /> : archiveStatus)}
        {exhibits.length > 0 && <div hidden={route.page !== 'catalogue'}><Catalogue exhibits={exhibits} visited={passport.visited} navigate={navigate} /></div>}
        {route.page === 'catalogue' && !exhibits.length && archiveStatus}
        {route.page === 'exhibit' && (catalogue.status === 'ready' || exhibits.length ? <ExhibitView route={route} navigate={navigate} exhibits={exhibits} /> : archiveStatus)}
        {accountPages.includes(route.page) && <AccountPage account={account} page={route.page} navigate={navigate}
          hasJourney={account.guestJourney && hasProgress(progress)} onDone={() => navigate(returnTo.current)} />}
        {route.page === 'passport' && <LegacyPassport visitor={visitor} exhibits={exhibits} passport={passport} mission={mission.state} catalogueReady={catalogue.status === 'ready'} navigate={navigate} onMission={() => {
          navigate('/#' + mission.state.stage);
          mission.visit(mission.state.stage);
        }} onStandalone={() => {
          mission.exit('enquete');
          navigate('/#enquete');
        }} />}
        <div hidden={!atHome}>
          <section className="hero museum-entrance" id="entree" aria-labelledby="hero-title">
            <EntranceDepth navigate={navigate} exhibits={exhibits} />
            <div className="wrap"><p className="eyebrow">{t('Musée des réussites humaines · 2006–2046', 'Museum of human achievements · 2006–2046')}</p>
              {visitor && <p className="hero-welcome">{t('Bon retour,', 'Welcome back,')} <strong>{visitor}</strong>. {mission.progress.completed.length || passport.visited.length
                ? t('Votre visite reprend là où vous l’aviez laissée.', 'Pick up where you left off.') : t('Votre carnet de visiteur est prêt.', 'Your visitor log is ready.')}</p>}
              <h1 id="hero-title" tabIndex="-1">{t('De retour', 'Back')}<br />{t('du ', 'from the ')}<em>{t('futur.', 'future.')}</em></h1>
              <p className="lede">{t('Vos souvenirs de 2046 s’effacent. Retraversez quarante ans de réussites humaines, expérimentez les inventions du futur et décidez de ce que l’atlas publiera.', 'Your memories of 2046 are fading. Revisit forty years of human achievement, try out inventions of the future and decide what the atlas should publish.')}</p>
              <div className="hero-actions flex flex-wrap items-center gap-3">
                <button type="button" className="hero-mission" onClick={() => mission.visit(mission.state.stage)}>{missionLabel}</button>
                <span className="hero-hint">{t('ou franchissez le portail pour entrer dans le musée et ses six salles', 'or step through the portal to explore the museum’s six rooms')}</span>
              </div>
            </div>
            <p className="image-credit"><a href="https://esawebb.org/images/weic2205a/">{t('Nébuleuse de la Carène', 'Carina Nebula')}</a> · NASA, ESA, CSA, and STScI</p>
          </section>
          {lastVisit && <div className="wrap museum-entry-links">
            <MuseumLink href={lastVisit} navigate={navigate}>{t('Reprendre ma visite', 'Resume my visit')}</MuseumLink>
          </div>}
          {atHome && !exhibits.length && archiveStatus}
          {exhibits.length > 0 && <>
            <Chronicle exhibits={exhibits} visited={passport.visited} onVisit={recordVisit} navigate={navigate} onOpenArchive={openArchive} archives={SHOW_ARCHIVES} />
            <MuseumGalleries exhibits={exhibits} visited={passport.visited} selected={openRoom} onSelect={enterRoom} onVisit={recordVisit} navigate={navigate} archives={SHOW_ARCHIVES} />
            <FutureLabs exhibits={exhibits} visited={passport.visited} onVisit={recordVisit} navigate={navigate} />
          </>}
      {mission.active && <MissionNavigation mission={mission} />}
      {SHOW_ARCHIVES && <section className="workshops archives" id="ateliers" tabIndex="-1" aria-labelledby="archives-title"><div className="wrap section">
        <div className="archives-head">
          <div><p className="eyebrow">{t('Facultatif · 20 ans de Nuit de l’Info', 'Optional · 20 years of Nuit de l’Info')}</p><h2 id="archives-title">{t('Archives interactives', 'Interactive archives')}</h2>
            <p>{t('Deux sujets d’éditions passées, réinterprétés comme ateliers pédagogiques.', 'Two topics from past editions, adapted into educational workshops.')}{' '}<strong>{t('2018 · Seul dans le Namib', '2018 · Alone in the Namib')}</strong>{t(' : décider avec des informations datées, loin de tout réseau.', ': make decisions using dated information with no network available.')}{' '}<strong>2020 · Surfrider</strong>{t(' : suivre l’exposition des surfeurs aux eaux littorales et faire remonter des observations utiles. Ce ne sont ni des soumissions officielles ni l’origine réelle des inventions du futur.', ': track surfers’ exposure to coastal waters and record useful observations. These are educational adaptations of past challenges. The future inventions are fictional.')}</p></div>
          {!(mission.active || archiveAnchors.includes(route.anchor)) && <button type="button" aria-expanded={archivesOpen} aria-controls="archives-content"
            onClick={() => setArchivesOpen(open => !open)}>{archivesOpen ? t('Refermer les archives', 'Close the archives') : t('Ouvrir les ateliers 2018 et 2020', 'Open the 2018 and 2020 workshops')}</button>}
        </div>
        <div id="archives-content" hidden={!(archivesOpen || mission.active || archiveAnchors.includes(route.anchor))} className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] items-start gap-4"><Expedition>{mission.active && <NamibMission decision={mission.state.namibDecision}
            hasCase={Boolean(mission.state.checkpoint)} onDecide={choice => mission.dispatch({ type: 'decide', choice })} onContinue={() => mission.visit('surf')} />}</Expedition>
          <Surf onSelectObservation={mission.active && mission.state.namibDecision ? selectObservation : undefined}
            selectedObservation={mission.state.observation}>
            {mission.active && mission.state.namibDecision && <SurfMission selected={mission.state.observation} hasCase={Boolean(mission.state.checkpoint)}
              onSelect={selectObservation} onContinue={() => mission.visit('oceanguard')} />}
          </Surf></div>
      </div></section>}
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
        onComplete={standalone => setPassport(previous => ({ ...previous, standalone }))} />
          <section className="journey-chapter heritage" id="heritage" tabIndex="-1" aria-label={t('L’Héritage 2046', 'The 2046 Legacy')}>
            <div className="wrap chapter-heading" data-reveal>
              <p className="eyebrow">{t('Épilogue · L’Héritage 2046', 'Epilogue · The 2046 Legacy')}</p>
              <h2>{t('Nous sommes en 2026. Et si ce futur commençait avec vous ?', 'It is 2026. What if this future started with you?')}</h2>
            </div>
            {atHome && passportView}
          </section>
        </div>
      </div>
    </main>
    <footer className="wrap bar footer"><span>Horizon 2046</span><span>{t('La Nuit de l’Info · 20e édition', 'La Nuit de l’Info · 20th edition')}</span></footer>
    <TimeWarp journey={journey} />
    <JourneyRail active={atHome && exhibits.length > 0} />
    <VisitDialog visit={visit} exhibits={visit?.items.map(item => exhibits.find(exhibit => exhibit.id === item.id) ?? item) ?? exhibits} modalRef={modalRef} onClose={close}
      onGo={index => go(index, true, visit.items)} onJump={hash => { destination.current = hash; modalRef.current.close(); }} />
  </>;
}

function Horizon() {
  const crossing = useCrossing();
  return <LocaleProvider override={crossing.view.locale}><App crossing={crossing} /></LocaleProvider>;
}

createRoot(document.getElementById('root')).render(<Horizon />);

