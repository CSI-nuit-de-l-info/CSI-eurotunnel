import React, { useEffect, useState } from 'react';
import { useLocale } from './i18n/LocaleProvider.jsx';
import { Artwork } from './museum/Artwork.jsx';
import { observationId, sameEvidence, surfEvidence } from './mission/evidence.js';
import { exportSessions, localDate, readStorage, saveStorage } from '../museum.js';

const scenarios = t => ({
  normal: { label: t("Départ du camp", "Leaving camp"), air: '29 °C', water: '8 L', link: t("Active", "Active"), status: t("Vérifications de départ en cours.", "Running pre-departure checks.") },
  heat: { label: t("Canicule", "Heatwave"), air: '47 °C', water: '4 L', link: t("Active", "Active"), status: t("Alerte de chaleur · Départ suspendu.", "Heat alert · Departure on hold.") },
  link: { label: t("Perte de liaison", "Link lost"), air: '33 °C', water: '6 L', link: t("Coupée", "Disconnected"), status: t("Liaison indisponible · Le pointage reste local.", "The radio link is down · Your check-in stays on this device.") },
});
const equipment = t => [t("Réserve d’eau vérifiée", "Water reserve checked"), t("Radio chargée et testée", "Radio charged and tested"), t("Itinéraire transmis au camp", "Route shared with camp")];
const pointKey = 'horizon2046-checkin';
const surfKey = 'horizon2046-sessions';

export function Expedition({ children }) {
  const { t, formatDate } = useLocale();
  const scenarioOptions = scenarios(t);
  const checks = equipment(t);
  const [scenario, setScenario] = useState('normal');
  const [checked, setChecked] = useState([]);
  const [stamp, setStamp] = useState(() => readStorage(pointKey, null));
  const [error, setError] = useState(false);
  const guided = Boolean(children);
  useEffect(() => {
    if (guided) setScenario('link');
  }, [guided]);
  const current = scenarioOptions[scenario];
  return <article className="panel expedition-workshop" id="namib" tabIndex="-1" data-scenario={scenario}>
    <Artwork name="desert" deferImage className="field-cover"><div className="field-cover-copy">
    <p className="eyebrow">{t("2018 · Exploration", "2018 · Exploration")}</p><h3>{t("Cockpit du Namib", "Namib expedition cockpit")}</h3>
    <p>{t("Préparez une sortie dans le Namib et interprétez les signaux avant de partir. Cet exercice est une simulation pédagogique.", "Prepare a trip into the Namib and interpret the signals before setting out. This is an educational simulation.")}</p>
    </div></Artwork>
    <div className="scenario-buttons mt-4 flex flex-wrap gap-2" role="group" aria-label={t("Scénarios simulés", "Simulated scenarios")}>
      {Object.entries(scenarioOptions).map(([id, item]) => <button type="button" key={id} aria-pressed={scenario === id} onClick={() => setScenario(id)}>{item.label}</button>)}
    </div>
    <dl key={scenario} className="metrics scene expedition-instruments">
      <div><dt>Air</dt><dd>{current.air}</dd></div><div><dt>{t("Eau", "Water")}</dt><dd>{current.water}</dd></div><div><dt>{t("Liaison", "Radio link")}</dt><dd>{current.link}</dd></div>
    </dl>
    <p className="notice" role="status">{current.status}</p>
    <fieldset><legend>{t("Contrôles avant départ", "Pre-departure checks")}</legend>{checks.map((item, index) => <label key={item} className="equipment-check">
      <span aria-hidden="true">{["◒", "◉", "◇"][index]}</span><input type="checkbox" checked={checked.includes(index)} onChange={event => setChecked(event.target.checked ? [...checked, index] : checked.filter(id => id !== index))} /> {item}
    </label>)}</fieldset>
    <p><label htmlFor="gear-progress">{checked.length} / {checks.length} {t("contrôles effectués", "checks completed")}</label>
      <progress id="gear-progress" value={checked.length} max={checks.length} /></p>
    <button type="button" onClick={() => {
      const now = Date.now();
      const saved = saveStorage(pointKey, now);
      setError(!saved);
      if (saved) setStamp(now);
    }}>{t("Enregistrer un pointage local", "Save a local check-in")}</button>
    <p role="status">{error ? t("Le navigateur n’a pas pu conserver le pointage.", "The browser could not save the check-in.") :
      Number.isFinite(stamp) && Number.isFinite(new Date(stamp).getTime()) ? t("Dernier pointage local · ", "Last local check-in · ") + formatDate(stamp, { dateStyle: 'short', timeStyle: 'short' }) : ''}</p>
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
  const { t, formatDate, formatNumber, locale } = useLocale();
  const observationLabels = {
    'Aucune observée': 'None observed', Déchets: 'Litter', 'Film en surface': 'Surface film', 'Eau trouble': 'Cloudy water', Autre: 'Other',
  };
  const displayObservation = value => t(value, observationLabels[value] ?? value);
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
      setMessage('invalid');
      return;
    }
    const next = [entry, ...readSessions()];
    if (!saveStorage(surfKey, next)) { setMessage('storage'); return; }
    setEntries(next);
    setSpotFilter('');
    form.reset();
    form.elements.date.value = localDate();
    setMessage('saved');
  }
  const shown = entries.filter(entry => !spotFilter || entry.spot === spotFilter).sort((a, b) => b.date.localeCompare(a.date));
  const minutes = shown.reduce((sum, entry) => sum + entry.duration, 0);
  const spots = [...new Set(entries.map(entry => entry.spot))];
  return <article className="panel surf-workshop" id="surf" tabIndex="-1">
    <Artwork name="coast" deferImage className="field-cover"><div className="field-cover-copy">
    <p className="eyebrow">{t("2020 · Océans", "2020 · Oceans")}</p><h3>{t("Carnet de surf", "Surf log")}</h3>
    <p>{t("Consignez le temps passé dans l’eau et vos observations. Le carnet reste dans ce navigateur.", "Record your time in the water and what you observe. The log stays in this browser.")}</p>
    </div></Artwork>
    <form className="field-entry" onSubmit={submit}>
      <label htmlFor="spot">{t("Ville et spot", "Town and surf spot")}</label><input id="spot" name="spot" required maxLength="100" placeholder="Biarritz · Côte des Basques" />
      <div className="grid gap-2.5 min-[381px]:grid-cols-2"><div><label htmlFor="date">Date</label><input id="date" name="date" type="date" defaultValue={localDate()} max={localDate()} required /></div>
        <div><label htmlFor="duration">{t("Durée (minutes)", "Duration (minutes)")}</label><input id="duration" name="duration" type="number" min="1" max="1440" required /></div></div>
      <fieldset className="field-observations"><legend>{t("Indices visibles", "Visible signs")}</legend>
        {['Aucune observée', 'Déchets', 'Film en surface', 'Eau trouble', 'Autre'].map((item, index) =>
          <label key={item}><input type="radio" name="observation" value={item} defaultChecked={index === 0} />
            <span aria-hidden="true">{['○', '◇', '≈', '≋', '＋'][index]}</span >{displayObservation(item)}</label>)}
      </fieldset>
      <label htmlFor="notes">{t("Note de terrain (facultative)", "Field note (optional)")}</label><textarea id="notes" name="notes" rows="2" maxLength="500" />
      <button type="submit" className="primary">{t("Enregistrer la session", "Save session")}</button>
    </form>
    <p className="notice" role="status">{({
      invalid: t("Saisissez un spot, une date passée ou actuelle et une durée valide.", "Enter a surf spot, a date up to today and a valid duration."),
      storage: t("Le navigateur n’a pas pu conserver cette session.", "The browser could not save this session."),
      saved: t("Session enregistrée.", "Session saved."),
    })[message]}</p>
    <div className="log-header"><h4>{t("Sessions enregistrées", "Saved sessions")}</h4><button type="button" disabled={!shown.length} onClick={() => exportSessions(shown)}>{t("Exporter en CSV", "Export CSV")}</button></div>
    {spots.length > 1 && <><label htmlFor="spot-filter">{t("Filtrer le carnet par spot", "Filter sessions by surf spot")}</label><select id="spot-filter" value={spotFilter} onChange={event => setSpotFilter(event.target.value)}>
      <option value="">{t("Tous les spots", "All surf spots")}</option>{spots.map(spot => <option key={spot}>{spot}</option>)}</select></>}
    <p role="status">{shown.length ? (locale === 'en' ? `${formatNumber(shown.length)} ${shown.length === 1 ? 'session' : 'sessions'} · ${formatNumber(minutes)} min in the water` : `${formatNumber(shown.length)} ${shown.length === 1 ? 'session' : 'sessions'} · ${formatNumber(minutes)} min dans l’eau`) : t("Aucune session enregistrée.", "No sessions saved.")}</p>
    <ul id="surf-log">{shown.map((entry, index) => <li key={index}>
      {entry.spot} · {formatDate(new Date(entry.date), { dateStyle: 'medium', timeZone: 'UTC' })} · {entry.duration} min
      <small>{displayObservation(entry.observation)}{entry.notes && '\n' + entry.notes}</small>
      {onSelectObservation && <button type="button" className="mission-observation"
        aria-pressed={sameEvidence(selectedObservation, surfEvidence(entry, ''))}
        aria-label={t("Choisir comme observation : ", "Use as observation: ") + entry.spot + ' · ' + entry.date + ' · ' + entry.duration + ' min'}
        onClick={() => onSelectObservation(surfEvidence(entry, observationId()))}>{t("Choisir comme observation", "Use as observation")}</button>}
    </li>)}</ul>
    {children}
  </article>;
}
