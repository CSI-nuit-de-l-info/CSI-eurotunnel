import { evaluateEvidence } from '../investigation/evaluateEvidence.js';
import { ruleVersion } from '../investigation/atlasRules.js';
import { isResolution, isStage } from '../data/contracts.js';
import { intervals, modes } from '../device/deviceSimulation.js';
import { isDeviceEvidence, isEvidence, sameEvidence } from './evidence.js';

export const missionKey = 'horizon2046-mission';
const version = 3;
export const stages = [
  { id: 'namib', title: 'Vérifier le signal' },
  { id: 'surf', title: 'Choisir une observation' },
  { id: 'oceanguard', title: 'Interpréter OceanGuard' },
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
  return { version, stage: 'namib', namibDecision: null, observation: null, device: null, checkpoint: null, migrationNotice: false };
}

function validCheckpoint(value, state) {
  if (!value) return false;
  const contextKey = evaluateEvidence(state).key;
  return isStage(value.stage) && isResolution(value.result)
    && ['online', 'offline'].includes(value.source) && Array.isArray(value.history)
    && value.history.length === (value.result.next ? 1 : 2)
    && value.history.every(item => item && ['stageId', 'choiceId', 'stage', 'choice', 'feedback'].every(key =>
      typeof item[key] === 'string' && item[key].trim().length > 0))
    && value.history.every((item, index) => item.sequence === index + 1 && item.ruleVersion === ruleVersion
      && item.contextKey === contextKey && Array.isArray(item.evidence) && item.evidence.length > 0
      && item.evidence.every(record => record && ['source', 'description', 'limitations'].every(key => typeof record[key] === 'string'))
      && ['wording', 'consequence', 'reasoning', 'alternative'].every(key => typeof item[key] === 'string' && item[key].length > 0))
    && value.history[0].stageId === 'signalement'
    && value.history.at(-1).stageId === value.stage.id
    && value.stage.choices.some(choice => choice.id === value.history.at(-1).choiceId)
    && value.history.at(-1).feedback === value.result.feedback;
}

function validDevice(value) {
  const config = value?.config;
  return isDeviceEvidence(value?.evidence) && config && Object.hasOwn(modes, config.mode)
    && intervals.includes(config.reportEvery) && ['calm', 'storm'].includes(config.weather)
    && config.connected === value.evidence.connected;
}

export function restoreMission(value) {
  if (![1, 2, version].includes(value?.version)) return initialMission();
  const namibDecision = Object.hasOwn(namibChoices, value.namibDecision) ? value.namibDecision : null;
  const observation = namibDecision && isEvidence(value.observation) && value.observation.type === 'observation'
    ? value.observation : null;
  const device = value.version !== 1 && observation && validDevice(value.device) ? value.device : null;
  const restored = { version, stage: 'namib', namibDecision, observation, device, checkpoint: null,
    migrationNotice: value.migrationNotice === true || (value.version !== version && Boolean(value.checkpoint)) };
  if (value.version === version && device && validCheckpoint(value.checkpoint, restored)) restored.checkpoint = value.checkpoint;
  const savedStage = value.version !== version && value.stage === 'enquete' ? 'oceanguard' : value.stage;
  if (canVisit(restored, savedStage)) restored.stage = savedStage;
  return restored;
}

export function canVisit(state, stage) {
  return stage === 'namib' || (stage === 'surf' && Boolean(state.namibDecision))
    || (stage === 'oceanguard' && Boolean(state.observation))
    || (stage === 'enquete' && Boolean(state.device));
}

export function missionProgress(state) {
  const completed = [];
  if (state.namibDecision) completed.push('namib');
  if (state.observation) completed.push('surf');
  if (state.device) completed.push('oceanguard');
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
    case 'record-device': {
      const device = { evidence: { ...action.evidence }, config: { ...action.config } };
      if (!state.observation || !validDevice(device) || JSON.stringify(device) === JSON.stringify(state.device)) return state;
      return { ...state, device, checkpoint: null };
    }
    case 'dismiss-migration':
      return { ...state, migrationNotice: false };
    case 'save-case':
      return state.device && validCheckpoint(action.checkpoint, state) ? { ...state, checkpoint: action.checkpoint } : state;
    case 'restart-case':
      return { ...state, checkpoint: null };
    case 'reset':
      return initialMission();
    case 'restore':
      return restoreMission(action.value);
    default:
      return state;
  }
}
