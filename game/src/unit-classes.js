// Unit classes: five hero classes with one signature ability each, plus the
// universal Guard action (six abilities in all), and five enemy kinds.
// Every class has its own move, range, speed (turn order) and silhouette.

export const HERO_CLASSES = {
  captain: {
    name: 'Captain', title: 'Banner-bearer', hp: 31, move: 4, minRange: 1, maxRange: 1,
    atk: 9, def: 3, speed: 7, ability: 'rally',
    abilityName: 'Rally', abilityText: 'Heroes in the banner aura heal 3 and gain +2 move next turn.',
    color: '#2563eb', trim: '#facc15',
  },
  archer: {
    name: 'Archer', title: 'Longbow', hp: 18, move: 4, minRange: 2, maxRange: 3,
    atk: 8, def: 1, speed: 8, ability: 'piercing',
    abilityName: 'Piercing Shot', abilityText: 'A shot that ignores forest cover and armor. Cooldown 2.',
    color: '#16a34a', trim: '#fef08a',
  },
  pyro: {
    name: 'Pyro', title: 'Fire mage', hp: 16, move: 4, minRange: 2, maxRange: 2,
    atk: 10, def: 0, speed: 6, ability: 'fireball',
    abilityName: 'Fireball', abilityText: 'Blast a tile and its neighbours. Friendly fire! Cooldown 3.',
    color: '#ea580c', trim: '#fde68a',
  },
  scout: {
    name: 'Scout', title: 'Knife runner', hp: 20, move: 6, minRange: 1, maxRange: 1,
    atk: 7, def: 1, speed: 10, ability: 'dash',
    abilityName: 'Dash', abilityText: '+4 movement this turn, then still attack. Backstabs deal +4.',
    color: '#7c3aed', trim: '#e9d5ff',
  },
  cleric: {
    name: 'Cleric', title: 'Field healer', hp: 19, move: 4, minRange: 1, maxRange: 2,
    atk: 6, def: 2, speed: 7, ability: 'heal',
    abilityName: 'Heal', abilityText: 'Restore 9 HP to an ally within 2 tiles.',
    color: '#f8fafc', trim: '#f59e0b',
  },
};

export const ENEMY_CLASSES = {
  brute: {
    name: 'Brute', title: 'Axe raider', hp: 24, move: 3, minRange: 1, maxRange: 1,
    atk: 9, def: 2, speed: 4, ability: null, color: '#b91c1c', trim: '#fecaca',
  },
  wolf: {
    name: 'Wolf', title: 'Fast hunter', hp: 15, move: 6, minRange: 1, maxRange: 1,
    atk: 7, def: 0, speed: 9, ability: null, color: '#57534e', trim: '#e7e5e4',
  },
  cultist: {
    name: 'Cultist', title: 'Hex thrower', hp: 15, move: 4, minRange: 2, maxRange: 3,
    atk: 8, def: 0, speed: 6, ability: null, color: '#581c87', trim: '#d8b4fe',
  },
  golem: {
    name: 'Golem', title: 'Stone wall', hp: 34, move: 2, minRange: 1, maxRange: 1,
    atk: 11, def: 5, speed: 2, ability: null, color: '#44403c', trim: '#fbbf24',
  },
  warlord: {
    name: 'Warlord', title: 'Keep tyrant', hp: 38, move: 4, minRange: 1, maxRange: 1,
    atk: 12, def: 4, speed: 6, ability: null, color: '#7f1d1d', trim: '#facc15',
  },
};

let nextUnitId = 1;

export function makeUnit(side, classKey, x, y, displayName) {
  const base = side === 'hero' ? HERO_CLASSES[classKey] : ENEMY_CLASSES[classKey];
  return {
    id: nextUnitId++,
    side, classKey, x, y,
    name: displayName || base.name,
    hp: base.hp, maxHp: base.hp,
    cooldown: 0, guarding: false, surgeMove: 0, acted: false,
  };
}

export function classOf(unit) {
  return unit.side === 'hero' ? HERO_CLASSES[unit.classKey] : ENEMY_CLASSES[unit.classKey];
}

export function abilityCooldown(ability) {
  return { rally: 3, piercing: 2, fireball: 3, dash: 2, heal: 0 }[ability] || 0;
}
