import { deviceId, freshnessWindow } from '../device/deviceSimulation.js';
import { isDeviceEvidence, isEvidence } from '../mission/evidence.js';
import { elevatedAt, jetty, readingRules, ruleVersion } from './atlasRules.js';

const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
const time = Date.parse;

export function evaluateEvidence({ observation, device, namibDecision }) {
  const reading = device?.evidence;
  const config = device?.config;
  const valid = isDeviceEvidence(reading) && reading.snapshotVersion === 2;
  const weather = valid ? reading.weather : config?.weather ?? 'calm';
  const window = freshnessWindow(weather);
  const atJetty = valid && reading.deviceId === deviceId && reading.location === 'Bouée de la jetée · littoral fictif';
  let classification = 'missing';
  if (atJetty) {
    if (time(reading.takenAt) < time(reading.eventAt)
      || reading.weatherAtSample !== weather || reading.sampleWeatherSince !== reading.eventAt) {
      classification = 'preEvent';
    } else if (reading.age >= window) {
      classification = 'stale';
    } else {
      classification = reading.lastValue >= elevatedAt ? 'elevated' : 'low';
    }
  }

  const observationValid = isEvidence(observation);
  const placeMatch = observationValid && normalize(observation.location) === normalize(jetty);
  const timeMatch = valid && observationValid && observation.timestamp.includes('T')
    && time(observation.timestamp) >= time(reading.eventAt) && time(observation.timestamp) <= time(reading.timestamp);
  const weatherMatch = observation?.id !== 'sample-jetee' || weather === 'storm';
  const related = Boolean(placeMatch && timeMatch && weatherMatch);
  const gap = reading?.connected === false;
  const notes = [
    readingRules[classification].label + '.',
    related ? 'Le signalement décrit le secteur et la période du scénario.' :
      'Le lieu, la date ou les conditions de l’observation ne correspond pas au dossier, ou son heure est inconnue. Conservez-la à part.',
  ];
  if (gap) notes.push('Liaison coupée : aucune nouvelle lecture n’arrive. L’heure, le lieu et la météo restent les critères pour interpréter la dernière lecture reçue.');
  if (config) notes.push('Transmission configurée toutes les ' + config.reportEvery + ' min. Fenêtre du scénario : ' + window + ' min.'
    + (config.reportEvery >= window ? ' Ce réglage peut laisser un intervalle sans relevé récent.' : ''));
  notes.push(namibDecision === 'wait'
    ? 'Comme au Namib, vous avez demandé une information datée avant de conclure.'
    : 'Au Namib, vous aviez choisi de vous fier au dernier signal. Vérifiez ici à quel moment il a été recueilli.');
  return {
    key: JSON.stringify([ruleVersion, namibDecision, observation, device]),
    namibDecision, classification, related, gap, window, notes,
    slowReporting: Boolean(config && config.reportEvery >= window),
    records: [
      ...(observationValid ? [{ ...observation, assessment: related ? 'Rattachée au scénario' : 'Conservée à part' }] : []),
      ...(reading ? [{ ...reading, assessment: readingRules[classification].label }] : []),
    ],
    eventAt: valid ? reading.eventAt : null,
    capturedAt: reading?.timestamp ?? null,
  };
}
