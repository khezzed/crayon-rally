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
    tagline: 'Towering sandstone arches, cliff valley jump & turquoise oasis',
    swatch: '#df6b3c',
  },
  {
    id: 'frostpine',
    name: 'Frostpine Village',
    shortName: 'Frostpine Snow',
    badge: 'Frostpine Village · Holiday Snow Circuit',
    tagline: 'Exclusive falling snow, gingerbread chalets, Christmas trees & frozen lake',
    swatch: '#e03a3e',
  },
];

export function getMapById(id) {
  return MAPS.find(m => m.id === id) || MAPS[0];
}
