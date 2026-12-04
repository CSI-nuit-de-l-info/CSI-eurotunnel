import React from 'react';
import { useLocale } from '../i18n/LocaleProvider.jsx';
import { modes } from './deviceSimulation.js';

const buoyParts = t => [
  ['antenna', t("Antenne", "Antenna"), t("Relie la bouée au port. Une coupure bloque les prochaines réceptions.", "Connects the buoy to the harbour. If the link drops, no new readings arrive."), [228, 48]],
  ['solar', t("Panneau solaire", "Solar panel"), t("Alimente la batterie par temps calme dans ce scénario.", "Charges the battery in calm weather in this scenario."), [146, 104]],
  ['battery', t("Batterie", "Battery"), t("Stocke l’énergie utilisée par le capteur et les transmissions.", "Stores energy for the sensor and transmissions."), [169, 163]],
  ['sensor', t("Capteur optique", "Optical sensor"), t("Mesure les particules en suspension. Il ne détermine pas si l’eau est sûre.", "Measures suspended particles. It cannot determine whether the water is safe."), [201, 261]],
  ['radio', t("Transmission", "Transmission"), t("Envoie le dernier échantillon inédit quand la liaison est active.", "Sends the most recent unsent reading while the link is active."), [241, 144]],
];

export function DeviceInspection({ state, part, onPart }) {
  const { t, formatNumber } = useLocale();
  const parts = buoyParts(t);
  const selected = parts.find(item => item[0] === part) ?? parts[0];
  const status = {
    antenna: state.connected ? t("Liaison active", "Radio link active") : t("Liaison coupée", "Radio link disconnected"),
    solar: state.weather === 'calm' ? t("Apport simulé : 2 unités par minute", "Simulated input: 2 units per minute") : t("Averse : aucun apport solaire dans ce scénario", "Downpour: no solar input in this scenario"),
    battery: formatNumber(state.battery / 1000, { style: 'percent', maximumFractionDigits: 1 }) + t(' de charge', ' charged'),
    sensor: t(`Prélèvement toutes les ${modes[state.mode].sampleEvery} minutes simulées`, `Sampling every ${modes[state.mode].sampleEvery} simulated minutes`),
    radio: t(`Envoi prévu toutes les ${state.reportEvery} minutes · ${state.history.length} lectures reçues`, `Scheduled to transmit every ${state.reportEvery} minutes · ${state.history.length} readings received`),
  };
  return <section className="device-inspection" aria-labelledby="inspect-title">
    <figure className="device-cutaway">
      <div className="device-plate">
        <svg viewBox="0 0 390 320" aria-hidden="true" fill="none">
          <path d="M35 229h320m-320 22h320m-320 22h320" stroke="#719aab" strokeDasharray="5 7"/>
          <ellipse cx="195" cy="223" rx="134" ry="34" fill="#214552" stroke="#7ec0c0"/>
          <path d="M115 186l80-38 80 38v44l-80 34-80-34Z" fill="#365760" stroke="#9bc7bd"/>
          <path d="M115 186l80 37 80-37m-80 37v40" stroke="#cfeeb5"/>
          <path d="M141 114l54-29 72 24-63 34Z" fill="#335a78" stroke="#92d6e8"/>
          <path d="M159 105l66 26m-49-34 65 26m-63 5 53-29" stroke="#92d6e8"/>
          <path d="M228 52v62m-14-51q14-17 28 0m-37-8q23-25 46 0" stroke="#78b9ff" strokeWidth="2"/>
          <rect x="154" y="150" width="42" height="26" rx="3" fill="#d4ea94"/>
          <path d="M173 154l-5 10h8l-5 8" stroke="#294941" strokeWidth="2"/>
          <rect x="224" y="131" width="36" height="26" rx="4" fill="#71b3c6"/>
          <path d="M195 264v16h15v-12" stroke="#fbdd91" strokeWidth="4"/>
          {parts.map(([id,,, [x,y]], index) => <g key={id}><circle cx={x} cy={y} r="16" fill={id === selected[0] ? '#78b9ff' : '#182833'} stroke="#78b9ff"/><text x={x} y={y + 5} textAnchor="middle" fill={id === selected[0] ? '#192621' : '#78b9ff'}>{index + 1}</text></g>)}
        </svg>
        {parts.map(([id,label,, [x,y]], index) => <button key={id} type="button" className="device-hotspot"
          style={{ left: x / 390 * 100 + '%', top: y / 320 * 100 + '%' }}
          aria-label={label} aria-pressed={id === selected[0]} onClick={() => onPart(id)}>{index + 1}</button>)}
      </div>
      <figcaption>{t("Coupe de principe · invention fictive", "Schematic cutaway · fictional invention")}</figcaption>
    </figure>
    <div><p className="eyebrow">{t("Salle des inventions · OG-2046-01", "Invention room · OG-2046-01")}</p><h4 id="inspect-title">{t("Anatomie de la bouée", "Buoy anatomy")}</h4>
      <div className="device-parts" role="group" aria-label={t("Composants de la bouée", "Buoy components")}>{parts.map(([id,label], index) =>
        <button className="component-option" key={id} type="button" aria-pressed={id === selected[0]} onClick={() => onPart(id)}>{index + 1} · {label}</button>)}</div>
      <div className="device-readout" aria-live="polite"><strong>{selected[1]}</strong><p>{selected[2]}</p><p>{status[selected[0]]}</p></div>
      <a href="#ocean-controls-title">{t("Piloter le jumeau numérique", "Operate the digital twin")}</a>
    </div>
  </section>;
}
