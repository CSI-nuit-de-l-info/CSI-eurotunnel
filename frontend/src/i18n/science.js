import { localizeAtlasRecord, localizeAtlasText } from './atlas.js';
import { localizeEvidence } from './mission.js';

// English presentation for the canonical records in backend/museum_api/*.json.
// IDs, URLs, years, scientific classifications and branches remain canonical.
const exhibits = {
  pluton: {
    topic: 'Space', title: 'Destination Pluto',
    summary: 'New Horizons begins a nine-year journey to Pluto.',
    body: 'Launched in January 2006, New Horizons flew past Pluto on 14 July 2015. Its images revealed a world with varied landscapes, from frozen plains to mountains. In 2019, the spacecraft continued its exploration with a flyby of Arrokoth in the Kuiper Belt.',
    impact: 'The spacecraft’s measurements gave scientists their first basis for comparing Pluto with other icy bodies in the Solar System.',
    link: 'Explore the NASA archives',
  },
  ligo: {
    topic: 'Physics', title: 'The signal from two black holes',
    summary: 'Two LIGO detectors record a gravitational wave for the first time.',
    body: 'On 14 September 2015, the Hanford and Livingston detectors recorded the same signal. The LIGO and Virgo teams announced in February 2016 that it came from the merger of two black holes.',
    impact: 'This measurement opened up a new way to observe the Universe. The detectors record distortions in spacetime caused by events that may be invisible to observations based on light alone.',
    link: 'Read the LIGO and Virgo announcement',
  },
  kigali: {
    topic: 'Climate', title: 'A global agreement on refrigerants',
    summary: 'In Kigali, parties to the Montreal Protocol agree to phase down HFCs.',
    body: 'On 15 October 2016, the parties to the Montreal Protocol adopted the Kigali Amendment. Hydrofluorocarbons, or HFCs, are used in refrigeration and air conditioning, among other applications. Several have high global warming potential.',
    impact: 'The agreement extends international cooperation on refrigerants to the climate. Timetables vary by country and set out a gradual reduction in HFC production and consumption.',
    link: 'Visit the Ozone Secretariat',
  },
  alphago: {
    topic: 'Computing', title: 'AlphaGo versus Lee Sedol',
    summary: 'In 2016, a computer program beats one of the world’s best Go players.',
    body: 'AlphaGo won four of the five games it played against Lee Sedol in Seoul.',
    impact: 'The match demonstrated how a system can explore possible moves in a complex game.',
    link: 'Scientific source',
  },
  transformer: {
    topic: 'Computing', title: 'The Transformer model',
    summary: 'An architecture based on attention mechanisms.',
    body: 'In 2017, the authors of Attention Is All You Need introduced a Transformer architecture and evaluated it on tasks including machine translation.',
    impact: 'Attention allows the model to assign different weights to relationships between elements in a sequence.',
    link: 'Scientific source',
  },
  namib: {
    topic: 'Exploration', title: 'Alone in the Namib',
    summary: 'A digital cockpit for preparing an expedition in extreme conditions.',
    body: 'The 2018 challenge invited teams to design a support tool for explorer Stéphane Lévin. A preparation checklist, simulated alerts and a local check-in show how to gather useful information before setting out.',
    link: 'Try the cockpit',
  },
  surf: {
    topic: 'Oceans', title: 'Sharing the coast',
    summary: 'A field notebook for studying surfers’ exposure.',
    body: 'In 2020, Surfrider proposed documenting activities in the water and visible signs of pollution. In this workshop you can log sessions, track time spent in the water and export your observations.',
    link: 'Open the surf notebook',
  },
  malaria: {
    topic: 'Health', title: 'A vaccine against malaria',
    summary: 'A WHO recommendation follows a pilot programme.',
    body: 'In October 2021, WHO recommended the RTS,S/AS01 vaccine for children in the areas with moderate or high transmission covered by its recommendation.',
    impact: 'Results from pilot programmes in Ghana, Kenya and Malawi informed the decision.',
    link: 'Scientific source',
  },
  webb: {
    topic: 'Space', title: 'Webb’s first images',
    summary: 'The telescope reveals star-forming regions in infrared light.',
    body: 'Webb’s first scientific images were released in July 2022. Among them, the Cosmic Cliffs of the Carina Nebula reveal areas where stars are forming that were previously hidden by dust.',
    impact: 'Infrared observations make it possible to study young stars in regions where dust absorbs some of the visible light.',
    link: 'View the images and credits',
  },
  dart: {
    topic: 'Planetary defence', title: 'DART changes an orbit',
    summary: 'NASA measures the effect of a controlled impact on the orbit of Dimorphos.',
    body: 'In September 2022, the DART spacecraft struck Dimorphos, a small asteroid orbiting Didymos. Observations from Earth confirmed that its orbital period had shortened.',
    impact: 'The measurements showed that an impactor could alter an asteroid’s trajectory. A later NASA study estimated that the orbital period had ultimately shortened by 33 minutes and 15 seconds.',
    link: 'Read the NASA results',
  },
  mrna: {
    topic: 'Health', title: 'Messenger RNA opens a new path',
    summary: 'The 2023 Nobel Prize recognises discoveries that made effective mRNA vaccines against COVID-19 possible.',
    body: 'The 2023 Nobel Prize in Physiology or Medicine was awarded to Katalin Karikó and Drew Weissman for their discoveries concerning nucleoside base modifications.',
    impact: 'The prize recognises research that enabled the development of effective mRNA vaccines against COVID-19.',
    link: 'Scientific source',
  },
  refuges: {
    topic: 'Access to water', title: 'AquaGenesis: Water from air',
    summary: 'A modular station harvests moisture from the air to supplement a Sahel community’s water supply.',
    body: 'At dawn, the local team opens the capture module, where a porous material traps water vapour. Later, solar heat releases the vapour, which the condensation module collects. The treatment and storage modules are separate to make maintenance easier.\n\nDuring a network outage, a beacon adapted from the shelters displays the time of the last check and transmits the report once the link returns. If reserves fall, how much energy should be set aside for the next checks?',
    impact: 'Solar water-harvesting prototypes have been tested in arid climates. Output depends in part on humidity, temperature and available energy. In this scenario, the station supplements existing resources. Collected water must be treated and checked for quality before distribution.',
    sources: ['MIT · Desert field tests', 'WHO · Drinking-water quality', 'UNICEF · Access to water in Mauritania'],
  },
  froid: {
    topic: 'Neighbourhoods and climate', title: 'TerraPulse: The city that breathes',
    summary: 'A neighbourhood links retrofitted buildings, shaded streets and cooling shelters to get through a heatwave.',
    body: 'A heatwave is approaching. Trees shade walking routes, light-coloured roofs limit heat build-up and retrofitted buildings slow the flow of heat indoors. The neighbourhood stores cooling when solar energy is available and distributes it later.\n\nA shared cooling workshop maintains the equipment and stocks spare parts. When demand persists after sunset, which shelters do you keep open? Who can reach them on foot or by wheelchair?',
    impact: 'Reflective roofs and thermal networks already exist. TerraPulse imagines coordinating them across a neighbourhood. The benefits depend on the climate and buildings. Vegetation needs water and maintenance, and shelters only help people who can reach them.',
    sources: ['EPA · Reflective roofs', 'US Department of Energy · Thermal networks and storage'],
  },
  rivage: {
    topic: 'Oceans', title: 'OceanGuard: The collective intelligence of the oceans',
    summary: 'Citizens, scientists and instruments contribute to a shared coastal atlas.',
    link: 'Investigate what happened at the beach',
    body: 'After a downpour, a surfer reports a film on the surface of the water. Near the pier, the OceanGuard buoy transmits a reading. In the story, coastal stations, underwater robots and satellites offer other perspectives. Laboratories publish the date, location and method of their sampling.\n\nIn the coastal atlas, an analysis tool flags missing information and a human team decides what to publish. What can you say before the next sample is collected?',
    impact: 'Real networks already combine several means of observation. Here you can inspect the simulated buoy and use its readings in the investigation. The wider network and its analysis tool are fictional. Turbidity alone cannot establish contamination or show that the water is safe.',
    sources: ['NOAA · Ocean observing network', 'EPA · Measuring turbidity and its limitations'],
  },
};

export function localizeExhibit(exhibit, locale) {
  if (!exhibit || locale !== 'en' || !Object.hasOwn(exhibits, exhibit.id)) return exhibit;
  const { link, sources, ...text } = exhibits[exhibit.id];
  return {
    ...exhibit,
    ...text,
    ...(exhibit.link && link ? { link: [link, exhibit.link[1]] } : {}),
    ...(exhibit.sources && sources ? {
      sources: exhibit.sources.map(([label, url], index) => [sources[index] ?? label, url]),
    } : {}),
  };
}

const stages = {
  signalement: {
    title: 'The report',
    prompt: 'After heavy rain, a surfer photographs a film on the surface of the water. The last sample was taken before the downpour. What do you publish in the atlas?',
    choices: {
      observation: {
        label: 'A dated observation, pending verification',
        preview: 'A film was reported near the pier at 08:12. Its origin is being investigated.',
        feedback: 'The atlas makes the uncertainty visible. The laboratory can now arrange a follow-up check.',
      },
      confirmation: {
        label: 'An alert stating that pollution is confirmed',
        preview: 'Pollution confirmed near the pier after the rain.',
        feedback: 'The photograph was presented as proof. Residents are sharing the alert. The message needs correcting while keeping the original observation available.',
      },
    },
    evidence: {
      signal: ['08:12', 'Surfer’s report', 'A photo taken near the pier after the rain. The caption describes a shiny film. The image alone does not identify its cause.'],
      registre: ['Previous day · 16:40', 'Sampling log', 'The last sample was taken before the downpour. It describes conditions the previous day, rather than at the time of the report.'],
      pluie: ['06:50', 'Weather bulletin', 'A downpour passed through the area. Its timing helps place the sample and the photograph in the correct order.'],
    },
  },
  verification: {
    title: 'Taking a sample',
    prompt: 'The laboratory takes a new sample. What information should the atlas attach to the result?',
    choices: {
      contexte: {
        label: 'The location, time, method and report',
        preview: 'New sample taken near the pier at 10:05. See the sampling method and associated report.',
        feedback: 'The public can put the result in context and understand what it measures. The initial observation remains available with its own status.',
        outcome: 'A well-documented atlas',
      },
      couleur: {
        label: 'A colour indicator alone',
        preview: 'Area status: indicator updated.',
        feedback: 'Colour makes the indicator easier to spot. A date, a method and a label also help readers understand what it represents.',
        outcome: 'An indicator that needs more detail',
      },
    },
    evidence: {
      fiche: ['10:05', 'Laboratory record', 'The laboratory sampled near the pier and recorded the method. The result must be interpreted in the context of this location and time.'],
      carte: ['10:18', 'Map of observation points', 'The photograph and sample concern the same area. Other areas of the beach have their own monitoring points.'],
    },
  },
  correction: {
    title: 'The correction',
    prompt: 'The page is already being shared. How do you publish a correction that residents can find?',
    choices: {
      historique: {
        label: 'A dated correction on the original page',
        preview: 'Correction: the film observed does not by itself confirm pollution. Verification continues.',
        feedback: 'Shared links lead to the correction. The atlas explains what changed and keeps the observation available while verification continues.',
        outcome: 'A visible correction',
      },
      effacer: {
        label: 'Delete the page and start again',
        preview: 'The report page has been removed.',
        feedback: 'The page disappears, but screenshots keep circulating. A correction at the original address gives readers a way to verify the story.',
        outcome: 'A trail that is hard to follow',
      },
    },
    evidence: {
      capture: ['08:26', 'Screenshot of the alert', 'The alert has already been copied into a neighbourhood discussion. Editing the atlas does not change the text of the screenshot.'],
      lien: ['08:34', 'Shared link', 'Residents keep opening the original address. A correction can reach them at that address.'],
    },
  },
};

function stageText(id) {
  return Object.hasOwn(stages, id) ? stages[id] : null;
}

export function localizeStage(stage, locale) {
  if (!stage || locale !== 'en') return stage;
  const text = stageText(stage.id);
  if (!text) return stage;
  return {
    ...stage,
    title: text.title,
    prompt: text.prompt,
    choices: stage.choices.map(choice => {
      if (!Object.hasOwn(text.choices, choice.id)) return choice;
      const { label, preview } = text.choices[choice.id];
      return { ...choice, label, preview };
    }),
    evidence: stage.evidence.map(item => {
      if (!Object.hasOwn(text.evidence, item.id)) return item;
      const [time, title, detail] = text.evidence[item.id];
      return { ...item, time, title, detail };
    }),
  };
}

export function localizeResolution(result, stageId, choiceId, locale) {
  if (!result || locale !== 'en') return result;
  const choices = stageText(stageId)?.choices;
  if (!choices || !Object.hasOwn(choices, choiceId)) return result;
  const text = choices[choiceId];
  return {
    ...result,
    feedback: text.feedback,
    outcome: result.outcome ? text.outcome ?? result.outcome : result.outcome,
    next: localizeStage(result.next, locale),
  };
}

export function localizeDecision(record, locale) {
  if (!record || locale !== 'en') return record;
  const stage = stageText(record.stageId);
  const choice = stage && Object.hasOwn(stage.choices, record.choiceId) ? stage.choices[record.choiceId] : null;
  const inGuidedMission = record.contextKey != null;
  const translate = value => {
    if (typeof value !== 'string') return value;
    if (choice && value === record.feedback) return choice.feedback;
    return localizeAtlasText(value, locale);
  };
  const evidence = record.evidence.map(piece => {
    if (piece.status === 'visitor-provided' || piece.deviceId || piece.id === 'sample-jetee') return localizeEvidence(piece, locale);
    const fromStage = stage && Object.hasOwn(stage.evidence, piece.id) ? stage.evidence[piece.id] : null;
    const display = localizeAtlasRecord(piece, locale, ['source', 'description', 'limitations', 'assessment', 'timestamp']);
    if (!fromStage) return display;
    const [timestamp, name, description] = fromStage;
    return {
      ...display,
      source: 'Fictional evidence · ' + name,
      timestamp: inGuidedMission ? display.timestamp : timestamp,
      description,
    };
  });
  return {
    ...record,
    stage: inGuidedMission && record.stageId === 'verification' ? localizeAtlasText(record.stage, locale) : stage?.title ?? record.stage,
    choice: inGuidedMission && record.choice === 'Publier les pièces disponibles et le contrôle attendu'
      ? localizeAtlasText(record.choice, locale) : choice?.label ?? localizeAtlasText(record.choice, locale),
    wording: inGuidedMission && record.choiceId !== 'effacer' && record.choiceId !== 'couleur'
      ? translate(record.wording) : choice?.preview ?? translate(record.wording),
    consequence: inGuidedMission ? translate(record.consequence) : choice?.feedback ?? record.consequence,
    reasoning: inGuidedMission ? translate(record.reasoning) : choice?.feedback ?? record.reasoning,
    alternative: inGuidedMission ? translate(record.alternative)
      : Object.entries(stage?.choices ?? {}).find(([id]) => id !== record.choiceId)?.[1].label ?? translate(record.alternative),
    ending: inGuidedMission ? translate(record.ending) : choice?.outcome ?? record.ending,
    evidence,
  };
}
