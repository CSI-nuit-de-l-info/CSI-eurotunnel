import React from 'react';
import { modes } from '../device/deviceSimulation.js';
import { MissionEvidence } from '../mission/Mission.jsx';
import { ExhibitLink, MuseumLink } from '../museum/Links.jsx';
import { RoomIcon } from '../museum/MuseumMap.jsx';
import { evidenceLabels } from '../mission/evidence.js';
import { summarizePassport } from './summary.js';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import { localizeDecision, localizeExhibit } from '../i18n/science.js';
import { evidenceStatus, namibText, stageTitles } from '../i18n/mission.js';
import { localizeRoom } from '../museumRooms.js';

const passportRoute = { page: 'passport' };
const activityLabels = { done: 'Accomplie', started: 'En cours', pending: 'À faire' };
const activityEnglish = { done: 'Completed', started: 'Under way', pending: 'To do' };
const activitySymbols = { namib: 'orbit', surf: 'wave', oceanguard: 'compute', enquete: 'future' };
const locations = { namib: 'Défi historique · 2018', surf: 'Défi historique · 2020', oceanguard: 'Simulation · 2046', enquete: 'Scénario fictif · 2046' };
const locationEnglish = { namib: 'Historical challenge · 2018', surf: 'Historical challenge · 2020', oceanguard: 'Simulation · 2046', enquete: 'Fictional scenario · 2046' };

function ExplorationSeal({ count, total, ready }) {
  const { t } = useLocale();
  return <div className="legacy-seal">
    <svg viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <circle cx="100" cy="100" r="96" stroke="currentColor" strokeOpacity=".4" strokeDasharray="1 5" />
      <circle cx="100" cy="100" r="82" stroke="currentColor" strokeOpacity=".25" strokeWidth="8" />
      <circle cx="100" cy="100" r="82" pathLength="100" stroke="currentColor" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={total && count ? (100 * count / total) + ' 100' : '0 101'} opacity={count ? 1 : 0} transform="rotate(-90 100 100)" />
      <circle cx="100" cy="100" r="68" stroke="currentColor" strokeOpacity=".47" />
      <path d="M100 6v10m0 168v10M6 100h10m168 0h10" stroke="currentColor" />
    </svg>
    <div><strong>{ready ? count + ' / ' + total : '—'}</strong><span>{t('Expositions visitées', 'Exhibits visited')}</span></div>
  </div>;
}

function RoomLedger({ rooms, navigate }) {
  const { t } = useLocale();
  return <ol className="legacy-rooms">{rooms.map(room => <li key={room.id} style={{ '--stamp-color': room.accent }}>
    <span className="legacy-stamp" data-earned={room.total > 0 && room.count === room.total}><RoomIcon name={room.icon} /></span>
    <div><MuseumLink route={{ page: 'room', id: room.id }} navigate={navigate}>{room.title}</MuseumLink>
      <span>{room.total ? room.count + ' / ' + room.total + t(' visitées', ' visited') : t('Archives indisponibles', 'Archives unavailable')}</span>
      {room.total > 0 && <progress aria-label={room.title} value={room.count} max={room.total} />}
    </div>
  </li>)}</ol>;
}

function ExhibitLedger({ exhibits, navigate, empty }) {
  const { locale } = useLocale();
  return exhibits.length ? <ol className="legacy-exhibits">{exhibits.map(exhibit => <li key={exhibit.id}>
    <span>{exhibit.year}</span> <ExhibitLink exhibit={exhibit} back={passportRoute} navigate={navigate}>{localizeExhibit(exhibit, locale).title}</ExhibitLink>
  </li>)}</ol> : <p>{empty}</p>;
}

function DecisionJournal({ journal }) {
  const { t } = useLocale();
  return <ol className="legacy-decisions">{journal.map(item => <li key={item.sequence}>
    <h4>{item.stage}</h4><p><strong>{t('Décision', 'Decision')}</strong> {item.choice}</p>
    <p><strong>{t('Publication fictive', 'Fictional publication')}</strong> {item.wording}</p>
    <p><strong>{t('Conséquence dans le scénario', 'Consequence in the scenario')}</strong> {item.consequence}</p>
    <p>{item.reasoning}</p><p><strong>{t('Alternative à explorer', 'Alternative to explore')}</strong> {item.alternative}</p>
    <h5>{t('Pièces disponibles à cette décision', 'Evidence available for this decision')}</h5>
    <ul>{item.evidence.map(piece => <li key={piece.id}>
      <strong>{t(evidenceLabels[piece.status] ?? 'Fiction', evidenceStatus[piece.status] ?? 'Fiction')} · {piece.source}</strong>
      {(piece.timestamp || piece.location) && <p>{[piece.timestamp, piece.location].filter(Boolean).join(' · ')}</p>}
      <p>{piece.description}</p><p>{piece.limitations}</p>
      {piece.assessment && <p>{piece.assessment}</p>}
    </li>)}</ul>
  </li>)}</ol>;
}

export function LegacyPassport({ visitor, exhibits, passport, mission, catalogueReady, navigate, onMission, onStandalone }) {
  const { locale, t } = useLocale();
  const summary = summarizePassport(exhibits, passport, mission);
  const { activities, discoveries, remaining, rooms, observation, device, completed, guidedComplete, legacy, suggestions } = summary;
  const journal = summary.journal.map(item => localizeDecision(item, locale));
  const standalone = summary.standalone && {
    ...summary.standalone,
    history: summary.standalone.history.map(item => localizeDecision(item, locale)),
  };
  const namib = summary.namib && locale === 'en' ? {
    ...namibText[mission.namibDecision],
    alternative: namibText[mission.namibDecision === 'wait' ? 'assume' : 'wait'].label,
  } : summary.namib;
  const activeDecision = journal.at(-1);
  const standaloneTitle = standalone?.history.at(-1).ending;
  const standaloneLabel = standalone ? t('Terminée', 'Complete') : legacy ? t('Ancien résultat · mode indéterminé', 'Legacy result · mode unknown') : t('Aucun résultat enregistré', 'No result saved');
  const guidedLabel = guidedComplete ? t('Terminée', 'Complete') : completed ? t('En cours', 'Under way') : t('À commencer', 'To start');
  return <article className="legacy-passport wrap" aria-labelledby="legacy-title">
    <header className="legacy-cover">
      <div><p className="eyebrow">Horizon 2046 · {t('Registre du musée', 'Museum register')}{visitor && <> · <span className="legacy-holder">{t('Titulaire :', 'Holder:')} {visitor}</span></>}</p><h1 id="legacy-title">{t('Passeport', 'Legacy')}<br />{t('des héritages', 'Passport')}</h1>
        <p>{t('Votre parcours à travers les découvertes et les décisions qui façonnent l’atlas du futur.', 'Your journey through the discoveries and decisions shaping the atlas of the future.')}</p></div>
      <ExplorationSeal count={discoveries.length} total={exhibits.length} ready={catalogueReady} />
    </header>
    <div className="legacy-actions">
      <button className="primary" type="button" onClick={() => window.print()}>{t('Imprimer mon rapport / PDF', 'Print my report / PDF')}</button>
      <a href="#legacy-mission">{t('Aller à la mission', 'Go to the mission')}</a>
      <a href="#legacy-next">{t('Voir les prochaines pistes', 'See what to explore next')}</a>
    </div>
    <p className="legacy-privacy">{visitor ? t('Ce rapport est synchronisé avec votre compte et généré sur cet appareil.', 'This report is synced with your account and generated on this device.') : t('Ce rapport est généré sur cet appareil.', 'This report is generated on this device.')} {t('Une impression ou un PDF peut contenir vos observations personnelles. Les conséquences décrites appartiennent au scénario pédagogique.', 'A printout or PDF may include your personal observations. The consequences described are part of the educational scenario.')}</p>
    <dl className="legacy-index">
      <div><dt>{t('Exploration du musée', 'Museum exploration')}</dt><dd>{catalogueReady ? discoveries.length + t(' visitées · ', ' visited · ') + remaining.length + t(' restantes', ' remaining') : t('Chargement ou indisponibilité des archives', 'Archives loading or unavailable')}</dd></div>
      <div><dt>{t('Enquête autonome', 'Standalone investigation')}</dt><dd>{standaloneLabel}</dd></div>
      <div><dt>{t('Mission guidée', 'Guided mission')}</dt><dd>{guidedLabel} · {completed} / {activities.length} {t('activités', 'activities')}</dd></div>
    </dl>

    <section className="legacy-spread" aria-labelledby="legacy-collections">
      <h2 id="legacy-collections">{t('Carnet d’exploration', 'Exploration notebook')}</h2>
      <RoomLedger rooms={rooms.map(room => localizeRoom(room, locale))} navigate={navigate} />
      <div className="legacy-columns"><section><h3>{t('Expositions visitées', 'Exhibits visited')}</h3>
        <p>{visitor ? t('Dans l’ordre de première ouverture, selon votre compte.', 'In the order first opened, based on your account.') : t('Dans l’ordre de première ouverture, selon l’historique de ce navigateur.', 'In the order first opened, based on this browser’s history.')}</p>
        <ExhibitLedger exhibits={discoveries} navigate={navigate} empty={t('Aucune exposition disponible n’a été ouverte.', 'No available exhibits have been opened.')} />
      </section><section><h3>{t('Expositions à découvrir', 'Exhibits to discover')}</h3>
        <ExhibitLedger exhibits={remaining} navigate={navigate} empty={catalogueReady && exhibits.length ? t('Toutes les expositions disponibles ont été ouvertes.', 'All available exhibits have been opened.') : t('Archives indisponibles.', 'Archives unavailable.')} />
      </section></div>
    </section>

    <section className="legacy-spread" id="legacy-mission" tabIndex="-1" aria-labelledby="legacy-mission-title">
      <h2 id="legacy-mission-title">{t('Journal de la mission guidée', 'Guided mission journal')}</h2>
      <p>{t('Les étapes suivent l’ordre de la mission. Les dates des pièces désignent leur collecte ou leur sélection dans le scénario.', 'The steps follow the mission order. Evidence is dated according to when it was collected or selected in the scenario.')}</p>
      <ol className="legacy-trail">{activities.map(activity => <li key={activity.id}>
        <span className="legacy-stamp" data-earned={activity.status === 'done'}><RoomIcon name={activitySymbols[activity.id]} /></span>
        <div>
          <p className="eyebrow">{t(locations[activity.id], locationEnglish[activity.id])} · {t(activityLabels[activity.status], activityEnglish[activity.status])}</p>
          <h3>{t(activity.title, stageTitles[activity.id])}</h3>
          {activity.id === 'namib' && namib && <><p><strong>{t('Décision', 'Decision')}</strong> {namib.label}</p><p>{namib.feedback}</p>
            <p><strong>{t('Autre décision à essayer', 'Another decision to try')}</strong> {namib.alternative}</p></>}
          {activity.id === 'surf' && observation && <MissionEvidence evidence={observation} />}
          {activity.id === 'oceanguard' && device && <><MissionEvidence evidence={device.evidence} />
            <p><strong>{t('Configuration enregistrée', 'Saved configuration')}</strong> Mode {t(modes[device.config.mode].label, device.config.mode === 'economy' ? 'Economy' : 'Performance')} · {t('envoi toutes les', 'reports every')} {device.config.reportEvery} min · {device.config.weather === 'storm' ? t('tempête', 'storm') : t('temps calme', 'calm weather')} · {device.config.connected ? t('liaison active', 'buoy link active') : t('liaison coupée', 'buoy link interrupted')}</p>
            <p>{t('Sélection horodatée', 'Selection timestamp')} {device.evidence.timestamp}.</p></>}
          {activity.id === 'enquete' && activeDecision && <>
            <p><strong>{guidedComplete ? t('Issue du scénario', 'Scenario outcome') : t('Dernière publication enregistrée', 'Last saved publication')}</strong> {activeDecision.ending ?? activeDecision.stage}</p>
            <DecisionJournal journal={journal} />
          </>}
        </div>
      </li>)}</ol>
      <button className="legacy-screen-only" type="button" onClick={onMission}>{guidedComplete ? t('Revoir la mission guidée', 'Review the guided mission') : completed ? t('Reprendre la mission guidée', 'Resume the guided mission') : t('Commencer la mission guidée', 'Start the guided mission')}</button>
    </section>
    <section className="legacy-spread" aria-labelledby="legacy-independent">
      <h2 id="legacy-independent">{t('Enquête autonome', 'Standalone investigation')}</h2>
      {standalone ? <><p><strong>{t('Dernière enquête autonome terminée', 'Last completed standalone investigation')}</strong> · {standaloneTitle}</p>
        <DecisionJournal journal={standalone.history} /></> : <p>{standaloneLabel}. {legacy && t('Cette ancienne sauvegarde ne précise ni le mode ni les décisions.', 'This older saved record has no mode or decisions.')}</p>}
      <button className="legacy-screen-only" type="button" onClick={onStandalone}>{t('Ouvrir l’enquête autonome', 'Open the standalone investigation')}</button>
    </section>
    <section className="legacy-spread" id="legacy-next" tabIndex="-1" aria-labelledby="legacy-next-title">
      <h2 id="legacy-next-title">{t('Pistes pour la suite', 'What to explore next')}</h2>
      {namib && <p>{namib.feedback}</p>}
      {observation && <p>{t('Comparez le lieu et la date de votre observation avec ceux du scénario avant de rapprocher les pièces.', 'Compare the location and date of your observation with the scenario before linking the evidence.')}</p>}
      {device && <p>{device.evidence.type === 'reporting-gap'
        ? t('Votre dossier contient une coupure de transmission. Comparez-la à un relevé récent pour voir ce que la publication peut préciser.', 'Your case contains a transmission interruption. Compare it with a recent reading to see what the publication can establish.')
        : t('Vous avez retenu une mesure simulée. Essayez une interruption de liaison pour observer les limites d’un relevé qui vieillit.', 'You selected a simulated measurement. Try interrupting the link to see the limitations of an ageing reading.')}</p>}
      {(activeDecision || standalone) && <p><strong>{t('Autre piste pour l’atlas', 'Another option for the atlas')}</strong> {(activeDecision ?? standalone.history.at(-1)).alternative}</p>}
      <ExhibitLedger exhibits={suggestions} navigate={navigate} empty={catalogueReady && exhibits.length ? t('Votre visite couvre toutes les expositions disponibles.', 'You have visited all available exhibits.') : t('Les prochaines expositions seront proposées lorsque les archives seront disponibles.', 'Suggested exhibits will appear when the archives are available.')} />
    </section>
  </article>;
}
