import { jetty, labLimitation, readingRules, ruleVersion } from './atlasRules.js';

export function isRelevantLab(finding, context) {
  const sampled = Date.parse(finding?.timestamp);
  return finding?.type === 'document' && finding.status === 'fictional' && finding.location === jetty
    && finding.scope === 'particles' && Number.isFinite(sampled)
    && sampled >= Date.parse(context.eventAt) && sampled > Date.parse(context.capturedAt);
}

export function laboratory(context, history) {
  const ordered = history[0]?.choiceId === 'observation' && context.classification === 'elevated';
  if (!ordered || !context.capturedAt) return null;
  const sampled = Date.parse(context.capturedAt) + 12 * 60000;
  const finding = {
    id: 'atlas-lab-jetty', type: 'document', status: 'fictional', source: 'Laboratoire municipal fictif',
    timestamp: new Date(sampled).toISOString(), location: jetty,
    description: 'Le prélèvement ciblé à la jetée signale un excès local de particules par mesure optique. Aucun résultat microbiologique n’est disponible.',
    limitations: labLimitation,
    assessment: 'Fiction · prélèvement ciblé après le relevé de la bouée', scope: 'particles',
  };
  return isRelevantLab(finding, context) ? finding : null;
}

export function caseStageView(stage, context, history) {
  if (!context) return stage;
  if (stage.id === 'signalement') return {
    ...stage,
    prompt: 'Comparez les pièces de la mission. Que publiez-vous sur le signalement et sur l’état des vérifications à la jetée ?',
    evidence: [{ id: 'atlas-scope', time: 'Ouverture du dossier', title: 'Périmètre de l’atlas',
      detail: 'Les mesures, observations et résultats de laboratoire ont chacun leur lieu, leur date et leurs limites. Aucun contrôle récent du laboratoire n’est encore établi.' }],
  };
  if (stage.id === 'verification') {
    const lab = laboratory(context, history);
    return { ...stage, title: lab ? 'Le prélèvement ciblé' : 'Le suivi de la vérification',
      prompt: lab ? 'Un résultat de laboratoire fictif est arrivé. Comment le présenter dans l’atlas ?' :
        'Aucun résultat de laboratoire pertinent n’est disponible. Comment publier l’état du suivi sans laisser croire à un résultat vérifié ?',
      evidence: lab ? [{ id: 'atlas-lab-receipt', time: lab.timestamp.slice(11, 16) + ' UTC', title: 'Fiche du laboratoire fictif',
        detail: lab.description + ' ' + lab.limitations }] :
        [{ id: 'atlas-lab-pending', time: 'Après la publication', title: 'Vérification non terminée',
          detail: 'Le dossier ne contient aucune analyse de laboratoire utilisable pour cet événement.' }],
      choices: lab ? stage.choices : stage.choices.map(choice => choice.id === 'contexte'
        ? { ...choice, label: 'Publier les pièces disponibles et le contrôle attendu' } : choice),
    };
  }
  return { ...stage, evidence: stage.evidence.map(item => ({ ...item, time: 'Après la publication' })) };
}

function followUp(context) {
  if (context.classification === 'elevated' || context.classification === 'low') return readingRules[context.classification].action;
  if (context.gap) return 'Rétablir la liaison ou envoyer une équipe vérifier sur place.';
  if (context.slowReporting) return 'Raccourcir la transmission ou envoyer une équipe pour obtenir une information dans la fenêtre du scénario.';
  return readingRules[context.classification].action;
}

export function publicationPlan(stageId, choice, context, history) {
  if (!context) return null;
  const rule = readingRules[context.classification];
  const lab = stageId === 'verification' ? laboratory(context, history) : null;
  const sourceNote = context.related ? 'Le signalement reste attribué à son auteur.' :
    'L’observation fournie reste séparée du dossier faute de concordance.';
  const gapNote = context.gap ? ' Aucun nouveau relevé n’arrive pendant la coupure.' : '';
  const alternative = followUp(context);
  const namibLesson = context.namibDecision === 'wait' ? ' Vous appliquez la vérification de l’heure choisie au Namib.' :
    ' L’hypothèse faite au Namib ne permettrait pas de distinguer relevé ancien et situation actuelle.';
  if (stageId === 'signalement') {
    if (choice.id === 'observation') return {
      wording: rule.publication + gapNote + ' ' + sourceNote,
      consequence: rule.consequence + (context.gap ? ' L’interruption de transmission reste affichée.' : ''),
      reasoning: rule.label + '. Une observation ou une mesure de particules ne suffit pas à conclure sur l’eau.' + namibLesson,
      alternative: 'Attendre une vérification avant de publier un résultat. ' + alternative,
    };
    return {
      wording: 'Pollution confirmée à la jetée.',
      consequence: 'Une affirmation non vérifiée circule. Un rectificatif devient nécessaire, même si un relevé de particules est disponible.',
      reasoning: rule.label + '. Aucun élément du dossier ne justifie une alerte de pollution confirmée. ' + sourceNote,
      alternative: rule.publication + gapNote,
    };
  }
  if (stageId === 'correction') {
    return {
      ending: choice.id === 'historique' ? 'Rectificatif avec statut des relevés' : 'L’information corrigée ne suit plus le lien',
      wording: choice.id === 'historique' ? 'Rectificatif : aucune pollution n’a été confirmée pour ce dossier. ' + rule.publication + gapNote : choice.preview,
      consequence: choice.id === 'historique'
        ? 'Les lecteurs du lien d’origine découvrent l’état des preuves et la démarche retenue.'
        : 'Le lien ne documente plus l’erreur. Les copies de l’alerte continuent de circuler sans explication.',
      reasoning: 'La publication précédente affirmait une pollution sans preuve. ' + sourceNote,
      alternative: choice.id === 'historique' ? 'Diffuser aussi un lien vers le rectificatif dans la discussion de quartier.' :
        'Conserver le lien et publier un rectificatif daté.',
    };
  }
  if (choice.id === 'contexte') return {
    ending: lab ? 'Prélèvement ciblé documenté' : context.classification === 'low' ? 'Surveillance documentée' : 'Vérification en attente',
    wording: lab ? 'Le laboratoire fictif observe des particules à la jetée. Pas de résultat microbiologique. Date, lieu et méthode sont indiqués.' :
      rule.publication + gapNote + ' Aucun résultat de laboratoire pertinent n’est disponible.',
    consequence: lab ? 'Le public peut distinguer le prélèvement de laboratoire, le relevé simulé et le signalement.' :
      'L’atlas garde la vérification ouverte et explique le prochain contrôle.',
    reasoning: lab ? lab.limitations : rule.label + '. Le dossier ne peut pas assimiler l’absence de résultat à une absence de risque.',
    alternative: lab ? 'Publier d’abord un résumé avec un lien vers la fiche de prélèvement.' : alternative,
  };
  return {
    ending: lab ? 'Résultat de laboratoire sans contexte' : 'Indicateur sans résultat vérifié',
    wording: choice.preview,
    consequence: lab ? 'Le prélèvement existe, mais les lecteurs ne voient ni son heure ni ce qu’il mesure.' :
      'L’indicateur paraît définitif alors qu’une vérification reste nécessaire.',
    reasoning: lab ? lab.limitations : rule.label + '. Une couleur ne dit pas quelles pièces sont absentes.',
    alternative: lab ? 'Publier le lieu, l’heure et la méthode avec le résultat.' : alternative,
  };
}

export function decisionRecord(stage, choice, result, context, history) {
  const view = caseStageView(stage, context, history);
  const base = { stageId: stage.id, choiceId: choice.id, stage: view.title, choice: choice.label, feedback: result.feedback };
  const plan = publicationPlan(stage.id, choice, context, history);
  const lab = stage.id === 'verification' && context ? laboratory(context, history) : null;
  return {
    ...base,
    sequence: history.length + 1,
    contextKey: context?.key ?? null,
    ruleVersion,
    evidence: [
      ...view.evidence.filter(item => item.id !== 'atlas-lab-receipt').map(item => ({ id: item.id, source: 'Pièce fictive · ' + item.title, description: item.detail,
        timestamp: item.time, limitations: 'Pièce du scénario. Sa portée dépend du lieu, de la date et de la méthode décrits.' })),
      ...(context?.records ?? []),
      ...(lab ? [lab] : []),
    ],
    wording: plan?.wording ?? choice.preview,
    consequence: plan?.consequence ?? result.feedback,
    reasoning: plan?.reasoning ?? result.feedback,
    alternative: plan?.alternative ?? stage.choices.find(item => item.id !== choice.id)?.label ?? 'Attendre une vérification.',
    ending: plan?.ending ?? result.outcome,
  };
}
