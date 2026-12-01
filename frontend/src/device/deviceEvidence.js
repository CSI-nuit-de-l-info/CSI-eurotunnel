import { deviceId, deviceStatus, timestamp } from './deviceSimulation.js';

export function deviceEvidence(state) {
  const { reading, age, recent } = deviceStatus(state);
  return {
    id: [deviceId, state.minute, state.weather, state.weatherSince, reading.taken, state.connected].join('-'),
    type: recent ? 'measurement' : 'reporting-gap',
    status: 'simulated',
    source: 'Jumeau numérique OceanGuard 2046',
    timestamp: timestamp(state.minute),
    location: 'Bouée de la jetée · littoral fictif',
    description: recent ? 'Dernier relevé reçu à la jetée.' : 'Pas de relevé applicable au scénario au moment de la sélection.',
    limitations: 'Simulation pédagogique. La turbidité seule ne permet pas d’établir une contamination ni la sécurité de l’eau.',
    deviceId, measurementType: 'turbidity',
    value: recent ? reading.turbidity : null, unit: recent ? 'NTU' : null,
    takenAt: timestamp(reading.taken), receivedAt: timestamp(reading.received),
    age, connected: state.connected, scenario: state.weather === 'storm' ? 'Averse en cours' : 'Temps calme',
    snapshotVersion: 2,
    weather: state.weather, weatherAtSample: reading.weather,
    eventAt: timestamp(state.weatherSince), sampleWeatherSince: timestamp(reading.weatherSince),
    lastValue: reading.turbidity,
  };
}
