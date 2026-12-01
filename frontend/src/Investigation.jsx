import React, { useEffect, useRef, useState } from 'react';
import { museum } from './data/museum.js';
import { deviceCaseGuidance } from './device/deviceEvidence.js';
import { MissionEvidence } from './mission/Mission.jsx';

function Evidence({ items, headingRef, onDecide }) {
  const [opened, setOpened] = useState([]);
  return <div className="investigation-evidence">
    <div className="evidence-header"><h4 tabIndex="-1" ref={headingRef}>Pièces du dossier</h4><span aria-live="polite">{opened.length} / {items.length} consultées</span></div>
    {items.map(item => <details key={item.id} onToggle={event => {
      if (event.currentTarget.open) setOpened(previous => previous.includes(item.id) ? previous : [...previous, item.id]);
    }}>
      <summary>
        <span className="evidence-entry"><span className="evidence-time">{item.time}</span><span>{item.title}</span></span>
        {opened.includes(item.id) && <span className="evidence-seen" aria-label="Consultée">✓</span>}
      </summary>
      <p>{item.detail}</p>
    </details>)}
    {onDecide && <button type="button" onClick={onDecide}>Passer à la décision</button>}
  </div>;
}

export function Investigation({ onComplete, mission }) {
  const [stage, setStage] = useState(() => mission?.checkpoint?.stage ?? null);
  const [selected, setSelected] = useState('');
  const [history, setHistory] = useState(() => mission?.checkpoint?.history ?? []);
  const [result, setResult] = useState(() => mission?.checkpoint?.result ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState(() => mission?.checkpoint?.source ?? null);
  const restored = useRef(Boolean(mission?.checkpoint));
  const focus = useRef(null);
  const evidenceHeading = useRef(null);
  const journal = useRef(null);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const choice = stage?.choices.find(item => item.id === selected);
  const deviceGuidance = mission ? deviceCaseGuidance(mission.deviceEvidence) : null;
  const adjustedPreview = deviceGuidance && stage?.id === 'signalement' && choice?.id === 'observation'
    ? choice.preview + ' ' + deviceGuidance.publication : choice?.preview;

  function show(element) {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest' });
  }

  useEffect(() => {
    if (restored.current) { restored.current = false; return; }
    if (result) show(focus.current);
    else if (stage) show(evidenceHeading.current);
  }, [stage, result]);

  async function start() {
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const { data, source } = await museum.investigation({ signal: controller.signal });
      if (controller.signal.aborted) return;
      mission?.onRestart();
      setHistory([]);
      setStage(data);
      setSource(source);
      setSelected('');
      setResult(null);
    } catch {
      if (!controller.signal.aborted) setError('Le dossier n’a pas pu être chargé. Réessayez.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !choice) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const { data: outcome, source: resultSource } = await museum.resolve(
        { stage: stage.id, choice: choice.id },
        { mode: source === 'offline' ? 'offline' : 'auto', signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setSource(resultSource);
      const nextHistory = [...history, { stageId: stage.id, choiceId: choice.id, stage: stage.title, choice: choice.label, feedback: outcome.feedback }];
      setHistory(nextHistory);
      mission?.onCheckpoint({ stage, result: outcome, source: resultSource, history: nextHistory });
      setResult(outcome);
      if (!outcome.next) onComplete();
    } catch (error) {
      if (controller.signal.aborted) return;
      setError(error.code === 'rejected'
        ? 'Ce choix a été refusé. Vérifiez votre sélection ou rouvrez le dossier.'
        : 'Le dossier et la démonstration ne répondent pas. Votre choix est conservé.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function continueVisit() {
    setStage(result.next);
    setSelected('');
    setResult(null);
  }

  return <section className="investigation section" id="enquete" tabIndex="-1">
    <div className="wrap">
      <p className="eyebrow">Enquête · Fiction prospective · 2046</p><h2>Une plage sous surveillance</h2>
      <div className="investigation-grid mt-7 grid items-start gap-[clamp(1rem,5vw,4rem)] min-[651px]:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div>
          <p>Vous tenez le registre public d’un atlas du littoral. Ouvrez les pièces du dossier pour comprendre ce qui s’est passé, puis choisissez la publication que les habitants verront.</p>
          {mission && <div className="mission-activity">
            <p className="eyebrow">Pièce associée au voyage</p>
            <p>Comme au Namib, vérifiez quand et où l’information a été recueillie avant de l’utiliser. Le dossier du scénario garde ses propres pièces.</p>
            <MissionEvidence evidence={mission.observation} />
            <MissionEvidence evidence={mission.deviceEvidence} />
            <p className="decision-feedback">{deviceGuidance.instruction}</p>
            <a className="mission-index-link" href="#mission-navigation">Étapes de la mission</a>
          </div>}
          {stage && <Evidence key={stage.id} items={stage.evidence} headingRef={evidenceHeading}
            onDecide={result ? undefined : () => show(focus.current)} />}
          {history.length > 0 && <details className="investigation-log" ref={journal}><summary>Journal des décisions ({history.length})</summary>
            <ol>{history.map(item => <li key={item.stage}><strong>{item.stage}</strong><p>{item.choice}</p><p className="muted">{item.feedback}</p></li>)}</ol>
          </details>}
        </div>
        <div className="panel investigation-console">
          <p className="eyebrow">Atlas du littoral · Dossier interactif</p>
          {source === 'offline' && <p className="case-mode" role="status">
            <strong>Démonstration hors ligne.</strong> Les décisions de ce dossier sont traitées sur cet appareil.
          </p>}
          {stage && <div className="case-progress">
            <p className="case-step">{history.length === 2 ? 'Bilan' : 'Étape ' + (result ? history.length : history.length + 1) + ' sur 2'}</p>
            <label htmlFor="case-progress">{history.length} / 2 décisions publiées</label>
            <progress id="case-progress" value={history.length} max={2} />
          </div>}
          {!stage ? <><h3>Ouvrir le dossier</h3><p>Une observation vient d’arriver et la commune attend votre publication.</p>
            <button type="button" className="primary" disabled={busy} onClick={start}>{busy ? 'Chargement…' : 'Commencer l’enquête'}</button></> :
            result ? <div className="scene" key={stage.id + '-result'}>
              {result.outcome && <p className="eyebrow">Enquête terminée</p>}
              <h3 ref={focus} tabIndex="-1">{result.outcome || 'Conséquence de votre choix'}</h3>
              <p className="decision-feedback">{result.feedback}</p>
              {deviceGuidance && stage.id === 'signalement' && history.at(-1)?.choiceId === 'observation'
                && <p><strong>Suite publiée dans l’atlas</strong><br />{deviceGuidance.publication}</p>}
              {result.next
                ? <button type="button" className="primary" onClick={continueVisit}>Poursuivre le dossier</button>
                : <div className="case-actions">
                  <button type="button" className="primary" onClick={() => {
                    journal.current.open = true;
                    show(journal.current.querySelector('summary'));
                  }}>Relire mes décisions</button>
                  <button type="button" disabled={busy} onClick={start}>Rejouer l’enquête</button>
                </div>}
            </div> : <form className="scene" key={stage.id} onSubmit={submit}>
              <h3 ref={focus} tabIndex="-1">{stage.title}</h3><p>{stage.prompt}</p>
              <button type="button" className="case-back" onClick={() => show(evidenceHeading.current)}>Revenir aux pièces</button>
              <fieldset disabled={busy}><legend>Choisissez une publication</legend>
                {stage.choices.map(item => <label className="choice" key={item.id}>
                  <input type="radio" name="decision" value={item.id} checked={selected === item.id} onChange={() => setSelected(item.id)} required />
                  <span>{item.label}</span></label>)}
              </fieldset>
              <div className="case-preview" aria-live="polite" aria-atomic="true">
                {choice ? <><strong>Aperçu dans l’atlas</strong><p>{adjustedPreview}</p></> : <p className="muted">Choisissez une option pour prévisualiser la publication.</p>}
              </div>
              <button className="primary" type="submit" disabled={busy || !choice}>{busy ? 'Publication…' : 'Publier dans l’atlas'}</button>
            </form>}
          <p className="notice" role="status">{error}</p>
        </div>
      </div>
    </div>
  </section>;
}
