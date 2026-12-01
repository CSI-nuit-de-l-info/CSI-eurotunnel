import { deviceId, deviceStatus, timestamp } from './deviceSimulation.js';

export function deviceEvidence(state) {
  const { reading, age, recent, alerts } = deviceStatus(state);
  const weather = state.weather === 'storm' ? 'Averse en cours' : 'Temps calme';
  return {
    id: deviceId + '-' + state.minute + '-' + (recent ? 'reading' : 'gap'),
    type: recent ? 'measurement' : 'reporting-gap',
    status: 'simulated',
    source: 'Jumeau numérique OceanGuard 2046',
    timestamp: timestamp(state.minute),
    location: 'Bouée de la jetée · littoral fictif',
    description: recent ? 'Une mesure récente de turbidité est disponible près de la jetée.' : alerts.join(' '),
    limitations: 'Simulation pédagogique. La turbidité seule ne permet pas d’établir une contamination, ni de conclure sur la sécurité de l’eau.',
    deviceId, measurementType: 'turbidity', value: recent ? reading.turbidity : null,
    unit: recent ? 'NTU' : null, takenAt: timestamp(reading.taken), receivedAt: timestamp(reading.received),
    age, connected: state.connected, scenario: weather,
  };
}

export function deviceCaseGuidance(evidence) {
  if (evidence.type === 'measurement') {
    return {
      instruction: 'La mesure récente fournit un point de repère près de la jetée. Demandez un prélèvement ciblé sans conclure sur la qualité de l’eau.',
      publication: 'Un relevé simulé récent est disponible à la jetée. Un prélèvement ciblé est demandé.',
    };
  }
  return {
    instruction: 'Il manque une mesure exploitable pour la météo actuelle. Demandez un contrôle sur place sans présenter la dernière lecture comme actuelle.',
    publication: 'Aucune mesure simulée récente ne permet de décrire les conditions actuelles. Un contrôle sur place est demandé.',
  };
}
