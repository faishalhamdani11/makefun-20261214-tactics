// Battle state and rules: initiative turn order, movement over terrain,
// attacks and abilities, win/lose checks and score. Rendering and input
// live elsewhere; everything here is plain deterministic logic.

import { makeUnit, classOf, abilityCooldown } from './unit-classes.js';
import { MAPS, terrainAt, mapWidth, mapHeight } from './terrain-maps.js';
import { forecastAttack, resolveAttack, inRange } from './damage-forecast.js';
import { onHeroKill, bannerBonusFor, manhattan } from './banner-morale.js';

export function createBattle(mapIndex, carryBanner = 0) {
  const map = MAPS[mapIndex];
  const units = [
    ...map.heroes.map(([k, x, y, n]) => makeUnit('hero', k, x, y, n)),
    ...map.enemies.map(([k, x, y, n]) => makeUnit('enemy', k, x, y, n)),
  ];
  const state = {
    mapIndex, map, units,
    bannerLevel: carryBanner,
    round: 1, turnIndex: 0, turnOrder: [],
    log: [`${map.name} — ${map.objective}`],
    kills: 0, heroesLost: 0, score: 0,
    over: null, // 'victory' | 'defeat'
    rngState: 1234567 + mapIndex * 99991,
  };
  rebuildTurnOrder(state);
  return state;
}

// Seeded RNG so a battle can be replayed; the UI never calls Math.random.
export function rng(state) {
  state.rngState = (state.rngState * 1103515245 + 12345) % 2147483648;
  return state.rngState / 2147483648;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function rebuildTurnOrder(state) {
  state.turnOrder = livingUnits(state)
    .sort((a, b) => classOf(b).speed - classOf(a).speed || a.id - b.id)
    .map((u) => u.id);
  state.turnIndex = 0;
}

export function activeUnit(state) {
  while (state.turnIndex < state.turnOrder.length) {
    const u = state.units.find((x) => x.id === state.turnOrder[state.turnIndex]);
    if (u && u.hp > 0) return u;
    state.turnIndex += 1;
  }
  return null;
}

export function upcomingTurns(state, count) {
  const out = [];
  let idx = state.turnIndex;
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    if (idx >= state.turnOrder.length) idx = 0;
    const u = state.units.find((x) => x.id === state.turnOrder[idx]);
    if (u && u.hp > 0) out.push(u);
    idx += 1;
  }
  return out;
}

// Dijkstra over terrain costs; occupied tiles block, enemies block harder
// (you may not path through them at all).
export function reachableTiles(state, unit, extraMove = 0) {
  const budget = classOf(unit).move + unit.surgeMove + extraMove;
  const dist = new Map();
  const key = (x, y) => x + ',' + y;
  dist.set(key(unit.x, unit.y), 0);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    queue.sort((a, b) => a[2] - b[2]);
    const [x, y, d] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= mapWidth(state.map) || ny >= mapHeight(state.map)) continue;
      const terrain = terrainAt(state.map, nx, ny);
      if (!terrain.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nd = d + terrain.moveCost;
      if (nd > budget) continue;
      if (dist.get(key(nx, ny)) === undefined || nd < dist.get(key(nx, ny))) {
        dist.set(key(nx, ny), nd);
        queue.push([nx, ny, nd]);
      }
    }
  }
  const tiles = [];
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (!unitAt(state, x, y) || (x === unit.x && y === unit.y)) tiles.push({ x, y, cost: d });
  }
  return tiles;
}

export function attackTargetsFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  const probe = { ...unit, x: fromX, y: fromY };
  return livingUnits(state, unit.side === 'hero' ? 'enemy' : 'hero')
    .filter((t) => inRange(probe, t));
}

function checkBattleEnd(state) {
  const captainAlive = state.units.some((u) => u.classKey === 'captain' && u.hp > 0);
  if (!captainAlive) {
    state.over = 'defeat';
    state.log.push('The Captain has fallen. The Banner falls with him.');
    return;
  }
  if (livingUnits(state, 'enemy').length === 0) {
    state.over = 'victory';
    state.score += 500 + state.bannerLevel * 100
      + livingUnits(state, 'hero').length * 150
      - (state.round - 1) * 40;
    state.log.push('Victory! The Banner still flies.');
  }
}

function applyKill(state, killer, victim, events) {
  victim.hp = 0;
  events.push({ type: 'death', unit: victim });
  state.log.push(`${victim.name} is defeated!`);
  if (killer.side === 'hero' && victim.side === 'enemy') {
    state.kills += 1;
    state.score += 100;
    onHeroKill(state, killer, state.log);
    events.push({ type: 'banner', level: state.bannerLevel });
  }
  if (victim.side === 'hero') state.heroesLost += 1;
  checkBattleEnd(state);
}

// One attack plus the defender's counterattack when it survives in range.
export function performAttack(state, attacker, defender, options = {}) {
  const events = [];
  const result = resolveAttack(state, attacker, defender, options, () => rng(state));
  if (!result.hit) {
    state.log.push(`${attacker.name} missed ${defender.name} — ${result.reason}.`);
    events.push({ type: 'miss', unit: defender, text: 'MISS', reason: result.reason });
  } else {
    state.log.push(`${attacker.name} hits ${defender.name} for ${result.dmg}${result.crit ? ' CRIT' : ''}.`);
    events.push({ type: 'damage', unit: defender, text: '-' + result.dmg + (result.crit ? '!' : '') });
    if (result.killed) applyKill(state, attacker, defender, events);
  }
  if (!state.over && defender.hp > 0 && result.forecast.counter && inRange(defender, attacker)) {
    const back = resolveAttack(state, defender, attacker, { noCounter: true }, () => rng(state));
    if (back.hit) {
      const dmg = Math.max(1, Math.round(back.dmg * 0.7));
      attacker.hp -= dmg;
      state.log.push(`${defender.name} counters ${attacker.name} for ${dmg}.`);
      events.push({ type: 'damage', unit: attacker, text: '-' + dmg });
      if (attacker.hp <= 0) applyKill(state, defender, attacker, events);
    } else {
      state.log.push(`${defender.name}'s counter missed — ${back.reason}.`);
      events.push({ type: 'miss', unit: attacker, text: 'MISS', reason: back.reason });
    }
  }
  return events;
}

export function performAbility(state, unit, target) {
  const ability = classOf(unit).ability;
  const events = [];
  unit.cooldown = abilityCooldown(ability);
  if (ability === 'rally') {
    let healed = 0;
    for (const u of livingUnits(state, 'hero')) {
      if (bannerBonusFor(state, u).zone === 'aura') {
        u.hp = Math.min(u.maxHp, u.hp + 3);
        u.surgeMove += 2;
        healed += 1;
        events.push({ type: 'heal', unit: u, text: '+3' });
      }
    }
    state.log.push(`Captain rallies the Banner: ${healed} heroes heal 3 and gain +2 move.`);
  } else if (ability === 'piercing') {
    events.push(...performAttack(state, unit, target, { piercing: true }));
  } else if (ability === 'fireball') {
    state.log.push(`Pyro hurls a fireball at (${target.x},${target.y})!`);
    const blast = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of blast) {
      const victim = unitAt(state, target.x + dx, target.y + dy);
      if (!victim) continue;
      const dmg = Math.max(1, 9 - classOf(victim).def);
      victim.hp -= dmg;
      events.push({ type: 'damage', unit: victim, text: '-' + dmg });
      state.log.push(`Fireball burns ${victim.name} for ${dmg}.`);
      if (victim.hp <= 0) applyKill(state, unit, victim, events);
      if (state.over) break;
    }
  } else if (ability === 'heal') {
    target.hp = Math.min(target.maxHp, target.hp + 9);
    events.push({ type: 'heal', unit: target, text: '+9' });
    state.log.push(`Cleric heals ${target.name} for 9.`);
  }
  return events;
}

// Advance to the next living unit; a fresh round rebuilds the order and
// ticks cooldowns and guard stances.
export function advanceTurn(state) {
  const current = activeUnit(state);
  // Guard stance must survive the enemy turns that follow; it is cleared
  // when the unit's own next activation begins (see main.js).
  if (current) current.surgeMove = 0;
  state.turnIndex += 1;
  if (!activeUnit(state)) {
    state.round += 1;
    for (const u of livingUnits(state)) {
      if (u.cooldown > 0) u.cooldown -= 1;
    }
    rebuildTurnOrder(state);
    state.log.push(`— Round ${state.round} —`);
  }
  return activeUnit(state);
}

export { forecastAttack, manhattan };
