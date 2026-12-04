export const museumRooms = [
  { id: 'exploration', title: 'Au-delà des étoiles', theme: 'Espace et exploration', icon: 'orbit', art: 'carina', open: true,
    intro: 'Voir plus loin, c’est apprendre à lire de nouveaux signaux.',
    question: 'Que révèle un instrument que nos yeux seuls ne peuvent pas distinguer ?',
    featured: 'webb', exhibits: ['pluton', 'ligo', 'namib', 'webb', 'dart'], connection: 'rivage',
    accent: '#8eb6ec', point: [20, 23] },
  { id: 'health', title: 'Réinventer la vie', theme: 'Médecine et biotechnologies', icon: 'health', art: 'biology', open: true, featured: 'mrna', exhibits: ['mrna', 'malaria'], connection: 'froid', question: 'Comment une découverte fondamentale se transforme-t-elle en outil de santé ?',
    intro: 'Les découvertes qui changent notre compréhension du vivant et du soin.', accent: '#e0a3b6', point: [50, 16] },
  { id: 'computing', title: 'L’intelligence augmentée', theme: 'Informatique, IA et robotique', icon: 'compute', art: 'compute', open: true, featured: 'alphago', exhibits: ['alphago', 'transformer'], question: 'Comment un système sélectionne-t-il les informations utiles ?',
    intro: 'Des machines qui calculent, apprennent et aident à agir.', accent: '#a9b4e0', point: [80, 23] },
  { id: 'sustainability', title: 'Une planète durable', theme: 'Énergie et durabilité', icon: 'leaf', art: 'climate', open: true, featured: 'kigali', exhibits: ['kigali', 'froid'], connection: 'froid', question: 'Comment préserver le confort en limitant les coûts pour le climat ?',
    intro: 'Les choix collectifs qui changent nos façons de produire et de vivre.', accent: '#a9cf94', point: [20, 77] },
  { id: 'oceans', title: 'Les gardiens de l’océan', theme: 'Océans et environnement', icon: 'wave', art: 'coast', open: true,
    intro: 'Du carnet de surf aux capteurs du futur, apprendre à lire un littoral.',
    question: 'Comment passer d’un signalement à une publication utile, sans transformer un indice en preuve ?',
    featured: 'rivage', exhibits: ['surf', 'rivage'], connection: 'webb',
    accent: '#74c4ba', point: [50, 84] },
  { id: 'future', title: 'Le monde de demain', theme: 'Inventions et innovations du futur', icon: 'future', open: true, featured: 'refuges', exhibits: ['refuges', 'froid', 'rivage'], connection: 'namib', question: 'Comment partager l’eau, la fraîcheur et les observations dont chacun dépend ?',
    intro: 'Trois futurs possibles : accéder à l’eau, adapter un quartier et observer le littoral ensemble.', accent: '#e2b87c', point: [80, 77] },
];

const englishRooms = {
  exploration: ['Beyond the stars', 'Space and exploration', 'Seeing further means learning to read new signals.', 'What can an instrument reveal that our eyes alone cannot see?'],
  health: ['Reinventing life', 'Medicine and biotechnology', 'Discoveries that change how we understand life and care.', 'How does a fundamental discovery become a tool for healthcare?'],
  computing: ['Augmented intelligence', 'Computing, AI and robotics', 'Machines that calculate, learn and help us act.', 'How does a system select useful information?'],
  sustainability: ['A sustainable planet', 'Energy and sustainability', 'Collective choices that change how we produce and live.', 'How can we maintain comfort while reducing the cost to the climate?'],
  oceans: ['Guardians of the ocean', 'Oceans and environment', 'From surf notebooks to the sensors of the future, learn to read a coastline.', 'How can we turn a report into a useful publication without presenting clues as proof?'],
  future: ['The world of tomorrow', 'Inventions and innovations of the future', 'Three possible futures: accessing water, adapting a neighbourhood and observing the coast together.', 'How can we share the water, cooling and observations that everyone depends on?'],
};

export function localizeRoom(room, locale) {
  if (!room || locale !== 'en' || !Object.hasOwn(englishRooms, room.id)) return room;
  const [title, theme, intro, question] = englishRooms[room.id];
  return { ...room, title, theme, intro, question };
}

export function roomKeywords(exhibitId, locale) {
  return museumRooms.filter(room => room.exhibits.includes(exhibitId)).map(room => {
    const { title, theme } = localizeRoom(room, locale);
    return title + ' ' + theme;
  }).join(' ');
}
