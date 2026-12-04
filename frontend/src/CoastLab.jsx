import React, { useEffect, useReducer, useRef, useState } from 'react';
import { useLocale } from './i18n/LocaleProvider.jsx';
import { DeviceTwin } from './device/DeviceTwin.jsx';
import { deviceReducer, initialDevice } from './device/deviceSimulation.js';

function inspectDevice() {
  const dashboard = document.getElementById('oceanguard');
  dashboard.focus({ preventScroll: true });
  dashboard.scrollIntoView({ block: 'start' });
}

const actions = t => ({
  dunes: { label: t("Restaurer les dunes", "Restore the dunes"), detail: t("Les plantes retiennent le sable et la dune laisse plus de place au recul du rivage.", "Plants hold the sand in place, and the dune gives the shoreline more room to retreat.") },
  buoys: { label: t("Poser des balises", "Place monitoring buoys"), detail: t("Les balises aident à cibler des prélèvements après une pluie.", "The buoys help identify where to take samples after rain.") },
  solar: { label: t("Outiller le port", "Equip the harbour"), detail: t("Des panneaux alimentent les équipements du port et les relais des balises.", "Solar panels power equipment in the harbour and the buoys’ relay stations.") },
});
const plans = {
  baseline: { dunes: false, buoys: false, solar: false },
  habitat: { dunes: true, buoys: false, solar: false },
  observed: { dunes: true, buoys: true, solar: true },
};
const names = t => ({ baseline: t("Rivage actuel", "Current shore"), habitat: t("Dunes restaurées", "Restored dunes"), observed: t("Rivage équipé", "Equipped shore") });

function Map({ settings }) {
  const { t } = useLocale();
  return <div className={settings.weather === 'storm' ? 'coast-map storm' : 'coast-map'} role="img"
    aria-label={t("Vue de dessus : port, plage et océan. ", "Top view: harbour, beach and ocean. ") + Object.entries(actions(t)).map(([id, action]) => action.label + ' : ' + (settings[id] ? t("actif.", "enabled.") : t("inactif.", "disabled."))).join(' ')}>
    <svg viewBox="0 0 560 260" aria-hidden="true" className="coast-contours"><path d="M0 70Q120 20 176 100T305 130V260H0Z" fill="#71988a" /><path d="M304 0Q240 50 305 130T305 260" fill="none" stroke="#c9d6ae" strokeWidth="14"/><path d="M334 110h114v17H334z" fill="#b8a17c"/><path d="M365 45h176m-159 35h129m-144 89h190m-192 32h112" stroke="#a7d8d8" strokeDasharray="10 8"/></svg><span className="coast-map-port">{t("Port", "Harbour")}</span><span className="coast-map-ocean">{t("Océan", "Ocean")}</span>
    {settings.dunes && <span className="coast-map-dunes">Dunes</span>}
    {settings.buoys && <span className="coast-map-buoys">{t("Balises", "Monitoring buoys")}</span>}
    {settings.solar && <span className="coast-map-solar">{t("Solaire", "Solar panels")}</span>}
  </div>;
}

export function CoastLab({ mission }) {
  const { t } = useLocale();
  const coastActions = actions(t);
  const coastNames = names(t);
  const [settings, setSettings] = useState(plans.baseline);
  const [device, dispatchDevice] = useReducer(deviceReducer, null, initialDevice);
  const [part, setPart] = useState('antenna');
  const { weather, connected } = device;
  const lowBattery = device.battery <= 150;
  const [stage, setStage] = useState('waiting');
  const [mode, setMode] = useState('3d');
  const host = useRef(null);
  const model = useRef(null);

  useEffect(() => {
    if (mode !== '3d') return;
    let active = true;
    let observer;
    let instance;
    function fallback() {
      if (active) setStage('fallback');
    }
    async function mount() {
      try {
        const { makeCoast } = await import('./coastScene.js');
        if (!active) return;
        instance = makeCoast(host.current, fallback, inspectDevice);
        model.current = instance;
        setStage('ready');
      } catch {
        fallback();
      }
    }
    const surface = host.current;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          mount();
        }
      }, { rootMargin: '180px' });
      observer.observe(surface);
    } else {
      mount();
    }
    return () => {
      active = false;
      observer?.disconnect();
      instance?.dispose();
      model.current = null;
    };
  }, [mode]);

  useEffect(() => {
    if (stage === 'ready') model.current?.update({ ...settings, weather, connected, lowBattery, part });
  }, [settings, stage, weather, connected, lowBattery, part]);

  const preset = Object.keys(plans).find(key => Object.keys(coastActions).every(id => plans[key][id] === settings[id]));
  const is3d = mode === '3d' && stage === 'ready';
  const showMap = mode === 'map' || stage === 'fallback';
  function changeMode() {
    setStage('waiting');
    setMode(mode === '3d' ? 'map' : '3d');
  }
  const summary = weather === 'storm'
    ? settings.buoys ? t("Après l’averse, les balises donnent des repères pour organiser un contrôle.", "After the downpour, the monitoring buoys help plan where to check conditions.") : t("Après l’averse, OceanGuard offre un point de suivi. Sans les autres balises, le port dispose de moins de points de comparaison.", "OceanGuard provides one monitoring point after the downpour. Without the other buoys, the harbour has fewer points to compare.")
    : settings.dunes ? t("Les dunes forment une zone tampon entre la plage et le port.", "The dunes form a buffer between the beach and the harbour.") : t("Entre le port et la plage, le rivage a peu de place pour reculer.", "The shore has little room to retreat between the harbour and the beach.");
  return <section className="coast-section section" id="maquette" aria-labelledby="coast-title">
    <div className="wrap">
      <p className="eyebrow">{t("Atelier 3D · Fiction prospective · 2046", "3D workshop · Future fiction · 2046")}</p>
      <h2 id="coast-title">{t("Dessinez le rivage", "Design the shoreline")}</h2>
      <p className="muted max-w-[58ch]">{t("Composez un littoral, explorez la maquette et déclenchez une averse pour voir comment votre aménagement réagit.", "Design a shoreline, explore the model and trigger a downpour to see how your design responds.")}</p>
      <div className="coast-layout grid gap-4 min-[850px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="coast-display">
          <figure className="m-0">
            <div className="coast-stage">
              {mode === '3d' && <div className="coast-canvas" ref={host} hidden={showMap} />}
              {showMap && <>
                <Map settings={{ ...settings, weather }} />
                <button type="button" className="ocean-map-marker" onClick={inspectDevice}>OceanGuard</button>
              </>}
              {mode === '3d' && stage === 'waiting' && <p className="coast-loading" role="status">{t("Préparation de la maquette…", "Preparing the model…")}</p>}
              <span className="coast-caption" aria-hidden="true">{weather === 'storm' ? t("Après une forte pluie", "After heavy rain") : t("Temps calme", "Calm weather")} · {preset ? coastNames[preset] : t("Aménagement personnalisé", "Custom design")}</span>
            </div>
            <figcaption className="sr">{weather === 'storm'
              ? t("Maquette fictive : forte pluie.", "Fictional model: heavy rain.")
              : t("Maquette fictive : temps calme.", "Fictional model: calm weather.")} {t("Inspectez la bouée OceanGuard avec le bouton ci-dessous.", "Use the button below to inspect the OceanGuard buoy.")}</figcaption>
          </figure>
          <div className="coast-camera flex flex-wrap items-center gap-2" role="group" aria-label={t("Vue du rivage", "Shoreline view")}>
            {is3d && <>
              <button type="button" onClick={() => model.current.rotate(1)} aria-label={t("Tourner la vue à gauche", "Rotate view left")}>{t("Gauche", "Left")}</button>
              <button type="button" onClick={() => model.current.rotate(-1)} aria-label={t("Tourner la vue à droite", "Rotate view right")}>{t("Droite", "Right")}</button>
              <button type="button" onClick={() => model.current.focusDevice()}>{t("Gros plan sur la bouée", "Zoom in on the buoy")}</button>
              <button type="button" onClick={() => model.current.reset()}>{t("Vue initiale", "Reset view")}</button>
            </>}
            <button type="button" onClick={inspectDevice}>{t("Inspecter OceanGuard", "Inspect OceanGuard")}</button>
            {stage !== 'fallback' && <button type="button" onClick={changeMode}>{mode === '3d' ? t("Vue de dessus", "Top view") : t("Revenir en 3D", "Back to 3D")}</button>}
          </div>
          {is3d && <p className="coast-tip">{t("Faites glisser la maquette ou utilisez les boutons pour la faire pivoter.", "Drag the model or use the buttons to rotate it.")}</p>}
          {stage === 'fallback' && <p className="coast-tip" role="status">{t("La 3D est indisponible sur cet appareil. La vue de dessus reste interactive.", "The 3D view is unavailable. You can still use the interactive top view.")}</p>}
        </div>
        <div className="panel coast-controls">
          <fieldset>
            <legend>{t("Point de départ", "Starting point")}</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(coastNames).map(([id, label]) => <button key={id} type="button" aria-pressed={preset === id}
                onClick={() => setSettings(previous => ({ ...previous, ...plans[id] }))}>{label}</button>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t("Aménagements", "Design options")}</legend>
            {Object.entries(coastActions).map(([id, action]) => <label key={id} className="coast-option">
              <input type="checkbox" checked={settings[id]} onChange={event => {
                const enabled = event.target.checked;
                setSettings(previous => ({ ...previous, [id]: enabled }));
              }} />
              <span><strong>{action.label}</strong><small>{action.detail}</small></span>
            </label>)}
          </fieldset>
          <fieldset>
            <legend>{t("Météo", "Weather")}</legend>
            <div className="flex flex-wrap gap-2">
              {[['calm', t("Temps calme", "Calm weather")], ['storm', t("Forte pluie", "Heavy rain")]].map(([id, label]) => <button key={id} type="button"
                aria-pressed={weather === id} onClick={() => dispatchDevice({ type: 'weather', value: id })}>{label}</button>)}
            </div>
          </fieldset>
          <p className="coast-summary" role="status">{summary}</p>
          <a href="#enquete">{t("Poursuivre avec l’enquête sur l’eau", "Continue to the water investigation")}</a>
        </div>
      </div>
      <DeviceTwin state={device} dispatch={dispatchDevice} mission={mission} part={part} onPart={setPart} />
    </div>
  </section>;
}
