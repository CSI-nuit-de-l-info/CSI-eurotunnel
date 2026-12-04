import React, { useEffect, useId, useRef, useState } from 'react';
import { readStorage, saveStorage } from '../../../museum.js';
import { art, exhibitsGuide, thumbnailOf } from '../../museum/art.js';
import { MuseumLink } from '../../museum/Links.jsx';
import { difficulties, firstInversion, gameStorageKey, orderedPairs, restoreGame, roundCount, updateGame } from './gameState.js';
import './chronoExpress.css';

const messages = {
  fr: {
    title: 'Chrono Express — Les Fragments du Temps', close: 'Retour au musée', signal: 'Archives temporelles',
    intro: 'Pendant la traversée simulée, des fragments ont quitté leur place dans les archives. En famille, reconstituez leur chronologie.',
    rules: 'Rangez les cartes de la plus ancienne à la plus récente. Les cartes de la même année peuvent être interverties.',
    start: 'Commencer', replay: 'Jouer une nouvelle partie', restart: 'Recommencer la partie', cancel: 'Continuer la partie',
    difficulty: 'Difficulté', discovery: 'Découverte', explorer: 'Explorateur', archivist: 'Archiviste',
    discoveryDetail: '3 cartes avec leurs dates', explorerDetail: '4 cartes, dates masquées', archivistDetail: '5 cartes, avec des années communes',
    earlier: 'Plus tôt', later: 'Plus tard', clue: 'Indice scientifique', check: 'Vérifier la chronologie',
    hint: 'Trouver un indice', next: 'Fragment suivant', finish: 'Terminer', exhibit: 'Voir l’exposition',
    wrong: 'Certains fragments sont inversés. Votre ordre est conservé : discutez des indices et réessayez.',
    solved: 'Chronologie restaurée ! Découvrez les dates et les explications des archives.',
    complete: 'Archives restaurées', completeText: 'Les trois chronologies sont reconstituées. Vous pouvez repartir explorer le musée ou essayer une nouvelle série.',
    need: 'Les archives du musée sont nécessaires pour ouvrir le jeu.',
    hintLimit: 'Les trois indices sont utilisés. Les indices scientifiques de chaque carte restent accessibles.',
    ordered: 'Votre chronologie est prête à être vérifiée.',
    restartQuestion: 'Remplacer la partie en cours ?',
    storage: 'La reprise automatique est indisponible sur cet appareil.',
    archive: 'Archive documentée', challenge: 'Défi historique', fiction: 'Fiction prospective',
    speculative: 'Spéculatif', speculativeNote: 'Scénario imaginé pour 2046 : ce n’est pas un fait vérifié.',
    verifiedYear: 'Année vérifiée', scenarioYear: 'Année du scénario',
    pairs: (good, total) => `Indice de structure : ${good} liaison${good > 1 ? 's' : ''} sur ${total} entre cartes voisines ${good > 1 ? 'sont' : 'est'} déjà dans le bon sens.`,
    round: (number, total) => `Chronologie ${number} sur ${total}`,
    moved: (title, number, total) => `${title} · position ${number} sur ${total}`,
    inversion: (first, second) => `Comparez « ${first} » et « ${second} ». Le deuxième fragment appartient à une année plus ancienne.`,
  },
  en: {
    title: 'Chrono Express — Fragments of Time', close: 'Back to the museum', signal: 'Temporal archives',
    intro: 'During the simulated crossing, fragments slipped out of place in the archives. Work together to restore their timeline.',
    rules: 'Order the cards from oldest to newest. Cards from the same year can go in either order.',
    start: 'Start', replay: 'Play a new game', restart: 'Restart game', cancel: 'Keep playing',
    difficulty: 'Difficulty', discovery: 'Discovery', explorer: 'Explorer', archivist: 'Archivist',
    discoveryDetail: '3 cards with dates', explorerDetail: '4 cards with hidden dates', archivistDetail: '5 cards, including shared years',
    earlier: 'Move earlier', later: 'Move later', clue: 'Scientific clue', check: 'Check timeline',
    hint: 'Get a hint', next: 'Next timeline', finish: 'Finish', exhibit: 'Visit exhibit',
    wrong: 'Some fragments are out of order. Your arrangement is still here. Discuss the clues and try again.',
    solved: 'Timeline restored! Explore the dates and explanations from the archives.',
    complete: 'Archives restored', completeText: 'You rebuilt all three timelines. Return to the museum or try a fresh set of fragments.',
    need: 'The game needs the museum archives to open.',
    hintLimit: 'All three hints are used. Each card still has its own scientific clue.',
    ordered: 'Your timeline is ready to check.',
    restartQuestion: 'Replace the current game?',
    storage: 'Automatic resume is unavailable on this device.',
    archive: 'Documented archive', challenge: 'Historical challenge', fiction: 'Future fiction',
    speculative: 'Speculative', speculativeNote: 'A scenario imagined for 2046, not a verified fact.',
    verifiedYear: 'Verified year', scenarioYear: 'Scenario year',
    pairs: (good, total) => `Structure hint: ${good} of ${total} links between neighbouring cards ${good === 1 ? 'is' : 'are'} already the right way round.`,
    round: (number, total) => `Timeline ${number} of ${total}`,
    moved: (title, number, total) => `${title} · position ${number} of ${total}`,
    inversion: (first, second) => `Compare “${first}” and “${second}”. The second fragment belongs to an earlier year.`,
  },
};

const clueText = {
  pluton: ['La sonde New Horizons commence son voyage vers Pluton.', 'The New Horizons spacecraft begins its journey to Pluto.'],
  ligo: ['Deux détecteurs enregistrent le même signal gravitationnel.', 'Two detectors record the same gravitational-wave signal.'],
  kigali: ['Un accord prévoit une réduction progressive des hydrofluorocarbures.', 'An agreement sets out a gradual reduction of hydrofluorocarbons.'],
  alphago: ['Un programme affronte un champion du jeu de go.', 'A computer program plays a champion of the game of Go.'],
  transformer: ['Des mécanismes d’attention sont au cœur de cette architecture.', 'Attention mechanisms are at the heart of this architecture.'],
  namib: ['Une expédition doit vérifier l’ancienneté de ses informations avant le départ.', 'An expedition must check how old its information is before setting out.'],
  surf: ['Un carnet de terrain structure les observations des surfeurs.', 'A field notebook structures surfers’ observations.'],
  malaria: ['L’OMS s’appuie sur un programme pilote pour émettre une recommandation.', 'The WHO draws on a pilot programme to make a recommendation.'],
  webb: ['L’infrarouge révèle des régions où des étoiles se forment.', 'Infrared observations reveal regions where stars are forming.'],
  dart: ['Un impact délibéré permet de mesurer une modification d’orbite.', 'A deliberate impact lets researchers measure an orbital change.'],
  mrna: ['Un prix Nobel distingue des travaux ayant rendu possibles des vaccins à ARN messager.', 'A Nobel Prize recognises work that made messenger RNA vaccines possible.'],
  refuges: ['Une station imaginaire complète l’approvisionnement en eau en captant l’humidité de l’air.', 'An imagined station supplements water supplies by collecting moisture from the air.'],
  froid: ['Un quartier fictif combine ombre, rénovation et refuges frais.', 'A fictional neighbourhood combines shade, renovated buildings and cool refuges.'],
  rivage: ['Dans un scénario de fiction, observations de terrain et relevés instrumentaux nourrissent un atlas.', 'In a fictional scenario, field observations and instrument readings feed a shared atlas.'],
};

function MemoryImage({ id }) {
  const [failed, setFailed] = useState(false);
  const src = thumbnailOf(id);
  const credit = art[exhibitsGuide[id]?.art]?.credit;
  return <figure className="chrono-express__art">
    <div className="chrono-express__image" aria-hidden="true">
      {src && !failed && <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />}
    </div>
    {src && !failed && credit && <figcaption>{credit}</figcaption>}
  </figure>;
}

function ActiveGame({ exhibits, locale, onClose, navigate }) {
  const dict = messages[locale] ?? messages.fr;
  const titleId = useId();
  const panelRef = useRef(null);
  const focusTarget = useRef(null);
  const [state, setState] = useState(() => restoreGame(readStorage(gameStorageKey, null), exhibits));
  const [difficulty, setDifficulty] = useState('discovery');
  const [interaction, setInteraction] = useState(null);
  const [restarting, confirmRestart] = useState(false);
  const [saved, setSaved] = useState(true);
  const items = new Map(exhibits.map(item => [item.id, item]));
  const activeRound = state?.round;
  const status = state?.status;
  const order = state?.order;

  useEffect(() => { panelRef.current?.focus({ preventScroll: false }); }, []);
  useEffect(() => {
    if (state) setSaved(saveStorage(gameStorageKey, state));
  }, [state]);
  useEffect(() => {
    const target = focusTarget.current;
    if (!target) return;
    focusTarget.current = null;
    const headings = panelRef.current.querySelectorAll('[data-chrono-card]');
    const card = [...headings].find(element => element.dataset.chronoCard === target);
    (card ?? panelRef.current.querySelector('[data-chrono-round]'))?.focus({ preventScroll: false });
  }, [activeRound, status, order]);

  function dispatch(action) { setState(previous => updateGame(previous, action, exhibits)); }
  function start() {
    focusTarget.current = 'round';
    setInteraction(null);
    confirmRestart(false);
    dispatch({ type: 'start', difficulty, seed: globalThis.crypto.getRandomValues(new Uint32Array(1))[0] });
  }
  function move(id, delta) {
    if (!state) return;
    focusTarget.current = id;
    setInteraction({ type: 'move', id, position: state.order.indexOf(id) + delta + 1 });
    dispatch({ type: 'move', id, delta });
  }
  function check() {
    const valid = firstInversion(state.order, exhibits) === -1;
    if (valid) focusTarget.current = 'round';
    setInteraction(valid ? { type: 'solved' } : { type: 'wrong', good: orderedPairs(state.order, exhibits) });
    dispatch({ type: 'check' });
  }
  function hint() {
    const inversion = firstInversion(state.order, exhibits);
    setInteraction(inversion === -1 ? { type: 'ordered' }
      : { type: 'hint', pair: state.order.slice(inversion, inversion + 2) });
    dispatch({ type: 'hint' });
  }
  function next() {
    focusTarget.current = 'round';
    setInteraction(null);
    dispatch({ type: 'next' });
  }

  let announcement = '';
  if (interaction?.type === 'move') announcement = dict.moved(items.get(interaction.id)?.title, interaction.position, state.order.length);
  else if (interaction?.type === 'hint') announcement = dict.inversion(...interaction.pair.map(id => items.get(id)?.title));
  else if (interaction?.type === 'wrong') announcement = dict.wrong + ' ' + dict.pairs(interaction.good, state.order.length - 1);
  else if (interaction) announcement = dict[interaction.type];
  else if (state?.hintPair) announcement = dict.inversion(...state.hintPair.map(id => items.get(id)?.title));
  const playing = state?.status === 'playing';
  const choosing = !state || restarting || state.status === 'complete';
  const modeSelection = <fieldset className="chrono-express__modes">
    <legend>{dict.difficulty}</legend>
    {Object.keys(difficulties).map(mode => <label key={mode}>
      <input type="radio" name={titleId + '-difficulty'} checked={difficulty === mode} onChange={() => setDifficulty(mode)} />
      <strong>{dict[mode]}</strong><small>{dict[mode + 'Detail']}</small>
    </label>)}
  </fieldset>;

  return <section ref={panelRef} tabIndex="-1" aria-labelledby={titleId} className="chrono-express"
    onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) onClose(); }}>
    <header className="chrono-express__head">
      <div><p className="eyebrow">{dict.signal}</p><h2 id={titleId}>{dict.title}</h2></div>
      <button type="button" onClick={() => onClose()}>{dict.close}</button>
    </header>
    {!state && <p>{dict.intro}</p>}
    <p>{dict.rules}</p>
    {!saved && <p role="status">{dict.storage}</p>}
    {choosing && <div className="chrono-express__setup">
      {state?.status === 'complete' && <><h3 data-chrono-round tabIndex="-1">{dict.complete}</h3><p>{dict.completeText}</p></>}
      {restarting && <p>{dict.restartQuestion}</p>}
      {modeSelection}
      <div className="chrono-express__actions">
        <button type="button" className="primary" onClick={start}>{state?.status === 'complete' ? dict.replay : restarting ? dict.restart : dict.start}</button>
        {restarting && <button type="button" onClick={() => confirmRestart(false)}>{dict.cancel}</button>}
      </div>
    </div>}
    {state && state.status !== 'complete' && !restarting && <>
      <h3 className="chrono-express__round" data-chrono-round tabIndex="-1">{dict.round(state.round + 1, roundCount)} <span>· {dict[state.difficulty]}</span></h3>
      <ol className={'chrono-express__timeline' + (playing ? '' : ' chrono-express__timeline--solved')} style={{ '--chrono-cards': state.order.length }}>
        {state.order.map((id, index) => {
          const item = items.get(id);
          if (!item) return null;
          const speculative = item.kind === 'fiction';
          return <li key={id} data-hinted={state.hintPair?.includes(id) || undefined} data-speculative={speculative || undefined}>
            <span className="chrono-express__position" aria-hidden="true">{index + 1}</span>
            <article>
              <MemoryImage id={id} />
              <div className="chrono-express__card">
                <p className="eyebrow">{dict[item.kind]}{item.topic && <span className="chrono-express__topic"> · {item.topic}</span>}</p>
                {speculative && <p className="chrono-express__speculative"><strong>{dict.speculative}</strong> <span>{dict.speculativeNote}</span></p>}
                <h4 tabIndex="-1" data-chrono-card={id}>{item.title}</h4>
                {(!playing || state.difficulty === 'discovery') && <p className="chrono-express__year"><small>{speculative ? dict.scenarioYear : dict.verifiedYear}</small> <time dateTime={String(item.year)}>{item.year}</time></p>}
                {playing ? <>
                  <details><summary>{dict.clue}</summary><p>{clueText[id]?.[locale === 'en' ? 1 : 0] ?? item.topic}</p></details>
                  <div className="chrono-express__actions">
                    <button type="button" disabled={index === 0} onClick={() => move(id, -1)} aria-label={dict.earlier + ' · ' + item.title}>↑ {dict.earlier}</button>
                    <button type="button" disabled={index === state.order.length - 1} onClick={() => move(id, 1)} aria-label={dict.later + ' · ' + item.title}>↓ {dict.later}</button>
                  </div>
                </> : <>
                  <p>{item.impact || item.summary || item.body}</p>
                  <MuseumLink route={{ page: 'exhibit', id }} navigate={href => { onClose({ restoreFocus: false }); navigate(href); }}>{dict.exhibit}</MuseumLink>
                </>}
              </div>
            </article>
          </li>;
        })}
      </ol>
      <p className="chrono-express__status" role="status" aria-atomic="true">{announcement || (!playing ? dict.solved : '')}</p>
      <div className="chrono-express__actions">
        {playing ? <>
          <button type="button" className="primary" onClick={check}>{dict.check}</button>
          <button type="button" onClick={hint} disabled={state.hints === 3}>{dict.hint} ({state.hints}/3)</button>
          {state.hints === 3 && <small>{dict.hintLimit}</small>}
        </> : <button type="button" className="primary" onClick={next}>{state.round === roundCount - 1 ? dict.finish : dict.next}</button>}
        <button type="button" onClick={() => { setDifficulty(state.difficulty); confirmRestart(true); }}>{dict.restart}</button>
      </div>
    </>}
  </section>;
}

export function ChronoExpress({ exhibits, locale = 'fr', onClose, navigate }) {
  if (exhibits.length >= 5) return <ActiveGame {...{ exhibits, locale, onClose, navigate }} />;
  const dict = messages[locale] ?? messages.fr;
  return <section className="chrono-express"><h2>{dict.title}</h2><p role="status">{dict.need}</p>
    <button type="button" onClick={() => onClose()}>{dict.close}</button>
  </section>;
}
