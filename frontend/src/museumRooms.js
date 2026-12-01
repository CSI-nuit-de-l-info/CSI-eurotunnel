// Curatorial groupings can gain exhibits without changing IDs or chronology.
export const museumRooms = [
  { id: 'exploration', title: 'Espace et exploration', exhibits: ['pluton', 'ligo', 'namib', 'webb', 'dart'] },
  { id: 'health', title: 'Médecine et santé', exhibits: [] },
  { id: 'computing', title: 'Intelligence artificielle et informatique', exhibits: [] },
  { id: 'sustainability', title: 'Énergie et durabilité', exhibits: ['kigali'] },
  { id: 'oceans', title: 'Océans et environnement', exhibits: ['surf', 'rivage'] },
  { id: 'future', title: 'Inventions et innovations du futur', exhibits: ['refuges', 'froid', 'rivage'] },
];

export function roomKeywords(exhibitId) {
  return museumRooms.filter(room => room.exhibits.includes(exhibitId)).map(room => room.title).join(' ');
}
