import { localizeAtlasText } from './atlas.js';

export const stageTitles = {
  namib: 'Verify the signal',
  surf: 'Choose an observation',
  oceanguard: 'Interpret OceanGuard',
  enquete: 'Publish in the atlas',
};

export const evidenceStatus = {
  fictional: 'Fiction',
  simulated: 'Simulation',
  'visitor-provided': 'Visitor observation',
};

export const namibText = {
  wait: {
    label: 'Wait for a recent measurement and confirm the link',
    feedback: 'You put the departure on hold. Old information can still be useful if its timestamp and limitations are clear. In the atlas, check the date of each piece of evidence too.',
  },
  assume: {
    label: 'Treat the last measurement as current',
    feedback: 'The time of the measurement is overlooked. An interrupted link tells you nothing about current conditions. In the atlas, identify this gap before publishing.',
  },
};

// Predefined surf-notebook categories (stored in French). Free text after
// the category (visitor notes) is preserved as entered.
export const observationEnglish = {
  'Aucune observée': 'None observed', Déchets: 'Litter', 'Film en surface': 'Surface film', 'Eau trouble': 'Cloudy water', Autre: 'Other',
};

function localizeObservationText(text) {
  if (typeof text !== 'string') return text;
  for (const [french, english] of Object.entries(observationEnglish)) {
    if (text === french) return english;
    if (text.startsWith(french + ' · ')) return english + text.slice(french.length);
  }
  return text;
}

export function localizeEvidence(evidence, locale) {
  if (!evidence || locale !== 'en') return evidence;
  const assessment = localizeAtlasText(evidence.assessment, locale);
  if (evidence.id === 'sample-jetee') return {
    ...evidence, assessment,
    source: 'Fictional museum notebook',
    location: 'Pier at the scenario beach',
    description: 'A shiny film was reported on the surface of the water after the rain.',
    limitations: 'This report was written for the demonstration. It cannot identify the cause of the film.',
  };
  if (evidence.deviceId) return {
    ...evidence, assessment,
    source: 'OceanGuard 2046 digital twin',
    location: 'Pier buoy · fictional coast',
    description: evidence.type === 'measurement' ? 'Latest reading received at the pier.' : 'No reading applicable to the scenario was available when selected.',
    limitations: 'Educational simulation. Turbidity alone cannot establish contamination or show that the water is safe.',
    scenario: evidence.weather === 'storm' || evidence.scenario === 'Averse en cours' ? 'Rain in progress' : 'Calm weather',
  };
  if (evidence.status === 'visitor-provided') return {
    ...evidence, assessment,
    source: 'Visitor’s surf notebook',
    description: localizeObservationText(evidence.description),
    limitations: 'Personal observation. Its location and date may differ from the scenario. It cannot establish water quality.',
  };
  return evidence;
}
