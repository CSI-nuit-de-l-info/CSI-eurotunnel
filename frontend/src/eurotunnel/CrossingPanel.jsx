import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import { archiveMessage, journeyMessage, networkMessage, signalBars, stageLabels } from './communications.js';
import './crossing.css';

const lifetime = 8000;

function SignalTicks({ state }) {
  const bars = signalBars(state);
  return <svg className="channel-ticks" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
    {[0, 1, 2, 3].map(index => <rect key={index} x={index * 5} y={10 - index * 3} width="3.4" height={4 + index * 3} rx="1"
      data-on={index < bars ? 'true' : undefined} />)}
  </svg>;
}

function Waveform({ tone }) {
  // The waveform shape communicates nothing on its own: every notice also states
  // its situation in text. It only sets the "archive transmission" atmosphere.
  const path = tone === 'lost' ? 'M0 12 L18 12 L22 12 L26 12 L44 12 L48 12 L60 12'
    : tone === 'weak' ? 'M0 12 L8 12 L12 7 L16 15 L20 12 L34 12 L38 9 L42 13 L46 12 L60 12'
      : 'M0 12 L6 12 L10 3 L15 20 L20 6 L25 16 L30 9 L35 14 L40 5 L45 18 L50 10 L60 12';
  return <svg className="channel-waveform" viewBox="0 0 60 24" aria-hidden="true" focusable="false">
    <path d={path} pathLength="1" />
  </svg>;
}

const toneFor = message => message.kind === 'journey' ? 'journey'
  : ['OFFLINE', 'FAILED', 'ESSENTIAL_INCOMPLETE'].includes(message.code) ? 'lost'
    : ['DEGRADED', 'RECOVERING'].includes(message.code) ? 'weak' : 'clear';

function Transmission({ message, onDismiss, children }) {
  const { t } = useLocale();
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(onDismiss, lifetime);
    return () => clearTimeout(timeout);
  }, [message, onDismiss]);
  if (!message) return null;
  const tone = toneFor(message);
  const source = message.kind === 'journey'
    ? t('Trajet simulé · fiction', 'Simulated journey · fiction')
    : message.kind === 'archive' ? t('Archives de l’appareil · réel', 'Device archives · real') : t('Réseau réel', 'Actual network');
  return <div className="channel-transmission" data-tone={tone} data-kind={message.kind} key={message.id}>
    <Waveform tone={tone} />
    <div className="channel-transmission__text">
      <small>{t('Communication temporelle', 'Temporal communication')} · {source}</small>
      <strong>{t(...message.title)}</strong>
      <p>{t(...message.body)}</p>
      {children}
    </div>
    <button type="button" className="channel-transmission__close" onClick={onDismiss} aria-label={t('Fermer le message', 'Dismiss message')}>×</button>
  </div>;
}

export function CrossingPanel({ crossing, offline, network, onGame }) {
  const { t } = useLocale();
  const { state, view, dispatch } = crossing;
  const running = state.status === 'running';
  const paused = state.status === 'paused';
  const active = running || paused;
  const open = state.status === 'boarding' || active || state.status === 'completed';
  const connection = String(network.state ?? 'UNKNOWN').toUpperCase();
  const offlineState = String(offline.state ?? 'CHECKING').toUpperCase();
  const ready = offline.ready === true;
  const preparing = offlineState === 'PREPARING';
  const readyLabel = ready
    ? offlineState === 'UPDATE_REQUIRED' ? t('Archives prêtes · mise à jour en attente', 'Archives ready · update waiting')
      : offlineState === 'OPTIONAL_INCOMPLETE' ? t('Archives essentielles prêtes · 3D facultative', 'Essential archives ready · 3D optional')
        : t('Archives essentielles prêtes', 'Essential archives ready')
    : preparing ? t('Préparation des archives…', 'Preparing archives…')
      : offlineState === 'UNSUPPORTED' ? t('Archives hors ligne indisponibles sur ce navigateur', 'Offline archives unavailable in this browser')
        : offlineState === 'CHECKING' ? t('Vérification des archives…', 'Checking archives…')
          : ['FAILED', 'ESSENTIAL_INCOMPLETE'].includes(offlineState) ? t('Archives essentielles incomplètes', 'Essential archives incomplete')
            : t('Archives non préparées', 'Archives not prepared');
  const networkLabel = connection === 'ONLINE' ? t('Connecté', 'Connected')
    : connection === 'OFFLINE' ? t('Hors connexion', 'Offline')
      : connection === 'DEGRADED' ? t('Connexion instable', 'Unstable connection')
        : connection === 'RECOVERING' ? t('Vérification du retour du signal', 'Checking the returning signal')
          : t('Vérification de la connexion', 'Checking connection');

  const [realNotice, setRealNotice] = useState(null);
  const [journeyNotice, setJourneyNotice] = useState(null);
  const [limited, setLimited] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const dismissReal = useCallback(() => setRealNotice(null), []);
  const dismissJourney = useCallback(() => setJourneyNotice(null), []);
  // Wording follows the live readiness while the notice is visible.
  const realMessage = useMemo(() => realNotice?.kind === 'network'
    ? { ...realNotice, ...(networkMessage(realNotice.from, realNotice.code, ready) ?? {}) } : realNotice, [realNotice, ready]);
  const previous = useRef({ connection, stage: view.stage, offlineState });
  const sequence = useRef(0);
  const deferred = useRef(null);
  useEffect(() => {
    const old = previous.current;
    previous.current = { connection, stage: view.stage, offlineState };
    const stamp = message => message && { ...message, id: ++sequence.current };
    // A newer real-world state replaces the obsolete one instead of queueing.
    // Offline wording depends on readiness, so wait until the archive check
    // has an answer (e.g. right after an offline reload).
    let from = old.connection;
    if (deferred.current && offlineState !== 'CHECKING') {
      from = deferred.current;
      deferred.current = null;
    }
    const checking = offlineState === 'CHECKING' && connection === 'OFFLINE' && from !== 'OFFLINE';
    if (checking) deferred.current = from;
    const network = checking ? null : networkMessage(from, connection, ready);
    const real = network ? { ...network, from } : archiveMessage(old.offlineState, offlineState);
    if (real) setRealNotice(stamp(real));
    if (old.stage !== view.stage) {
      const message = journeyMessage(view.stage);
      if (message) setJourneyNotice(stamp(message));
    }
  }, [connection, view.stage, offlineState, ready]);

  // Expose the simulated stage to the document so turbulence can move the
  // whole screen once (CSS, reduced-motion aware) without blocking input.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (active) root.dataset.crossingStage = view.stage;
    else delete root.dataset.crossingStage;
    return () => { delete root.dataset.crossingStage; };
  }, [active, view.stage]);
  useEffect(() => { if (!active) setConfirmExit(false); }, [active]);

  const start = (mode, leg = 'outbound') => dispatch({
    type: 'start', mode, leg, id: crypto.randomUUID(), now: Date.now(), limited: !ready,
  });
  const board = () => {
    setLimited(false);
    dispatch({ type: 'board' });
  };
  const exit = () => {
    setConfirmExit(false);
    dispatch({ type: 'exit' });
  };
  const familyOpen = view.stage === 'family' && active && !state.familyDismissed;

  return <section className="channel-shell wrap" aria-label={t('Traversée sous la Manche', 'Channel Tunnel crossing')}>
    <div className="channel-toolbar">
      {!open && <button type="button" className="channel-entry" onClick={board}>
        {t('Traversée sous la Manche', 'Channel Tunnel crossing')}
      </button>}
      {connection === 'OFFLINE'
        ? <button type="button" className="primary channel-game-offline" onClick={onGame}>
          {t('Jouer à Chrono Express', 'Play Chrono Express')}<span className="channel-game-offline__tag">{t('hors ligne', 'offline')}</span>
        </button>
        : <button type="button" onClick={onGame}>Chrono Express</button>}
      <p className="channel-status" data-network={connection} data-archives={offlineState}>
        <span className="channel-chip"><SignalTicks state={connection} /><span className="channel-chip__label">{t('Réseau réel', 'Actual network')}</span> {networkLabel}</span>
        <span className="channel-chip"><span aria-hidden="true" className="channel-chip__dot" data-ready={ready ? 'true' : undefined} /><span className="channel-chip__label">{t('Hors ligne', 'Offline')}</span> {readyLabel}</span>
        {active && <span className="channel-chip"><span aria-hidden="true">🚆</span><span className="channel-chip__label">{t('Trajet simulé', 'Simulated journey')}</span> {t(...(stageLabels[view.stage] ?? stageLabels.departure))}{paused ? t(' · en pause', ' · paused') : ''}</span>}
      </p>
    </div>
    {!open && <p className="channel-intro muted">{t('Mode Shuttle : préparez les archives, puis continuez la visite même si la connexion se coupe sous la Manche.', 'Shuttle mode: prepare the archives, then keep visiting even if the connection drops under the Channel.')}</p>}
    {open && <div className="channel-control" data-motion={view.stage === 'turbulence' && active ? 'turbulence' : undefined}>
      <div className="channel-control__head">
        <p className="eyebrow">{t('Traversée sous la Manche · trajet simulé', 'Channel Tunnel crossing · simulated journey')}{state.mode === 'demo' && active ? t(' · démonstration accélérée', ' · accelerated demo') : ''}{state.leg === 'return' && active ? t(' · retour vers la France', ' · return to France') : ''}</p>
        <h2>{state.status === 'boarding' ? t('Archives embarquées', 'Onboard archives')
          : t(...(stageLabels[view.stage] ?? stageLabels.boarding))}</h2>
      </div>
      {active && <div className="channel-route" aria-hidden="true">
        <span>FR</span><span className="channel-route__track"><span style={{ inlineSize: Math.round(view.progress * 100) + '%' }} /></span><span>UK</span>
      </div>}
      {state.status === 'boarding' && <>
        <p>{t('Préparez les ressources du musée pour poursuivre votre visite si la connexion se coupe. Les événements du trajet sont simulés ; l’état du réseau affiché reste réel.', 'Prepare museum resources to continue your visit if the connection drops. Journey events are simulated; the network status shown stays real.')}</p>
        {offline.progress?.total > 0 && preparing && <p className="channel-progress">
          <progress aria-label={t('Préparation des archives', 'Archive preparation')} value={offline.progress.available ?? 0} max={offline.progress.total} />
          <span>{offline.progress.available ?? 0} / {offline.progress.total} {t('ressources', 'resources')}</span>
        </p>}
        {offlineState === 'OPTIONAL_INCOMPLETE' && <p>{t('Les archives essentielles sont prêtes. La scène 3D d’OceanGuard reste facultative.', 'Essential archives are ready. The OceanGuard 3D scene is optional.')}</p>}
        {['FAILED', 'UNSUPPORTED', 'ESSENTIAL_INCOMPLETE'].includes(offlineState) && <p role="alert">{t('Les archives essentielles restent incomplètes. Vous pouvez réessayer ou continuer avec des fonctionnalités limitées.', 'Essential archives are incomplete. Retry or continue with limited functionality.')}</p>}
        <div className="channel-toolbar">
          <button type="button" onClick={preparing ? offline.cancel : offline.prepare} disabled={(ready && !preparing) || offlineState === 'UNSUPPORTED'}>
            {preparing ? t('Annuler la préparation', 'Cancel preparation') : ['FAILED', 'ESSENTIAL_INCOMPLETE'].includes(offlineState) ? t('Réessayer la préparation', 'Retry preparation') : t('Préparer les archives', 'Prepare archives')}
          </button>
          {offlineState === 'OPTIONAL_INCOMPLETE' && !preparing && <button type="button" onClick={offline.prepareOptional}>{t('Préparer la scène 3D', 'Prepare the 3D scene')}</button>}
          {!ready && !limited && <button type="button" onClick={() => setLimited(true)}>{t('Continuer en mode limité', 'Continue in limited mode')}</button>}
          <button type="button" disabled={!ready && !limited} onClick={() => start('normal')}>{t('Démarrer · 35 min', 'Start · 35 min')}</button>
          <button type="button" className="primary" disabled={!ready && !limited} onClick={() => start('demo')}>{t('Démonstration accélérée · 4 min', 'Accelerated demonstration · 4 min')}</button>
        </div>
      </>}
      {active && <div className="channel-toolbar">
        <progress aria-label={t('Progression du trajet simulé', 'Simulated journey progress')} value={view.progress} max="1" />
        {state.limited && !ready && <span>{t('Mode limité · archives incomplètes', 'Limited mode · archives incomplete')}</span>}
        <button type="button" onClick={() => dispatch({ type: running ? 'pause' : 'resume', now: Date.now() })}>
          {running ? t('Pause', 'Pause') : t('Reprendre', 'Resume')}
        </button>
      </div>}
      {familyOpen && <div className="channel-toolbar channel-family">
        <p>{t('Pause en famille : reconstituez les fragments du temps !', 'Family break: rebuild the fragments of time!')}</p>
        <button type="button" className="primary" onClick={onGame}>{t('Jouer à Chrono Express', 'Play Chrono Express')}</button>
        <button type="button" onClick={() => dispatch({ type: 'dismiss-family' })}>{t('Continuer la visite', 'Continue exploring')}</button>
      </div>}
      {state.status === 'completed' && <div className="channel-toolbar">
        {state.mode === 'normal' && state.leg === 'outbound' && <button type="button" onClick={() => start('normal', 'return')}>{t('Simuler le retour côté français', 'Simulate the French-side return')}</button>}
        <button type="button" onClick={board}>{t('Recommencer', 'Restart')}</button>
      </div>}
      {confirmExit ? <div className="channel-toolbar" role="group" aria-label={t('Confirmer la sortie', 'Confirm leaving')}>
        <span>{t('Quitter la traversée ? Votre visite et votre progression sont conservées.', 'Leave the crossing? Your visit and progress are kept.')}</span>
        <button type="button" onClick={exit}>{t('Oui, quitter', 'Yes, leave')}</button>
        <button type="button" onClick={() => setConfirmExit(false)}>{t('Continuer la traversée', 'Keep crossing')}</button>
      </div> : <button type="button" onClick={() => active ? setConfirmExit(true) : exit()}>{t('Quitter la traversée', 'Leave crossing')}</button>}
    </div>}
    {offline.updateAvailable && <p>{t('Une mise à jour est prête. Rouvrez le musée une fois votre visite terminée.', 'An update is ready. Reopen the museum once your visit is finished.')}</p>}
    <div className="channel-transmissions" role="status" aria-live="polite" aria-atomic="false">
      <Transmission message={realMessage} onDismiss={dismissReal}>
        {realNotice?.code === 'OFFLINE' && connection === 'OFFLINE' && <span className="channel-offline-game">
          <span>{ready
            ? t('Pause scientifique en famille : reconstituez la chronologie des découvertes en attendant le retour du signal.', 'A family science break: rebuild the timeline of discoveries while the signal is away.')
            : t('Chrono Express reste jouable dans cette page. Sans archives préparées, un rechargement hors ligne échouera.', 'Chrono Express stays playable on this page. Without prepared archives, reloading offline will fail.')}</span>
          <button type="button" className="primary" onClick={onGame}>{t('Jouer à Chrono Express', 'Play Chrono Express')}</button>
        </span>}
      </Transmission>
      <Transmission message={journeyNotice} onDismiss={dismissJourney}>
        {journeyNotice?.code === 'family' && familyOpen && <span className="channel-toolbar">
          <button type="button" className="primary" onClick={onGame}>{t('Jouer', 'Play')}</button>
        </span>}
      </Transmission>
    </div>
  </section>;
}
