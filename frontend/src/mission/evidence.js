const types = new Set(['observation', 'measurement', 'document']);
const statuses = new Set(['fictional', 'simulated', 'visitor-provided']);
const fields = ['id', 'source', 'timestamp', 'location', 'description', 'limitations'];
const text = value => typeof value === 'string' && value.trim().length > 0;

export function isEvidence(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && fields.every(field => text(value[field])) && types.has(value.type) && statuses.has(value.status)
    && /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/.test(value.timestamp)
    && Number.isFinite(Date.parse(value.timestamp))
    && new Date(value.timestamp).toISOString().slice(0, 10) === value.timestamp.slice(0, 10);
}

export const sampleObservation = Object.freeze({
  id: 'sample-jetee', type: 'observation', source: 'Carnet fictif du musée',
  timestamp: '2046-12-03T08:12:00Z', location: 'Jetée de la plage du scénario',
  description: 'Un film brillant a été signalé à la surface de l’eau après l’averse.',
  limitations: 'Ce signalement a été écrit pour la démonstration. Il ne permet pas d’identifier la cause du film.',
  status: 'fictional',
});

export function observationId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16).padStart(8, '0')).join('');
}

export function surfEvidence(entry, id) {
  return {
    id, type: 'observation', source: 'Carnet de surf du visiteur', timestamp: entry.date,
    location: entry.spot, description: entry.observation + (entry.notes ? ' · ' + entry.notes : ''),
    limitations: 'Observation personnelle. Son lieu et sa date peuvent différer du scénario. Elle ne permet pas d’établir la qualité de l’eau.',
    status: 'visitor-provided',
  };
}

export function sameEvidence(a, b) {
  return Boolean(a && b && [...fields.filter(field => field !== 'id'), 'type', 'status'].every(field => a[field] === b[field]));
}

export const evidenceLabels = { fictional: 'Fiction', simulated: 'Simulation', 'visitor-provided': 'Observation du visiteur' };
