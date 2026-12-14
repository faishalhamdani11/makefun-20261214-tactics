// Terrain rules and the three campaign maps. Terrain is a real decision:
// forest hides you but slows you, hills make shots land, forts soak damage,
// rivers funnel everyone onto one bridge.

export const TERRAIN = {
  '.': { name: 'Plain', moveCost: 1, cover: 0, defBonus: 0, hitBonus: 0, passable: true },
  R: { name: 'Road', moveCost: 1, cover: 0, defBonus: 0, hitBonus: 0, passable: true },
  F: { name: 'Forest', moveCost: 2, cover: 20, defBonus: 0, hitBonus: 0, passable: true },
  H: { name: 'Hill', moveCost: 2, cover: 0, defBonus: 0, hitBonus: 15, passable: true },
  T: { name: 'Fort', moveCost: 1, cover: 15, defBonus: 2, hitBonus: 0, passable: true },
  '=': { name: 'Bridge', moveCost: 1, cover: 0, defBonus: 0, hitBonus: 0, passable: true },
  '~': { name: 'River', moveCost: 99, cover: 0, defBonus: 0, hitBonus: 0, passable: false },
  '^': { name: 'Mountain', moveCost: 99, cover: 0, defBonus: 0, hitBonus: 0, passable: false },
};

export const MAPS = [
  {
    name: 'Map 1 · River Crossing',
    objective: 'Defeat every raider. The bridge is the only way across.',
    rows: [
      '..F..~.F..',
      '.H..H~..F.',
      '...F.~FH..',
      'RRRRR=RRRR',
      '..F..~...F',
      '.H...~.F..',
      '...F.~..H.',
    ],
    heroes: [
      ['captain', 1, 3, 'Captain'],
      ['archer', 0, 2, 'Archer'],
      ['pyro', 0, 4, 'Pyro'],
      ['scout', 2, 5, 'Scout'],
      ['cleric', 1, 4, 'Cleric'],
    ],
    enemies: [
      ['brute', 7, 3, 'Brute'],
      ['wolf', 8, 5, 'Wolf'],
      ['cultist', 8, 2, 'Cultist'],
      ['brute', 9, 4, 'Brute'],
      ['wolf', 7, 1, 'Wolf'],
    ],
  },
  {
    name: 'Map 2 · Pine Ambush',
    objective: 'Wolves hunt stragglers. Stay inside the banner aura!',
    rows: [
      'F.F..H.F.F',
      '.F.FF...F.',
      '..H.FF.F..',
      'F...RR..HF',
      '.FF.RR.F..',
      '..F...FF.F',
      'H.F.F..F.H',
    ],
    heroes: [
      ['captain', 4, 5, 'Captain'],
      ['archer', 3, 6, 'Archer'],
      ['pyro', 5, 6, 'Pyro'],
      ['scout', 4, 4, 'Scout'],
      ['cleric', 5, 5, 'Cleric'],
    ],
    enemies: [
      ['wolf', 1, 1, 'Wolf'],
      ['wolf', 8, 1, 'Wolf'],
      ['cultist', 5, 0, 'Cultist'],
      ['brute', 4, 2, 'Brute'],
      ['wolf', 9, 4, 'Wolf'],
      ['cultist', 0, 4, 'Cultist'],
    ],
  },
  {
    name: 'Map 3 · The Warlord Keep',
    objective: 'Break the keep: defeat the Warlord. His golem guards the gate.',
    rows: [
      '..F.^TTTT.',
      '.H..^T..T.',
      '....RRTT..',
      '..F.RR....',
      '....RR.TT.',
      '.H..^T..T.',
      '..F.^TTTT.',
    ],
    heroes: [
      ['captain', 1, 3, 'Captain'],
      ['archer', 0, 2, 'Archer'],
      ['pyro', 0, 4, 'Pyro'],
      ['scout', 2, 5, 'Scout'],
      ['cleric', 1, 4, 'Cleric'],
    ],
    enemies: [
      ['golem', 6, 3, 'Golem'],
      ['warlord', 8, 3, 'Warlord'],
      ['cultist', 8, 1, 'Cultist'],
      ['cultist', 8, 5, 'Cultist'],
      ['brute', 7, 2, 'Brute'],
      ['brute', 7, 4, 'Brute'],
      ['wolf', 9, 3, 'Wolf'],
    ],
  },
];

export function terrainAt(map, x, y) {
  return TERRAIN[map.rows[y][x]];
}

export function mapWidth(map) { return map.rows[0].length; }
export function mapHeight(map) { return map.rows.length; }
