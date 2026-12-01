import { isResolution, isStage } from '../data/contracts.js';
import { isEvidence, sameEvidence } from './evidence.js';

export const missionKey = 'horizon2046-mission';
const version = 1;
export const stages = [
  { id: 'namib', title: 'Vérifier le signal' },
  { id: 'surf', title: 'Choisir une observation' },
  { id: 'enquete', title: 'Publier dans l’atlas' },
];

export const namibChoices = {
  wait: {
    label: 'Attendre une mesure récente et confirmer la liaison',
    feedback: 'Vous gardez le départ en attente. Une information ancienne reste utile si son heure et ses limites sont visibles. Dans l’atlas, vérifiez aussi la date de chaque pièce.',
  },
  assume: {
    label: 'Considérer la dernière mesure comme actuelle',
    feedback: 'Vous perdez de vue l’heure de la mesure. Une liaison coupée ne dit rien sur les conditions actuelles. Dans l’atlas, rendez ce manque visible avant de publier.',
  },
};

export function initialMission() {
  return { version, stage: 'namib', namibDecision: null, observation: null, checkpoint: null };
}

function validCheckpoint(value) {
  return value && isStage(value.stage) && isResolution(value.result)
    && ['online', 'offline'].includes(value.source) && Array.isArray(value.history)
    && value.history.length === (value.result.next ? 1 : 2)
    && value.history.every(item => item && ['stageId', 'choiceId', 'stage', 'choice', 'feedback'].every(key =>
      typeof item[key] === 'string' && item[key].trim().length > 0))
    && value.history[0].stageId === 'signalement'
    && value.history.at(-1).stageId === value.stage.id
    && value.stage.choices.some(choice => choice.id === value.history.at(-1).choiceId)
    && value.history.at(-1).feedback === value.result.feedback;
}

export function restoreMission(value) {
  if (value?.version !== version) return initialMission();
  const namibDecision = Object.hasOwn(namibChoices, value.namibDecision) ? value.namibDecision : null;
  const observation = namibDecision && isEvidence(value.observation) && value.observation.type === 'observation'
    ? value.observation : null;
  const checkpoint = observation && validCheckpoint(value.checkpoint) ? value.checkpoint : null;
  const restored = { version, stage: 'namib', namibDecision, observation, checkpoint };
  if (canVisit(restored, value.stage)) restored.stage = value.stage;
  return restored;
}

export function canVisit(state, stage) {
  return stage === 'namib' || (stage === 'surf' && Boolean(state.namibDecision))
    || (stage === 'enquete' && Boolean(state.namibDecision && state.observation));
}

export function missionProgress(state) {
  const completed = [];
  if (state.namibDecision) completed.push('namib');
  if (state.observation) completed.push('surf');
  if (state.checkpoint?.result.next === null) completed.push('enquete');
  return {
    completed,
    decisions: [
      ...(state.namibDecision ? [namibChoices[state.namibDecision].label] : []),
      ...(state.checkpoint?.history.map(item => item.choice) ?? []),
    ],
  };
}

export function missionReducer(state, action) {
  switch (action.type) {
    case 'visit':
      return canVisit(state, action.stage) ? { ...state, stage: action.stage } : state;
    case 'decide':
      if (!Object.hasOwn(namibChoices, action.choice) || action.choice === state.namibDecision) return state;
      return { ...state, namibDecision: action.choice, checkpoint: null };
    case 'observe':
      if (!state.namibDecision || !isEvidence(action.evidence) || action.evidence.type !== 'observation'
          || sameEvidence(state.observation, action.evidence)) return state;
      return { ...state, observation: action.evidence, checkpoint: null };
    case 'save-case':
      return state.observation && validCheckpoint(action.checkpoint) ? { ...state, checkpoint: action.checkpoint } : state;
    case 'restart-case':
      return { ...state, checkpoint: null };
    case 'reset':
      return initialMission();
    default:
      return state;
  }
}
