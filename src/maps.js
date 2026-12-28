// Playable Circuit Maps Registry for Crayon Rally
export const MAPS = [
  {
    id: 'bellview',
    name: 'Bellview Town',
    shortName: 'Bellview Town',
    badge: 'Bellview Town · Grand 4-Lane Circuit',
    tagline: 'Colorful hillside city streets, arched canal bridge & alpine skyline',
    swatch: '#4db3a3',
  },
  {
    id: 'canyon',
    name: 'Redrock Canyon',
    shortName: 'Redrock Canyon',
    badge: 'Redrock Canyon · Desert Mesa Highway',
    tagline: 'Towering sandstone arches, turquoise oasis lagoon & Route-66 canyon mesas',
    swatch: '#df6b3c',
  },
];

export function getMapById(id) {
  return MAPS.find(m => m.id === id) || MAPS[0];
}
