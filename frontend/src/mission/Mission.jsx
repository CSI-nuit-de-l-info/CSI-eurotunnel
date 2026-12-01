import React from 'react';
import { evidenceLabels, sampleObservation } from './evidence.js';
import { canVisit, namibChoices, stages } from './missionState.js';

export function MissionNavigation({ mission }) {
  const { state, progress, visit, exit, reset, saveError } = mission;
  return <section className="wrap panel mission-navigation" id="mission-navigation" tabIndex="-1" aria-labelledby="mission-title">
    <p className="eyebrow">Voyage guidé</p><h2 id="mission-title">Reconstruire le futur</h2>
    <label htmlFor="mission-progress">{progress.completed.length} / {stages.length} activités accomplies</label>
    <progress id="mission-progress" value={progress.completed.length} max={stages.length} />
    <ol className="mission-steps">{stages.map(stage => <li key={stage.id}>
      <button type="button" aria-current={state.stage === stage.id ? 'step' : undefined}
        disabled={!canVisit(state, stage.id)} onClick={() => visit(stage.id)}>
        {stage.title}{progress.completed.includes(stage.id) && <span className="mission-complete"> · Terminé</span>}
      </button>
    </li>)}</ol>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => exit()}>Quitter le parcours guidé</button>
      <button type="button" onClick={() => {
        if (window.confirm('Réinitialiser le parcours ? Le carnet de surf et les salles visitées seront conservés.')) reset();
      }}>Réinitialiser la mission</button>
    </div>
    {state.migrationNotice && <div className="case-mode" role="status">
      <p>Les règles de l’atlas ont évolué. Votre choix du Namib et votre observation sont conservés. Rouvrez l’enquête pour appliquer les nouvelles règles aux pièces.</p>
      <button type="button" onClick={() => mission.dispatch({ type: 'dismiss-migration' })}>Compris</button>
    </div>}
    {saveError && <p className="notice" role="status">Le navigateur ne peut pas enregistrer cette mission. Gardez cette page ouverte pour continuer.</p>}
  </section>;
}

export function NamibMission({ decision, onDecide, onContinue, hasCase }) {
  return <section className="mission-activity" aria-labelledby="namib-mission-title">
    <p className="eyebrow">Mission · 2018 · Simulation</p><h4 id="namib-mission-title">Un signal trop ancien</h4>
    <p>La liaison vient de se couper. La dernière mesure a deux heures et vous devez décider si elle suffit pour partir.</p>
    {hasCase && <p className="muted">Changer ce choix rouvrira le dossier de l’enquête.</p>}
    <div className="mission-choices" role="group" aria-label="Décision de départ">
      {Object.entries(namibChoices).map(([id, option]) => <button type="button" key={id}
        aria-pressed={decision === id} onClick={() => onDecide(id)}>{option.label}</button>)}
    </div>
    {decision && <><p className="decision-feedback" role="status">{namibChoices[decision].feedback}</p>
      <button type="button" className="primary mission-next" onClick={onContinue}>Continuer vers le carnet de surf</button></>}
    <a className="mission-index-link" href="#mission-navigation">Étapes de la mission</a>
  </section>;
}

export function MissionEvidence({ evidence }) {
  return <section className="mission-evidence" aria-label={evidence.deviceId ? "Pièce OceanGuard sauvegardée" : "Observation ajoutée à la mission"}>
    <strong>{evidenceLabels[evidence.status]}</strong>
    <p>{evidence.description}</p>
    <p className="muted">{evidence.source} · {evidence.location} · <time dateTime={evidence.timestamp}>
      {new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(evidence.timestamp))}
    </time></p>
    {evidence.deviceId && <p>{evidence.deviceId} · {evidence.scenario} · {evidence.connected ? 'liaison active' : 'liaison coupée'}<br />
      {evidence.type === 'measurement' ? evidence.value + ' ' + evidence.unit : (evidence.snapshotVersion === 2 ? evidence.lastValue + ' NTU · lecture historique' : 'Aucune valeur actuelle retenue')}<br />
      Dernière lecture prélevée à {evidence.takenAt.slice(11, 16)} UTC, reçue à {evidence.receivedAt.slice(11, 16)} UTC · âge à la sélection {evidence.age} min
    </p>}
    <p>{evidence.limitations}</p>
  </section>;
}

export function SurfMission({ selected, onSelect, onContinue, hasCase }) {
  return <section className="mission-activity" aria-labelledby="surf-mission-title">
    <p className="eyebrow">Mission · 2020</p><h4 id="surf-mission-title">Une observation à transmettre</h4>
    <p>Dans le journal ci-dessus, sélectionnez une session existante ou enregistrez-en une puis sélectionnez-la. Vous pouvez aussi choisir l’exemple fictif.</p>
    {hasCase && <p className="muted">Changer d’observation rouvrira le dossier de l’enquête.</p>}
    <button type="button" aria-pressed={selected?.id === sampleObservation.id} onClick={() => onSelect(sampleObservation)}>Utiliser l’observation fictive</button>
    {selected && <><MissionEvidence evidence={selected} />
      <button type="button" className="primary mission-next" onClick={onContinue}>Continuer vers OceanGuard</button></>}
    <a className="mission-index-link" href="#mission-navigation">Étapes de la mission</a>
  </section>;
}
