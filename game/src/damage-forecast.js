// Damage forecast: before any attack lands, the player sees damage, hit
// chance, crit chance, the counterattack, and a line-by-line breakdown of
// WHY: banner aura, isolation, forest cover, hill height, armor, guarding.
// When a shot misses, the game names the biggest reason it missed.

import { classOf } from './unit-classes.js';
import { terrainAt } from './terrain-maps.js';
import { bannerBonusFor, warlordBonusFor, manhattan } from './banner-morale.js';

export function inRange(attacker, target) {
  const c = classOf(attacker);
  const d = manhattan(attacker, target);
  return d >= c.minRange && d <= c.maxRange;
}

export function forecastAttack(state, attacker, defender, options = {}) {
  const a = classOf(attacker);
  const d = classOf(defender);
  const lines = [];
  let dmg = a.atk;
  let hit = 85;
  lines.push(`Base ${a.atk} DMG · 85 HIT`);

  const banner = bannerBonusFor(state, attacker);
  if (banner.zone === 'aura' && state.bannerLevel > 0) {
    dmg += banner.dmg; hit += banner.hit;
    lines.push(`Banner Lv${state.bannerLevel} aura +${banner.dmg} DMG +${banner.hit} HIT`);
  } else if (banner.zone === 'isolated') {
    dmg += banner.dmg; hit += banner.hit;
    lines.push('ISOLATED from Banner -2 DMG -15 HIT');
  }
  const warlord = warlordBonusFor(state, attacker);
  if (warlord.dmg) {
    dmg += warlord.dmg; hit += warlord.hit;
    lines.push(`Warlord's presence +${warlord.dmg} DMG +${warlord.hit} HIT`);
  }

  const atkTerrain = terrainAt(state.map, attacker.x, attacker.y);
  if (atkTerrain.hitBonus) {
    hit += atkTerrain.hitBonus;
    if (a.maxRange > 1) dmg += 1;
    lines.push(`Hill height +${atkTerrain.hitBonus} HIT${a.maxRange > 1 ? ' +1 DMG' : ''}`);
  }

  const defTerrain = terrainAt(state.map, defender.x, defender.y);
  if (defTerrain.cover && !options.piercing) {
    hit -= defTerrain.cover;
    lines.push(`${defTerrain.name} cover -${defTerrain.cover} HIT`);
  }
  if (options.piercing) lines.push('Piercing: ignores cover and armor');

  // Scout backstab: striking from the side opposite the Captain's banner
  // line is complicated; instead a scout hits harder next to an ally.
  if (attacker.classKey === 'scout') {
    const allyNear = state.units.some((u) =>
      u.side === attacker.side && u.id !== attacker.id && u.hp > 0 && manhattan(u, defender) === 1);
    if (allyNear) { dmg += 4; lines.push('Backstab (ally pins target) +4 DMG'); }
  }

  const armor = options.piercing ? 0 : d.def + defTerrain.defBonus + (defender.guarding ? 3 : 0);
  if (armor) {
    dmg -= armor;
    lines.push(`Armor ${d.def}${defTerrain.defBonus ? ' + fort ' + defTerrain.defBonus : ''}${defender.guarding ? ' + guard 3' : ''} = -${armor} DMG`);
  }
  dmg = Math.max(1, dmg);
  hit = Math.max(30, Math.min(98, hit));
  const crit = attacker.classKey === 'scout' ? 20 : 10;

  let counter = null;
  if (defender.hp > dmg && inRange(defender, attacker) && !options.noCounter) {
    const back = forecastAttack(state, defender, attacker, { noCounter: true });
    counter = { dmg: Math.max(1, Math.round(back.dmg * 0.7)), hit: back.hit };
  }
  return { dmg, hit, crit, lines, counter, kills: dmg >= defender.hp };
}

// Resolve one attack. Returns an event the UI turns into floating text and
// a log line that explains a miss instead of just saying "miss".
export function resolveAttack(state, attacker, defender, options, rng) {
  const f = forecastAttack(state, attacker, defender, options);
  const roll = Math.floor(rng() * 100);
  if (roll >= f.hit) {
    const defTerrain = terrainAt(state.map, defender.x, defender.y);
    const banner = bannerBonusFor(state, attacker);
    let reason = 'the shot went wide';
    if (defTerrain.cover && !options.piercing) reason = `${defTerrain.name.toLowerCase()} cover (-${defTerrain.cover} HIT)`;
    else if (banner.zone === 'isolated') reason = 'Isolated from the Banner (-15 HIT)';
    else if (defender.guarding) reason = 'the target was guarding';
    return { hit: false, dmg: 0, crit: false, forecast: f, reason };
  }
  const crit = rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
  defender.hp -= dmg;
  return { hit: true, dmg, crit, forecast: f, killed: defender.hp <= 0 };
}
