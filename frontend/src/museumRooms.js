export const museumRooms = [
  { id: 'exploration', title: 'Au-delà des étoiles', theme: 'Espace et exploration', icon: 'orbit', art: 'carina', open: true,
    intro: 'Voir plus loin, c’est apprendre à lire de nouveaux signaux.',
    question: 'Que révèle un instrument que nos yeux seuls ne peuvent pas distinguer ?',
    featured: 'webb', exhibits: ['pluton', 'ligo', 'namib', 'webb', 'dart'], connection: 'rivage',
    accent: '#eda978', point: [20, 23] },
  { id: 'health', title: 'Réinventer la vie', theme: 'Médecine et biotechnologies', icon: 'health', exhibits: [],
    intro: 'Les découvertes qui changent notre compréhension du vivant et du soin.', accent: '#ea9aba', point: [50, 16] },
  { id: 'computing', title: 'L’intelligence augmentée', theme: 'Informatique, IA et robotique', icon: 'compute', exhibits: [],
    intro: 'Des machines qui calculent, apprennent et aident à agir.', accent: '#b9a1ef', point: [80, 23] },
  { id: 'sustainability', title: 'Une planète durable', theme: 'Énergie et durabilité', icon: 'leaf', exhibits: ['kigali'],
    intro: 'Les choix collectifs qui changent nos façons de produire et de vivre.', accent: '#b9dc87', point: [20, 77] },
  { id: 'oceans', title: 'Les gardiens de l’océan', theme: 'Océans et environnement', icon: 'wave', art: 'coast', open: true,
    intro: 'Du carnet de surf aux capteurs du futur, apprendre à lire un littoral.',
    question: 'Comment passer d’un signalement à une publication utile, sans transformer un indice en preuve ?',
    featured: 'rivage', exhibits: ['surf', 'rivage'], connection: 'webb',
    accent: '#77d4ca', point: [50, 84] },
  { id: 'future', title: 'Le monde de demain', theme: 'Inventions et innovations du futur', icon: 'future', exhibits: ['refuges', 'froid', 'rivage'],
    intro: 'Des futurs possibles, reliés aux choix et aux connaissances du présent.', accent: '#a4b8ff', point: [80, 77] },
];

export function roomKeywords(exhibitId) {
  return museumRooms.filter(room => room.exhibits.includes(exhibitId)).map(room => room.title + ' ' + room.theme).join(' ');
}
