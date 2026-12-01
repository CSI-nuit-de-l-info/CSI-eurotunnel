import React, { useEffect, useState } from 'react';
import { Artwork } from './museum/Artwork.jsx';
import { observationId, sameEvidence, surfEvidence } from './mission/evidence.js';
import { exportSessions, localDate, readStorage, saveStorage } from '../museum.js';

const scenarios = {
  normal: { label: 'Départ du camp', air: '29 °C', water: '8 L', link: 'Active', status: 'Vérifications de départ en cours.' },
  heat: { label: 'Canicule', air: '47 °C', water: '4 L', link: 'Active', status: 'Alerte de chaleur · Départ suspendu.' },
  link: { label: 'Perte de liaison', air: '33 °C', water: '6 L', link: 'Coupée', status: 'Liaison indisponible · Le pointage reste local.' },
};
const equipment = ['Réserve d’eau vérifiée', 'Radio chargée et testée', 'Itinéraire transmis au camp'];
const clock = new Intl.DateTimeFormat('fr', { dateStyle: 'short', timeStyle: 'short' });
const dateFormat = new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeZone: 'UTC' });
const pointKey = 'horizon2046-checkin';
const surfKey = 'horizon2046-sessions';

export function Expedition({ children }) {
  const [scenario, setScenario] = useState('normal');
  const [checked, setChecked] = useState([]);
  const [stamp, setStamp] = useState(() => readStorage(pointKey, null));
  const [error, setError] = useState(false);
  const guided = Boolean(children);
  useEffect(() => {
    if (guided) setScenario('link');
  }, [guided]);
  const current = scenarios[scenario];
  return <article className="panel expedition-workshop" id="namib" tabIndex="-1" data-scenario={scenario}>
    <Artwork name="desert" deferImage className="field-cover"><div className="field-cover-copy">
    <p className="eyebrow">2018 · Exploration</p><h3>Cockpit du Namib</h3>
    <p>Préparez une sortie dans le Namib et interprétez les signaux avant de partir. Cet exercice est une simulation pédagogique.</p>
    </div></Artwork>
    <div className="scenario-buttons mt-4 flex flex-wrap gap-2" role="group" aria-label="Scénarios simulés">
      {Object.entries(scenarios).map(([id, item]) => <button type="button" key={id} aria-pressed={scenario === id} onClick={() => setScenario(id)}>{item.label}</button>)}
    </div>
    <dl key={scenario} className="metrics scene expedition-instruments">
      <div><dt>Air</dt><dd>{current.air}</dd></div><div><dt>Eau</dt><dd>{current.water}</dd></div><div><dt>Liaison</dt><dd>{current.link}</dd></div>
    </dl>
    <p className="notice" role="status">{current.status}</p>
    <fieldset><legend>Contrôles avant départ</legend>{equipment.map((item, index) => <label key={item} className="equipment-check">
      <span aria-hidden="true">{["◒", "◉", "◇"][index]}</span><input type="checkbox" checked={checked.includes(index)} onChange={event => setChecked(event.target.checked ? [...checked, index] : checked.filter(id => id !== index))} /> {item}
    </label>)}</fieldset>
    <p><label htmlFor="gear-progress">{checked.length} / {equipment.length} contrôles effectués</label>
      <progress id="gear-progress" value={checked.length} max={equipment.length} /></p>
    <button type="button" onClick={() => {
      const now = Date.now();
      const saved = saveStorage(pointKey, now);
      setError(!saved);
      if (saved) setStamp(now);
    }}>Enregistrer un pointage local</button>
    <p role="status">{error ? 'Le navigateur n’a pas pu conserver le pointage.' :
      Number.isFinite(stamp) && Number.isFinite(new Date(stamp).getTime()) ? 'Dernier pointage local · ' + clock.format(stamp) : ''}</p>
    {children}
  </article>;
}

function readSessions() {
  const saved = readStorage(surfKey, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter(item => item && typeof item.spot === 'string' && item.spot.trim()
    && typeof item.date === 'string' && Number.isFinite(Date.parse(item.date))
    && Number.isInteger(item.duration) && item.duration >= 1 && item.duration <= 1440
    && typeof item.observation === 'string' && item.observation.trim())
    .map(item => ({ ...item, notes: typeof item.notes === 'string' ? item.notes : '' }));
}

export function Surf({ children, onSelectObservation, selectedObservation }) {
  const [entries, setEntries] = useState(readSessions);
  const [message, setMessage] = useState('');
  const [spotFilter, setSpotFilter] = useState('');
  useEffect(() => {
    function sync(event) { if (event.key === surfKey || event.key === null) setEntries(readSessions()); }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const entry = {
      spot: fields.get('spot').trim(), date: fields.get('date'), duration: Number(fields.get('duration')),
      observation: fields.get('observation'), notes: fields.get('notes').trim(),
    };
    if (!entry.spot || !Number.isFinite(Date.parse(entry.date)) || entry.date > localDate()
        || !Number.isInteger(entry.duration) || entry.duration < 1 || entry.duration > 1440) {
      setMessage('Saisissez un spot, une date passée ou actuelle et une durée valide.');
      return;
    }
    const next = [entry, ...readSessions()];
    if (!saveStorage(surfKey, next)) { setMessage('Le navigateur n’a pas pu conserver cette session.'); return; }
    setEntries(next);
    setSpotFilter('');
    form.reset();
    form.elements.date.value = localDate();
    setMessage('Session enregistrée.');
  }
  const shown = entries.filter(entry => !spotFilter || entry.spot === spotFilter).sort((a, b) => b.date.localeCompare(a.date));
  const minutes = shown.reduce((sum, entry) => sum + entry.duration, 0);
  const spots = [...new Set(entries.map(entry => entry.spot))];
  return <article className="panel surf-workshop" id="surf" tabIndex="-1">
    <Artwork name="coast" deferImage className="field-cover"><div className="field-cover-copy">
    <p className="eyebrow">2020 · Océans</p><h3>Carnet de surf</h3>
    <p>Consignez le temps passé dans l’eau et vos observations. Le carnet reste dans ce navigateur.</p>
    </div></Artwork>
    <form className="field-entry" onSubmit={submit}>
      <label htmlFor="spot">Ville et spot</label><input id="spot" name="spot" required maxLength="100" placeholder="Biarritz · Côte des Basques" />
      <div className="grid gap-2.5 min-[381px]:grid-cols-2"><div><label htmlFor="date">Date</label><input id="date" name="date" type="date" defaultValue={localDate()} max={localDate()} required /></div>
        <div><label htmlFor="duration">Durée (minutes)</label><input id="duration" name="duration" type="number" min="1" max="1440" required /></div></div>
      <fieldset className="field-observations"><legend>Indices visibles</legend>
        {['Aucune observée', 'Déchets', 'Film en surface', 'Eau trouble', 'Autre'].map((item, index) =>
          <label key={item}><input type="radio" name="observation" value={item} defaultChecked={index === 0} />
            <span aria-hidden="true">{['○', '◇', '≈', '≋', '＋'][index]}</span>{item}</label>)}
      </fieldset>
      <label htmlFor="notes">Note de terrain (facultative)</label><textarea id="notes" name="notes" rows="2" maxLength="500" />
      <button type="submit" className="primary">Enregistrer la session</button>
    </form>
    <p className="notice" role="status">{message}</p>
    <div className="log-header"><h4>Sessions enregistrées</h4><button type="button" disabled={!shown.length} onClick={() => exportSessions(shown)}>Exporter en CSV</button></div>
    {spots.length > 1 && <><label htmlFor="spot-filter">Filtrer le carnet par spot</label><select id="spot-filter" value={spotFilter} onChange={event => setSpotFilter(event.target.value)}>
      <option value="">Tous les spots</option>{spots.map(spot => <option key={spot}>{spot}</option>)}</select></>}
    <p role="status">{shown.length ? shown.length + ' session(s) · ' + minutes + ' min dans l’eau' : 'Aucune session enregistrée.'}</p>
    <ul id="surf-log">{shown.map((entry, index) => <li key={index}>
      {entry.spot} · {dateFormat.format(new Date(entry.date))} · {entry.duration} min
      <small>{entry.observation}{entry.notes && '\n' + entry.notes}</small>
      {onSelectObservation && <button type="button" className="mission-observation"
        aria-pressed={sameEvidence(selectedObservation, surfEvidence(entry, ''))}
        aria-label={'Choisir comme observation : ' + entry.spot + ' · ' + entry.date + ' · ' + entry.duration + ' min'}
        onClick={() => onSelectObservation(surfEvidence(entry, observationId()))}>Choisir comme observation</button>}
    </li>)}</ul>
    {children}
  </article>;
}
