function presentStage(mission, id) {
  const stage = Object.hasOwn(mission, id) ? mission[id] : undefined;
  if (!stage) throw new Error('Unknown demo stage');
  return {
    id,
    title: stage.title,
    prompt: stage.prompt,
    evidence: stage.evidence,
    choices: stage.choices.map(({ id, label, preview }) => ({ id, label, preview })),
  };
}

export function createOfflineDemo({ exhibits, mission }) {
  return {
    catalogue: () => exhibits,
    investigation: () => presentStage(mission, 'signalement'),
    resolve({ stage, choice }) {
      if (!Object.hasOwn(mission, stage)) throw new Error('Unknown demo stage');
      const decision = mission[stage].choices.find(item => item.id === choice);
      if (!decision) throw new Error('Unknown demo choice');
      return {
        feedback: decision.feedback,
        outcome: decision.outcome ?? null,
        next: decision.next ? presentStage(mission, decision.next) : null,
      };
    },
  };
}
