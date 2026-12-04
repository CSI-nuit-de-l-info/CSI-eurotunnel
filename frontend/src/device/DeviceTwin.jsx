import React, { useEffect, useState } from 'react';
import { DeviceInspection } from './DeviceInspection.jsx';
import { deviceEvidence } from './deviceEvidence.js';
import { deviceId, deviceStatus, intervals, modes, timestamp } from './deviceSimulation.js';
import { useLocale } from '../i18n/LocaleProvider.jsx';

const englishAlerts = new Map([
  ['Liaison coupée : aucune nouvelle lecture reçue.', 'Link interrupted: no new reading received.'],
  ['La dernière lecture date d’avant le changement de météo.', 'The latest reading predates the change in weather.'],
  ['Batterie faible : les opérations peuvent être suspendues.', 'Low battery: operations may be suspended.'],
]);
const englishModes = { performance: 'Performance', economy: 'Economy' };

function localizeAlert(alert, locale) {
  if (locale !== 'en') return alert;
  const stale = /^Mesure ancienne : seuil de (\d+) min atteint\.$/.exec(alert);
  if (stale) return 'Old reading: ' + stale[1] + ' min threshold reached.';
  return englishAlerts.get(alert) ?? alert;
}

export function clockLabel(minute) {
  return timestamp(minute).slice(11, 16) + ' UTC';
}

function ReadingHistory({ history }) {
  const { t } = useLocale();
  const first = history[0].received;
  const span = Math.max(1, history.at(-1).received - first);
  const points = history.map(item => [42 + (item.received - first) / span * 282, 123 - item.turbidity * 3.1]);
  return <section className="ocean-history" aria-labelledby="ocean-history-title">
    <h4 id="ocean-history-title">{t('Turbidité reçue au fil du temps', 'Received turbidity over time')}</h4>
    <p className="muted">{t('Axe horizontal : heure de réception. Axe vertical : turbidité simulée en NTU.', 'Horizontal axis: reception time. Vertical axis: simulated turbidity in NTU.')}</p>
    <svg viewBox="0 0 342 154" role="img" aria-label={t('Graphique des mesures simulées reçues. Les valeurs sont détaillées dans le tableau.', 'Chart of received simulated readings. Values are detailed in the table.')}>
      {[0, 10, 20, 30].map(value => <g key={value} transform={'translate(0 ' + (123 - value * 3.1) + ')'}>
        <text x="13" y="4" fill="currentColor" fontSize="10">{value}</text>
        <path d="M 37 0 H 324" stroke="currentColor" opacity=".25" />
      </g>)}
      <polyline points={points.map(pair => pair.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" />
      {points.map(([x, y], index) => <circle key={history[index].received} cx={x} cy={y} r="3" fill="var(--accent)" />)}
      <text x="39" y="145" fill="currentColor" fontSize="10">{clockLabel(first)}</text>
      {span > 1 && <text x="324" y="145" textAnchor="end" fill="currentColor" fontSize="10">{clockLabel(history.at(-1).received)}</text>}
    </svg>
    <details>
      <summary>{t('Afficher le tableau des ', 'Show table of ')}{history.length}{' '}{t('lectures', 'readings')}</summary>
      <div className="ocean-table-scroll"><table>
        <caption>{t('Historique des lectures simulées, de la plus récente à la plus ancienne', 'Simulated reading history, newest to oldest')}</caption>
        <thead><tr><th scope="col">{t('Prélevée', 'Sampled')}</th><th scope="col">{t('Reçue', 'Received')}</th><th scope="col">NTU</th></tr></thead>
        <tbody>{[...history].reverse().map(item => <tr key={item.received}>
          <td>{clockLabel(item.taken)}</td><td>{clockLabel(item.received)}</td><td>{item.turbidity}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

export function DeviceTwin({ state, dispatch, mission, part, onPart }) {
  const { t, locale, formatNumber } = useLocale();
  const [playing, setPlaying] = useState(false);
  const status = deviceStatus(state);
  const evidence = deviceEvidence(state);
  const mode = modes[state.mode];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 850);
    return () => window.clearInterval(timer);
  }, [dispatch, playing]);

  function recordEvidence() {
    setPlaying(false);
    mission.onSelect(evidence, { mode: state.mode, reportEvery: state.reportEvery, weather: state.weather, connected: state.connected });
  }

  return <article className="panel ocean-twin" id="oceanguard" tabIndex="-1" aria-labelledby="ocean-title">
    <p className="eyebrow">{t('2046 · Innovation fictive · Données simulées', '2046 · Fictional innovation · Simulated data')}</p>
    <h3 id="ocean-title">OceanGuard 2046</h3>
    <a href="#maquette">{t('Voir la bouée dans la maquette', 'View the buoy in the model')}</a>
    <p>{t('Une bouée à panneau solaire, batterie, capteur optique et liaison radio. Elle mesure la turbidité, une indication de la quantité de particules en suspension. Un relevé peut orienter un prélèvement, mais ne suffit pas à déterminer si l’eau est sûre.', 'A buoy with a solar panel, battery, optical sensor and radio link. It measures turbidity, an indication of suspended particles. A reading can guide sampling, but cannot determine whether the water is safe.')}</p>
    <DeviceInspection state={state} part={part} onPart={onPart} />
    <dl className="ocean-metrics">
      <div><dt>{t('Horloge simulée', 'Simulated clock')}</dt><dd><time dateTime={timestamp(state.minute)}>{clockLabel(state.minute)}</time></dd></div>
      <div><dt>{t('Batterie', 'Battery')}</dt><dd>{formatNumber(state.battery / 1000, { style: 'percent', maximumFractionDigits: 1 })}</dd></div>
      <div><dt>{t('Liaison radio', 'Radio link')}</dt><dd>{state.connected ? t('Active', 'Active') : t('Coupée', 'Disconnected')}</dd></div>
      <div><dt>{t('Mode', 'Mode')}</dt><dd>{t(mode.label, englishModes[state.mode])}</dd></div>
    </dl>
    <div className="ocean-grid">
      <section aria-labelledby="ocean-controls-title">
        <h4 id="ocean-controls-title">{t('Piloter ', 'Operate ')}{deviceId}</h4>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="primary" onClick={() => setPlaying(value => !value)}>{playing ? t('Mettre en pause', 'Pause') : t('Lire la simulation', 'Play simulation')}</button>
          <button type="button" onClick={() => { setPlaying(false); dispatch({ type: 'tick' }); }}>{t('Avancer de 1 min', 'Advance 1 min')}</button>
          <button type="button" onClick={() => { setPlaying(false); dispatch({ type: 'reset' }); }}>{t('Réinitialiser la bouée', 'Reset buoy')}</button>
        </div>
        <label htmlFor="ocean-mode">{t('Mode de fonctionnement', 'Operating mode')}</label>
        <select id="ocean-mode" value={state.mode} onChange={event => dispatch({ type: 'mode', value: event.target.value })}>
          {Object.entries(modes).map(([id, settings]) => <option key={id} value={id}>{t(settings.label, englishModes[id])}</option>)}
        </select>
        <label htmlFor="ocean-interval">{t('Intervalle de transmission', 'Transmission interval')}</label>
        <select id="ocean-interval" value={state.reportEvery} onChange={event => dispatch({ type: 'interval', value: Number(event.target.value) })}>
          {intervals.map(interval => <option key={interval} value={interval}>{t('Toutes les ', 'Every ')}{interval}{' '}{t('minutes simulées', 'simulated minutes')}</option>)}
        </select>
        <p className="muted">{t('Le capteur prélève toutes les ', 'The sensor samples every ')}{mode.sampleEvery}{t(' min dans ce mode. Transmettre souvent rend le relevé plus frais et coûte plus d’énergie. Sous l’averse, le panneau ne recharge pas la batterie.', ' min in this mode. Frequent transmissions keep readings fresher and cost more energy. In the downpour, the panel does not recharge the battery.')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={state.weather === 'storm'}
            onClick={() => dispatch({ type: 'weather', value: state.weather === 'storm' ? 'calm' : 'storm' })}>{t('Forte pluie', 'Heavy rain')}</button>
          <button type="button" onClick={() => dispatch({ type: 'connection', value: !state.connected })}>
            {state.connected ? t('Couper la liaison', 'Disconnect link') : t('Rétablir la liaison', 'Reconnect link')}
          </button>
        </div>
      </section>
      <div>
        <section className="ocean-latest" aria-labelledby="ocean-read-title">
          <h4 id="ocean-read-title">{t('Dernière lecture reçue', 'Latest received reading')}</h4>
          <strong>{status.reading.turbidity} NTU</strong> · {status.recent ? t('Récente pour le scénario actuel', 'Recent for the current scenario') : t('À ne pas utiliser comme lecture actuelle', 'Do not use as the current reading')}
          <p>{t('Prélevée à ', 'Sampled at ')}{clockLabel(status.reading.taken)} · {t('reçue à ', 'received at ')}{clockLabel(status.reading.received)} · {t('âge ', 'age ')}{status.age} {t('min', 'min')}</p>
          <p className="muted">{t('Fenêtre du scénario : ', 'Scenario window: ')}{status.freshFor} {t('min · conditions au prélèvement : ', 'min · conditions when sampled: ')}{status.reading.weather === 'storm' ? t('averse', 'downpour') : t('temps calme', 'calm weather')}.</p>
          <div className="ocean-alerts" role="status">
            {status.alerts.length ? <ul>{status.alerts.map(alert => <li key={alert}>{localizeAlert(alert, locale)}</li>)}</ul> : <p>{t('Aucune alerte.', 'No alerts.')}</p>}
          </div>
        </section>
        <ReadingHistory history={state.history} />
      </div>
    </div>
    {mission && <section className="mission-activity">
      <p className="eyebrow">{t('Mission · Interpréter les mesures', 'Mission · Interpret the readings')}</p>
      <p>{t('Ajoutez un relevé récent ou documentez ce qui manque. La pièce conserve l’état de la bouée au moment de votre sélection.', 'Add a recent reading or document what is missing. The evidence preserves the buoy state at the time you select it.')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={recordEvidence}>{status.recent ? t('Ajouter la mesure récente', 'Add recent reading') : t('Ajouter la lacune de transmission', 'Add transmission gap')}</button>
        {mission.selected && <button type="button" className="primary" onClick={() => { setPlaying(false); mission.onContinue(); }}>{t('Continuer vers l’enquête', 'Continue to investigation')}</button>}
      </div>
      {mission.selected && <p role="status">{t('Instantané enregistré (indépendant de la simulation en cours) · ', 'Snapshot saved (independent from the current simulation) · ')}{mission.selected.evidence.type === 'measurement' ? t('mesure simulée', 'simulated reading') : t('lacune simulée', 'simulated gap')} · {t(mission.selected.evidence.scenario, mission.selected.evidence.weather === 'storm' || mission.selected.evidence.scenario === 'Averse en cours' ? 'Rain in progress' : 'Calm weather')} · {t(modes[mission.selected.config.mode].label, englishModes[mission.selected.config.mode])}, {t('transmission toutes les ', 'transmission every ')}{mission.selected.config.reportEvery} {t('min.', 'min.')}</p>}
      <a className="mission-index-link" href="#mission-navigation">{t('Étapes de la mission', 'Mission steps')}</a>
    </section>}
  </article>;
}
