import React, { useEffect, useRef, useState } from 'react';
import { museum } from './data/museum.js';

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

export function Investigation({ onComplete }) {
  const [stage, setStage] = useState(null);
  const [selected, setSelected] = useState('');
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState(null);
  const focus = useRef(null);
  const evidenceHeading = useRef(null);
  const journal = useRef(null);
  const choice = stage?.choices.find(item => item.id === selected);

  function show(element) {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest' });
  }

  useEffect(() => {
    if (result) show(focus.current);
    else if (stage) show(evidenceHeading.current);
  }, [stage, result]);

  async function start() {
    setBusy(true);
    setError('');
    try {
      const { data, source } = await museum.investigation();
      setHistory([]);
      setStage(data);
      setSource(source);
      setSelected('');
      setResult(null);
    } catch { setError('Le dossier n’a pas pu être chargé. Réessayez.'); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !choice) return;
    setBusy(true);
    setError('');
    try {
      const { data: outcome, source: resultSource } = await museum.resolve(
        { stage: stage.id, choice: choice.id },
        { mode: source === 'offline' ? 'offline' : 'auto' },
      );
      setSource(resultSource);
      setHistory(previous => [...previous, { stage: stage.title, choice: choice.label, feedback: outcome.feedback }]);
      setResult(outcome);
      if (!outcome.next) onComplete();
    } catch (error) {
      setError(error.code === 'rejected'
        ? 'Ce choix a été refusé. Vérifiez votre sélection ou rouvrez le dossier.'
        : 'Le dossier et la démonstration ne répondent pas. Votre choix est conservé.');
    }
    finally { setBusy(false); }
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
                {choice ? <><strong>Aperçu dans l’atlas</strong><p>{choice.preview}</p></> : <p className="muted">Choisissez une option pour prévisualiser la publication.</p>}
              </div>
              <button className="primary" type="submit" disabled={busy || !choice}>{busy ? 'Publication…' : 'Publier dans l’atlas'}</button>
            </form>}
          <p className="notice" role="status">{error}</p>
        </div>
      </div>
    </div>
  </section>;
}
