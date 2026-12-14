// The Banner: one shared morale standard carried by the Captain.
// Every kill raises the Banner (level 0-5). Heroes within 3 tiles of the
// Captain fight harder as it rises; heroes more than 4 tiles away are
// Isolated and fight worse. Where you stand relative to the Banner is
// therefore a decision on every single turn. If the Captain falls, the
// Banner falls and the battle is lost.

export const BANNER_AURA_RADIUS = 3;
export const BANNER_ISOLATED_DISTANCE = 5;
export const BANNER_MAX_LEVEL = 5;

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function captainOf(state) {
  return state.units.find((u) => u.side === 'hero' && u.classKey === 'captain' && u.hp > 0) || null;
}

// Returns { zone: 'aura'|'near'|'isolated', dmg, hit } for a hero.
export function bannerBonusFor(state, unit) {
  if (unit.side !== 'hero') return { zone: 'none', dmg: 0, hit: 0 };
  const captain = captainOf(state);
  if (!captain) return { zone: 'fallen', dmg: -2, hit: -15 };
  const dist = manhattan(unit, captain);
  if (dist <= BANNER_AURA_RADIUS) {
    return { zone: 'aura', dmg: state.bannerLevel, hit: state.bannerLevel * 5 };
  }
  if (dist >= BANNER_ISOLATED_DISTANCE) {
    return { zone: 'isolated', dmg: -2, hit: -15 };
  }
  return { zone: 'near', dmg: 0, hit: 0 };
}

// Enemies near their Warlord (map 3) get a smaller version of the same pull.
export function warlordBonusFor(state, unit) {
  if (unit.side !== 'enemy') return { dmg: 0, hit: 0 };
  const warlord = state.units.find((u) => u.classKey === 'warlord' && u.hp > 0);
  if (!warlord || unit === warlord) return { dmg: 0, hit: 0 };
  return manhattan(unit, warlord) <= 3 ? { dmg: 2, hit: 10 } : { dmg: 0, hit: 0 };
}

// A hero kill raises the Banner: aura heroes heal a little and the next
// hero in the turn order surges with bonus movement.
export function onHeroKill(state, killer, log) {
  if (state.bannerLevel < BANNER_MAX_LEVEL) {
    state.bannerLevel += 1;
    log.push(`Banner rises to Lv${state.bannerLevel}! Aura heroes heal 2.`);
  } else {
    log.push('The Banner flies at full height!');
  }
  for (const u of state.units) {
    if (u.side === 'hero' && u.hp > 0 && bannerBonusFor(state, u).zone === 'aura') {
      u.hp = Math.min(u.maxHp, u.hp + 2);
    }
  }
  const nextHero = state.turnOrder
    .slice(state.turnIndex + 1)
    .map((id) => state.units.find((u) => u.id === id))
    .find((u) => u && u.side === 'hero' && u.hp > 0);
  if (nextHero) {
    nextHero.surgeMove += 2;
    log.push(`${nextHero.name} surges: +2 move on their turn.`);
  }
  void killer;
}
