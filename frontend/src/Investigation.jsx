import React, { useEffect, useRef, useState } from 'react';
import { museum } from './data/museum.js';
import { caseStageView, decisionRecord, publicationPlan } from './investigation/atlasDecisions.js';
import { evaluateEvidence } from './investigation/evaluateEvidence.js';
import { MissionEvidence } from './mission/Mission.jsx';
import { useLocale } from './i18n/LocaleProvider.jsx';
import { localizeDecision, localizeStage } from './i18n/science.js';
import { localizeAtlasRecord, localizeAtlasText } from './i18n/atlas.js';

function Evidence({ items, headingRef, onDecide }) {
  const { t } = useLocale();
  const [opened, setOpened] = useState([]);
  return <div className="investigation-evidence dossier-evidence">
    <div className="evidence-header"><h4 tabIndex="-1" ref={headingRef}>{t('Pièces du dossier', 'Case evidence')}</h4><span aria-live="polite">{opened.length} / {items.length} {t('consultées', 'reviewed')}</span></div>
    {items.map(item => <details key={item.id} data-piece={item.id.includes("lab") ? "lab" : "archive"} onToggle={event => {
      if (event.currentTarget.open) setOpened(previous => previous.includes(item.id) ? previous : [...previous, item.id]);
    }}>
      <summary>
        <span className="evidence-entry"><span className="evidence-time">{item.time}</span><span>{item.title}</span></span>
        {opened.includes(item.id) && <span className="evidence-seen" aria-label={t('Consultée', 'Reviewed')}>✓</span>}
      </summary>
      <p>{item.detail}</p>
    </details>)}
    {onDecide && <button type="button" onClick={onDecide}>{t('Passer à la décision', 'Go to the decision')}</button>}
  </div>;
}

export function Investigation({ onComplete, mission }) {
  const { locale, t } = useLocale();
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
  const context = mission ? evaluateEvidence(mission) : null;
  const canonicalView = stage ? caseStageView(stage, context, history) : null;
  const stagedView = stage ? caseStageView(localizeStage(stage, locale), context, history) : null;
  const view = stagedView && locale === 'en' ? {
    ...localizeAtlasRecord(stagedView, locale, ['title', 'prompt']),
    evidence: stagedView.evidence.map(item => localizeAtlasRecord(item, locale, ['time', 'title', 'detail'])),
    choices: stagedView.choices.map(item => localizeAtlasRecord(item, locale, ['label', 'preview'])),
  } : stagedView;
  const choice = canonicalView?.choices.find(item => item.id === selected);
  const displayedChoice = view?.choices.find(item => item.id === selected);
  const plan = displayedChoice ? localizeAtlasRecord(publicationPlan(stage.id, displayedChoice, context, history),
    locale, ['wording', 'consequence', 'reasoning', 'alternative', 'ending']) : null;
  const displayHistory = history.map(item => localizeDecision(item, locale));
  const lastDecision = displayHistory.at(-1);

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
      if (!controller.signal.aborted) setError('load');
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
      const nextHistory = [...history, decisionRecord(stage, choice, outcome, context, history)];
      setHistory(nextHistory);
      mission?.onCheckpoint({ stage, result: outcome, source: resultSource, history: nextHistory });
      setResult(outcome);
      if (!outcome.next && !mission) onComplete({ history: nextHistory, source: resultSource });
    } catch (error) {
      if (controller.signal.aborted) return;
      setError(error.code === 'rejected' ? 'rejected' : 'unavailable');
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
      <header className="dossier-cover">
        <div><p className="eyebrow">{t('Atlas du littoral · Dossier fictif · 2046', 'Coastal Atlas · Fictional case · 2046')}</p><h2>{t('Une plage sous surveillance', 'A beach under observation')}</h2>
          <p>{t('Reconstituez ce qui s’est passé à la jetée avant de publier.', 'Find out what happened at the pier before publishing.')}</p></div>
        <svg viewBox="0 0 300 140" aria-hidden="true" fill="none" stroke="currentColor"><path d="M0 105Q57 48 118 91T300 37M0 119Q61 66 124 103T300 52M0 135Q88 90 143 120T300 71" opacity=".55"/><circle cx="178" cy="73" r="25"/><path d="M178 33v15m0 50v15m-40-40h16m49 0h16"/><circle cx="178" cy="73" r="5" fill="currentColor"/></svg>
      </header>
      <div className="investigation-grid mt-7 grid items-start gap-[clamp(1rem,5vw,4rem)] min-[651px]:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div>
          <p>{t('Vous tenez le registre public d’un atlas du littoral. Ouvrez les pièces du dossier pour comprendre ce qui s’est passé, puis choisissez la publication que les habitants verront.', 'You maintain the public record in a coastal atlas. Review the evidence, then decide what residents will see.')}</p>
          {mission && <div className="mission-activity">
            <p className="eyebrow">{t('Pièce associée au voyage', 'Evidence from the journey')}</p>
            <p>{t('Comme au Namib, vérifiez quand et où l’information a été recueillie avant de l’utiliser. Le dossier du scénario garde ses propres pièces.', 'As in the Namib, check when and where the information was collected before using it. The case has its own evidence.')}</p>
            <ol className="dossier-trail" aria-label={t('Chronologie des pièces sélectionnées', 'Timeline of selected evidence')}>
              {[mission.observation, mission.device.evidence].sort((a,b) => a.timestamp.localeCompare(b.timestamp)).map(item =>
                <li key={item.id} data-piece={item.type}><MissionEvidence evidence={item} /></li>)}
            </ol>
            <h4>{t('Ce que le dossier permet de dire', 'What the evidence supports')}</h4>
            <ul className="atlas-assessment">{context.notes.map(note => <li key={note}>{localizeAtlasText(note, locale)}</li>)}</ul>
            <a className="mission-index-link" href="#mission-navigation">{t('Étapes de la mission', 'Mission steps')}</a>
          </div>}
          {stage && <Evidence key={stage.id} items={view.evidence} headingRef={evidenceHeading}
            onDecide={result ? undefined : () => show(focus.current)} />}
          {history.length > 0 && <details className="investigation-log" ref={journal}><summary>{t('Journal des décisions', 'Decision log')} ({history.length})</summary>
            <ol>{displayHistory.map(item => <li key={item.sequence}>
              <strong>{item.stage} · {item.choice}</strong>
              <p><strong>{t('Publication', 'Publication')}</strong> {item.wording}</p>
              <p><strong>{t('Conséquence', 'Consequence')}</strong> {item.consequence}</p>
              <p><strong>{t('Pourquoi', 'Reasoning')}</strong> {item.reasoning}</p>
              <p><strong>{t('Autre action possible', 'Alternative action')}</strong> {item.alternative}</p>
              <details><summary>{t('Pièces disponibles à cette décision', 'Evidence available for this decision')}</summary>
                <ul>{item.evidence.map(record => <li key={record.id}>
                  <strong>{record.source}</strong>{record.timestamp && ' · ' + record.timestamp}
                  {record.assessment && ' · ' + record.assessment}
                  <p>{record.description}</p><p className="muted">{record.limitations}</p>
                </li>)}</ul>
              </details>
            </li>)}</ol>
          </details>}
        </div>
        <div className="panel investigation-console dossier-console">
          <p className="eyebrow">{t('Atlas du littoral · Dossier interactif', 'Coastal Atlas · Interactive case')}</p>
          {source === 'offline' && <p className="case-mode" role="status">
            <strong>{t('Démonstration hors ligne.', 'Offline demonstration.')}</strong> {t('Les décisions de ce dossier sont traitées sur cet appareil.', 'Case decisions are processed on this device.')}
          </p>}
          {stage && <div className="case-progress">
            <p className="case-step">{history.length === 2 ? t('Bilan', 'Summary') : t('Étape', 'Step') + ' ' + (result ? history.length : history.length + 1) + t(' sur 2', ' of 2')}</p>
            <label htmlFor="case-progress">{history.length} / 2 {t('décisions publiées', 'decisions published')}</label>
            <progress id="case-progress" value={history.length} max={2} />
          </div>}
          {!stage ? <><h3>{t('Ouvrir le dossier', 'Open the case')}</h3><p>{t('Une observation vient d’arriver et la commune attend votre publication.', 'A report has just arrived and the local council is waiting for your update.')}</p>
            <button type="button" className="primary" disabled={busy} onClick={start}>{busy ? t('Chargement…', 'Loading…') : t('Commencer l’enquête', 'Start the investigation')}</button></> :
            result ? <div className="scene" key={stage.id + '-result'}>
              {result.outcome && <p className="eyebrow">{t('Enquête terminée', 'Investigation complete')}</p>}
              <h3 ref={focus} tabIndex="-1">{lastDecision.ending || t('Conséquence de votre choix', 'Consequence of your choice')}</h3>
              <p className="decision-feedback">{lastDecision.consequence}</p>
              {context && <><p><strong>{t('Publié dans l’atlas', 'Published in the atlas')}</strong><br />{lastDecision.wording}</p>
                <p>{lastDecision.reasoning}</p><p className="muted">{t('Autre action possible :', 'Alternative action:')} {lastDecision.alternative}</p></>}
              {result.next
                ? <button type="button" className="primary" onClick={continueVisit}>{t('Poursuivre le dossier', 'Continue the investigation')}</button>
                : <div className="case-actions">
                  <button type="button" className="primary" onClick={() => {
                    journal.current.open = true;
                    show(journal.current.querySelector('summary'));
                  }}>{t('Relire mes décisions', 'Review my decisions')}</button>
                  <button type="button" disabled={busy} onClick={start}>{t('Rejouer l’enquête', 'Restart the investigation')}</button>
                </div>}
            </div> : <form className="scene" key={stage.id} onSubmit={submit}>
              <h3 ref={focus} tabIndex="-1">{view.title}</h3><p>{view.prompt}</p>
              <button type="button" className="case-back" onClick={() => show(evidenceHeading.current)}>{t('Revenir aux pièces', 'Return to the evidence')}</button>
              <fieldset disabled={busy}><legend>{t('Choisissez une publication', 'Choose what to publish')}</legend>
                {view.choices.map(item => <label className="choice" key={item.id}>
                  <input type="radio" name="decision" value={item.id} checked={selected === item.id} onChange={() => setSelected(item.id)} required />
                  <span>{item.label}</span></label>)}
              </fieldset>
              <div className="case-preview" aria-live="polite" aria-atomic="true">
                {displayedChoice ? <><strong>{t('Aperçu dans l’atlas', 'Atlas preview')}</strong><p>{plan?.wording ?? displayedChoice.preview}</p></> : <p className="muted">{t('Choisissez une option pour prévisualiser la publication.', 'Choose an option to preview the publication.')}</p>}
              </div>
              <button className="primary" type="submit" disabled={busy || !choice}>{busy ? t('Publication…', 'Publishing…') : t('Publier dans l’atlas', 'Publish in the atlas')}</button>
            </form>}
          <p className="notice" role="status">{{
            load: t('Le dossier n’a pas pu être chargé. Réessayez.', 'The case could not be loaded. Please try again.'),
            rejected: t('Ce choix a été refusé. Vérifiez votre sélection ou rouvrez le dossier.', 'That choice was rejected. Check your selection or reopen the case.'),
            unavailable: t('Le dossier et la démonstration ne répondent pas. Votre choix est conservé.', 'The case and the demonstration are unavailable. Your choice has been kept.'),
          }[error]}</p>
        </div>
      </div>
    </div>
  </section>;
}
