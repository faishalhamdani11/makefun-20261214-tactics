// Enemy AI: every enemy scores each tile it can reach against each hero it
// could hit from there, using the same forecast the player sees. It prefers
// kills, then wounded heroes, then the Captain (dropping the Banner wins),
// and it values forest cover and hills for itself. Wolves hunt Isolated
// heroes, which is exactly the pressure the Banner mechanic creates.

import { reachableTiles, attackTargetsFrom, livingUnits } from './game-state.js';
import { forecastAttack } from './damage-forecast.js';
import { bannerBonusFor, manhattan } from './banner-morale.js';
import { terrainAt } from './terrain-maps.js';

export function chooseEnemyAction(state, enemy) {
  const tiles = reachableTiles(state, enemy);
  let best = null;
  for (const tile of tiles) {
    const probe = { ...enemy, x: tile.x, y: tile.y };
    const terrain = terrainAt(state.map, tile.x, tile.y);
    const groundBonus = terrain.cover * 0.15 + terrain.hitBonus * 0.2 + terrain.defBonus * 2;
    for (const hero of attackTargetsFrom(state, enemy, tile.x, tile.y)) {
      const f = forecastAttack(state, probe, hero);
      let score = (f.dmg * f.hit) / 100 + groundBonus;
      if (f.kills) score += 60;
      score += (1 - hero.hp / hero.maxHp) * 18;
      if (hero.classKey === 'captain') score += 13;
      if (bannerBonusFor(state, hero).zone === 'isolated') score += 14;
      if (f.counter) score -= (f.counter.dmg * f.counter.hit) / 160;
      if (!best || score > best.score) best = { score, tile, target: hero };
    }
  }
  if (best) return { moveTo: best.tile, target: best.target };

  // No attack in reach: advance on the most vulnerable hero, preferring
  // ground that protects the enemy when it arrives.
  const heroes = livingUnits(state, 'hero');
  let bestTile = { x: enemy.x, y: enemy.y };
  let bestScore = -Infinity;
  for (const tile of tiles) {
    let nearest = Infinity;
    let preyBonus = 0;
    for (const hero of heroes) {
      const d = Math.abs(tile.x - hero.x) + Math.abs(tile.y - hero.y);
      if (d < nearest) nearest = d;
      if (bannerBonusFor(state, hero).zone === 'isolated') preyBonus = Math.max(preyBonus, 6 - d);
    }
    const terrain = terrainAt(state.map, tile.x, tile.y);
    const score = -nearest * 4 + preyBonus + terrain.cover * 0.1;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  void manhattan;
  return { moveTo: bestTile, target: null };
}
