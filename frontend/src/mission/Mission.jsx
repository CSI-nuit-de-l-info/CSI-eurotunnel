import React from 'react';
import { evidenceLabels, sampleObservation } from './evidence.js';
import { canVisit, namibChoices, stages } from './missionState.js';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import { evidenceStatus, localizeEvidence, namibText, stageTitles } from '../i18n/mission.js';

export function MissionNavigation({ mission }) {
  const { t } = useLocale();
  const { state, progress, visit, exit, reset, saveError } = mission;
  return <section className="wrap panel mission-navigation" id="mission-navigation" tabIndex="-1" aria-labelledby="mission-title">
    <p className="eyebrow">{t('Voyage guidé', 'Guided journey')}</p><h2 id="mission-title">{t('Reconstruire le futur', 'Rebuild the future')}</h2>
    <label htmlFor="mission-progress">{progress.completed.length} / {stages.length} {t('activités accomplies', 'activities completed')}</label>
    <progress id="mission-progress" value={progress.completed.length} max={stages.length} />
    <ol className="mission-steps">{stages.map(stage => <li key={stage.id}>
      <button type="button" aria-current={state.stage === stage.id ? 'step' : undefined}
        disabled={!canVisit(state, stage.id)} onClick={() => visit(stage.id)}>
        {t(stage.title, stageTitles[stage.id])}{progress.completed.includes(stage.id) && <span className="mission-complete"> · {t('Terminé', 'Completed')}</span>}
      </button>
    </li>)}</ol>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => exit()}>{t('Quitter le parcours guidé', 'Leave the guided journey')}</button>
      <button type="button" onClick={() => {
        if (window.confirm(t('Réinitialiser le parcours ? Le carnet de surf et les salles visitées seront conservés.', 'Reset the journey? Your surf notebook and visited rooms will be kept.'))) reset();
      }}>{t('Réinitialiser la mission', 'Reset the mission')}</button>
    </div>
    {state.migrationNotice && <div className="case-mode" role="status">
      <p>{t('Les règles de l’atlas ont évolué. Votre choix du Namib et votre observation sont conservés. Rouvrez l’enquête pour appliquer les nouvelles règles aux pièces.', 'The atlas rules have changed. Your Namib choice and your observation were kept. Reopen the case to review the evidence under the new rules.')}</p>
      <button type="button" onClick={() => mission.dispatch({ type: 'dismiss-migration' })}>{t('Compris', 'Got it')}</button>
    </div>}
    {saveError && <p className="notice" role="status">{t('Le navigateur ne peut pas enregistrer cette mission. Gardez cette page ouverte pour continuer.', 'The browser cannot save this mission. Keep this page open to continue.')}</p>}
  </section>;
}

export function NamibMission({ decision, onDecide, onContinue, hasCase }) {
  const { t } = useLocale();
  return <section className="mission-activity" aria-labelledby="namib-mission-title">
    <p className="eyebrow">Mission · 2018 · Simulation</p><h4 id="namib-mission-title">{t('Un signal trop ancien', 'An outdated signal')}</h4>
    <p>{t('La liaison vient de se couper. La dernière mesure a deux heures et vous devez décider si elle suffit pour partir.', 'The link has just dropped. The last measurement is two hours old. Decide whether it is enough to set out.')}</p>
    {hasCase && <p className="muted">{t('Changer ce choix rouvrira le dossier de l’enquête.', 'Changing this choice will reopen the investigation.')}</p>}
    <div className="mission-choices" role="group" aria-label={t('Décision de départ', 'Departure decision')}>
      {Object.entries(namibChoices).map(([id, option]) => <button type="button" key={id}
        aria-pressed={decision === id} onClick={() => onDecide(id)}>{t(option.label, namibText[id].label)}</button>)}
    </div>
    {decision && <><p className="decision-feedback" role="status">{t(namibChoices[decision].feedback, namibText[decision].feedback)}</p>
      <button type="button" className="primary mission-next" onClick={onContinue}>{t('Continuer vers le carnet de surf', 'Continue to the surf notebook')}</button></>}
    <a className="mission-index-link" href="#mission-navigation">{t('Étapes de la mission', 'Mission steps')}</a>
  </section>;
}

export function MissionEvidence({ evidence: canonicalEvidence }) {
  const { locale, t, formatDate, formatNumber } = useLocale();
  const evidence = localizeEvidence(canonicalEvidence, locale);
  return <section className="mission-evidence" aria-label={evidence.deviceId
    ? t('Pièce OceanGuard sauvegardée', 'Saved OceanGuard evidence')
    : t('Observation ajoutée à la mission', 'Observation added to the mission')}>
    <strong>{t(evidenceLabels[evidence.status], evidenceStatus[evidence.status])}</strong>
    <p>{evidence.description}</p>
    <p className="muted">{evidence.source} · {evidence.location} · <time dateTime={evidence.timestamp}>
      {formatDate(new Date(evidence.timestamp), { dateStyle: 'medium', timeZone: 'UTC' })}
    </time></p>
    {evidence.deviceId && <p>{evidence.deviceId} · {evidence.scenario} · {evidence.connected ? t('liaison active', 'buoy link active') : t('liaison coupée', 'buoy link interrupted')}<br />
      {evidence.type === 'measurement' ? formatNumber(evidence.value) + ' ' + evidence.unit : (evidence.snapshotVersion === 2 ? formatNumber(evidence.lastValue) + t(' NTU · lecture historique', ' NTU · historical reading') : t('Aucune valeur actuelle retenue', 'No current value selected'))}<br />
      {t('Dernière lecture prélevée à', 'Last reading taken at')} {evidence.takenAt.slice(11, 16)} {t('UTC, reçue à', 'UTC, received at')} {evidence.receivedAt.slice(11, 16)} UTC · {t('âge à la sélection', 'age when selected')} {formatNumber(evidence.age)} min
    </p>}
    <p>{evidence.limitations}</p>
  </section>;
}

export function SurfMission({ selected, onSelect, onContinue, hasCase }) {
  const { t } = useLocale();
  return <section className="mission-activity" aria-labelledby="surf-mission-title">
    <p className="eyebrow">Mission · 2020</p><h4 id="surf-mission-title">{t('Une observation à transmettre', 'An observation to submit')}</h4>
    <p>{t('Dans le journal ci-dessus, sélectionnez une session existante ou enregistrez-en une puis sélectionnez-la. Vous pouvez aussi choisir l’exemple fictif.', 'In the notebook above, select an existing session or log one and then select it. You can also use the fictional example.')}</p>
    {hasCase && <p className="muted">{t('Changer d’observation rouvrira le dossier de l’enquête.', 'Changing the observation will reopen the investigation.')}</p>}
    <button type="button" aria-pressed={selected?.id === sampleObservation.id} onClick={() => onSelect(sampleObservation)}>{t('Utiliser l’observation fictive', 'Use the fictional observation')}</button>
    {selected && <><MissionEvidence evidence={selected} />
      <button type="button" className="primary mission-next" onClick={onContinue}>{t('Continuer vers OceanGuard', 'Continue to OceanGuard')}</button></>}
    <a className="mission-index-link" href="#mission-navigation">{t('Étapes de la mission', 'Mission steps')}</a>
  </section>;
}
