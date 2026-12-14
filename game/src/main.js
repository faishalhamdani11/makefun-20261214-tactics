// Bannerfall Tactics: input, HUD, turn sequencing and demo scenes.
// Rules live in game-state.js, forecasts in damage-forecast.js, the Banner
// in banner-morale.js, enemy decisions in enemy-ai.js, art in render-board.js.

import { createBattle, activeUnit, upcomingTurns, reachableTiles, attackTargetsFrom,
  performAttack, performAbility, advanceTurn, unitAt, livingUnits } from './game-state.js';
import { classOf } from './unit-classes.js';
import { terrainAt } from './terrain-maps.js';
import { bannerBonusFor, BANNER_MAX_LEVEL } from './banner-morale.js';
import { forecastAttack, inRange } from './damage-forecast.js';
import { chooseEnemyAction } from './enemy-ai.js';
import { drawBoard, CELL } from './render-board.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const els = Object.fromEntries(
  ['mission', 'banner-meter', 'score-box', 'turn-ribbon', 'unit-card', 'forecast',
   'actions', 'log', 'hintbar', 'overlay'].map((id) => [id, document.getElementById(id)]));

let state;
let mode = 'move'; // move | action | piercing | fireball | heal | busy | over
let moved = false;
let dashBonus = 0;
let hover = null;
let floaters = [];
let campaignScore = 0;
let demoMode = null;

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800, 1);
  document.getElementById('stage').style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);

function addFloaters(events) {
  for (const e of events) {
    if (!e.unit) continue;
    floaters.push({
      text: e.text || '',
      sub: e.type === 'miss' ? e.reason : '',
      x: e.unit.x * CELL + CELL / 2,
      y: e.unit.y * CELL + 26,
      color: e.type === 'heal' ? '#16a34a' : e.type === 'miss' ? '#f8fafc' : '#ef4444',
      ttl: demoMode ? 99999 : 110,
    });
  }
}

function currentMoveTiles() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || mode !== 'move') return [];
  return reachableTiles(state, unit, dashBonus);
}

function currentTargetTiles() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero') return [];
  if (mode === 'action' || mode === 'move' || mode === 'piercing') {
    return attackTargetsFrom(state, unit).map((t) => ({ x: t.x, y: t.y }));
  }
  if (mode === 'heal') {
    return livingUnits(state, 'hero')
      .filter((t) => Math.abs(t.x - unit.x) + Math.abs(t.y - unit.y) <= 2)
      .map((t) => ({ x: t.x, y: t.y }));
  }
  return [];
}

function currentBlastTiles() {
  if (mode !== 'fireball' || !hover) return [];
  return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: hover.x + dx, y: hover.y + dy }))
    .filter((t) => t.x >= 0 && t.y >= 0 && t.x < 10 && t.y < 7);
}

function draw() {
  const unit = activeUnit(state);
  drawBoard(ctx, state, {
    moveTiles: currentMoveTiles(),
    targetTiles: currentTargetTiles(),
    blastTiles: currentBlastTiles(),
    activeId: unit ? unit.id : -1,
    hoverId: hover && unitAt(state, hover.x, hover.y) ? unitAt(state, hover.x, hover.y).id : -1,
    floaters,
  });
  for (const f of floaters) { if (!demoMode) { f.y -= 0.45; f.ttl -= 1; } }
  floaters = floaters.filter((f) => f.ttl > 0);
  requestAnimationFrame(draw);
}

function zoneText(unit) {
  const zone = bannerBonusFor(state, unit);
  if (unit.side !== 'hero') return '';
  if (zone.zone === 'aura') {
    return `<div class="zone zone-aura">IN BANNER AURA: +${state.bannerLevel} DMG · +${state.bannerLevel * 5} HIT</div>`;
  }
  if (zone.zone === 'isolated') {
    return '<div class="zone zone-isolated">ISOLATED: -2 DMG · -15 HIT — wolves hunt stragglers!</div>';
  }
  return '<div class="zone zone-near">Near the Banner (no bonus, not isolated)</div>';
}

function renderHud() {
  const unit = activeUnit(state);
  els.mission.innerHTML = `${state.map.name} · Round ${state.round}` +
    `<div class="obj">${state.map.objective}</div>`;
  const pips = Array.from({ length: BANNER_MAX_LEVEL }, (_, i) =>
    `<span class="pip${i < state.bannerLevel ? ' on' : ''}">▲</span>`).join('');
  els['banner-meter'].innerHTML =
    `<div class="label">BANNER Lv${state.bannerLevel} — AURA +${state.bannerLevel} DMG</div><div class="pips">${pips}</div>`;
  els['score-box'].innerHTML =
    `<div>SCORE <span class="score">${campaignScore + state.score}</span></div>` +
    `<div>Enemies left: ${livingUnits(state, 'enemy').length}</div>`;

  const upcoming = upcomingTurns(state, 9);
  els['turn-ribbon'].innerHTML = '<span class="ribbon-label">TURN<br>ORDER</span>' +
    upcoming.map((u, i) => {
      const c = classOf(u);
      return `${i ? '<span class="arrow">›</span>' : ''}` +
        `<span class="turn-chip ${u.side}${i === 0 ? ' now' : ''}">` +
        `<span class="dot" style="background:${u.classKey === 'cleric' ? '#f59e0b' : c.color}">${u.name[0]}</span>${u.name}</span>`;
    }).join('');

  const shown = (hover && unitAt(state, hover.x, hover.y)) || unit;
  if (shown) {
    const c = classOf(shown);
    els['unit-card'].innerHTML =
      `<div class="name"><span class="side-${shown.side}">${shown.name}</span> · ${c.title}</div>` +
      `<div class="stats">HP ${Math.max(0, shown.hp)}/${shown.maxHp} · Move ${c.move} · ` +
      `Range ${c.minRange === c.maxRange ? c.minRange : c.minRange + '–' + c.maxRange} · ` +
      `ATK ${c.atk} · DEF ${c.def} · Speed ${c.speed}</div>` + zoneText(shown);
  }

  renderForecast(unit);
  renderActions(unit);
  els.log.innerHTML = state.log.slice(-6)
    .map((line, i, arr) => `<div class="${i === arr.length - 1 ? 'latest' : ''}">${line}</div>`).join('');
  els.hintbar.innerHTML =
    '<span><b>Click</b> blue tile = move · red enemy = attack</span>' +
    '<span><b>S</b> ability</span><span><b>G</b> guard</span><span><b>Space</b> wait</span>' +
    '<span>Forest = cover · Hill = +HIT · Fort = armor</span>';
}

function renderForecast(unit) {
  const target = hover ? unitAt(state, hover.x, hover.y) : null;
  if (unit && unit.side === 'hero' && target && target.side === 'enemy' && inRange(unit, target)) {
    const f = forecastAttack(state, unit, target, { piercing: mode === 'piercing' });
    els.forecast.innerHTML =
      `<h2>FORECAST — ${unit.name} → ${target.name}${mode === 'piercing' ? ' (PIERCING)' : ''}</h2>` +
      `<div class="big"><span class="dmg">${f.dmg} DMG</span> · <span class="hit">${f.hit}% HIT</span>` +
      ` · ${f.crit}% crit${f.kills ? ' · <span class="kill">KILL!</span>' : ''}</div>` +
      `<div class="lines">${f.lines.join('<br>')}</div>` +
      (f.counter
        ? `<div class="counter">Counter: ${f.counter.dmg} DMG at ${f.counter.hit}% — ${target.name} strikes back!</div>`
        : '<div class="counter">No counterattack.</div>');
    return;
  }
  if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < 10 && hover.y < 7) {
    const t = terrainAt(state.map, hover.x, hover.y);
    const notes = {
      Forest: 'Cover: attackers suffer -20 HIT. Move cost 2.',
      Hill: 'Height: +15 HIT, ranged attacks +1 DMG. Move cost 2.',
      Fort: 'Cover -15 HIT and +2 armor for whoever holds it.',
      River: 'Impassable. The bridge is the only crossing.',
      Mountain: 'Impassable.',
      Bridge: 'The choke point. Hold it with the Captain!',
    };
    els.forecast.innerHTML = `<h2>TERRAIN — ${t.name.toUpperCase()}</h2>` +
      `<div class="lines">${notes[t.name] || 'Open ground. No bonus.'}<br><br>` +
      `Hover an enemy in range to preview damage before you commit.</div>`;
    return;
  }
  els.forecast.innerHTML = '<h2>THE BANNER</h2><div class="lines">' +
    'Kills raise the Banner. Heroes within 3 tiles of the Captain gain ' +
    `+${state.bannerLevel} DMG and +${state.bannerLevel * 5} HIT. ` +
    'Heroes 5+ tiles away are Isolated: -2 DMG, -15 HIT.</div>';
}

function renderActions(unit) {
  const heroTurn = unit && unit.side === 'hero' && mode !== 'busy' && !state.over;
  const c = unit ? classOf(unit) : null;
  const abilityReady = heroTurn && c.ability && unit.cooldown === 0;
  els.actions.innerHTML =
    `<button id="btn-attack" ${heroTurn ? '' : 'disabled'} class="${mode === 'action' ? 'armed' : ''}">` +
    `<span class="key">A</span>Attack<small>Click a red-ringed enemy</small></button>` +
    `<button id="btn-ability" ${abilityReady ? '' : 'disabled'} ` +
    `class="${['piercing', 'fireball', 'heal'].includes(mode) ? 'armed' : ''}">` +
    `<span class="key">S</span>${c && c.abilityName ? c.abilityName : 'Ability'}` +
    `<small>${unit && unit.cooldown > 0 ? 'Cooldown ' + unit.cooldown + ' rounds' : c ? c.abilityText : ''}</small></button>` +
    `<button id="btn-guard" ${heroTurn ? '' : 'disabled'}><span class="key">G</span>Guard` +
    `<small>+3 armor until your next turn</small></button>` +
    `<button id="btn-wait" ${heroTurn ? '' : 'disabled'}><span class="key">Space</span>Wait` +
    `<small>End this unit's turn</small></button>`;
  document.getElementById('btn-attack').onclick = () => { mode = 'action'; renderHud(); };
  document.getElementById('btn-ability').onclick = useAbilityButton;
  document.getElementById('btn-guard').onclick = () => {
    if (!heroTurn) return;
    unit.guarding = true;
    state.log.push(`${unit.name} guards (+3 armor).`);
    endActivation();
  };
  document.getElementById('btn-wait').onclick = () => { if (heroTurn) endActivation(); };
}

function useAbilityButton() {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || unit.cooldown > 0) return;
  const ability = classOf(unit).ability;
  if (ability === 'rally') {
    addFloaters(performAbility(state, unit, null));
    endActivation();
  } else if (ability === 'dash') {
    unit.cooldown = 2;
    dashBonus = 4;
    moved = false;
    mode = 'move';
    state.log.push('Scout dashes: +4 movement, still may attack.');
    renderHud();
  } else {
    mode = ability; // piercing | fireball | heal: pick a target next click
    state.log.push(`${unit.name}: choose a target for ${classOf(unit).abilityName}.`);
    renderHud();
  }
}

function endActivation() {
  if (state.over) { showOverlay(); renderHud(); return; }
  advanceTurn(state);
  moved = false;
  dashBonus = 0;
  beginActivation();
}

function beginActivation() {
  const unit = activeUnit(state);
  if (unit) unit.guarding = false; // stance lasted through the enemy turns
  renderHud();
  if (state.over || !unit) { showOverlay(); return; }
  if (unit.side === 'hero') {
    mode = 'move';
    renderHud();
    return;
  }
  mode = 'busy';
  renderHud();
  setTimeout(() => runEnemyTurn(unit), demoMode ? 0 : 620);
}

function runEnemyTurn(enemy) {
  if (state.over || enemy.hp <= 0) { endActivation(); return; }
  const action = chooseEnemyAction(state, enemy);
  enemy.x = action.moveTo.x;
  enemy.y = action.moveTo.y;
  renderHud();
  setTimeout(() => {
    if (action.target && action.target.hp > 0 && inRange(enemy, action.target)) {
      addFloaters(performAttack(state, enemy, action.target));
    } else {
      state.log.push(`${enemy.name} advances.`);
    }
    renderHud();
    setTimeout(endActivation, demoMode ? 0 : 520);
  }, demoMode ? 0 : 480);
}

function showOverlay() {
  if (!state.over) { els.overlay.hidden = true; return; }
  mode = 'over';
  const won = state.over === 'victory';
  const lastMap = state.mapIndex >= 2;
  const stars = won ? (state.heroesLost === 0 ? '★★★' : state.heroesLost === 1 ? '★★☆' : '★☆☆') : '';
  els.overlay.innerHTML = `<div class="overlay-card">
    <h1>${won ? (lastMap ? 'THE BANNER ENDURES!' : 'VICTORY!') : 'THE BANNER FALLS'}</h1>
    ${won ? `<div class="stars">${stars}</div>` : ''}
    <p>${won
      ? `Map cleared in round ${state.round} · Banner Lv${state.bannerLevel} · ${state.kills} kills`
      : 'The Captain has fallen. Keep heroes inside the aura and try again.'}</p>
    <p>Score: ${campaignScore + state.score}</p>
    <button id="overlay-btn">${won && !lastMap ? 'Next map →' : 'Play again'}</button>
  </div>`;
  els.overlay.hidden = false;
  document.getElementById('overlay-btn').onclick = () => {
    els.overlay.hidden = true;
    if (won && !lastMap) {
      campaignScore += state.score;
      startBattle(state.mapIndex + 1, state.bannerLevel);
    } else {
      campaignScore = 0;
      startBattle(0, 0);
    }
  };
}

function startBattle(mapIndex, carryBanner) {
  state = createBattle(mapIndex, carryBanner);
  floaters = [];
  hover = null;
  moved = false;
  dashBonus = 0;
  els.overlay.hidden = true;
  beginActivation();
}

canvas.addEventListener('mousemove', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / (rect.width / 10));
  const y = Math.floor((ev.clientY - rect.top) / (rect.height / 7));
  if (!hover || hover.x !== x || hover.y !== y) {
    hover = { x, y };
    renderHud();
  }
});

canvas.addEventListener('click', (ev) => {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || mode === 'busy' || state.over) return;
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / (rect.width / 10));
  const y = Math.floor((ev.clientY - rect.top) / (rect.height / 7));
  const clicked = unitAt(state, x, y);

  if (mode === 'fireball') {
    if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= 3) {
      addFloaters(performAbility(state, unit, { x, y }));
      endActivation();
    }
    return;
  }
  if (mode === 'heal') {
    if (clicked && clicked.side === 'hero' &&
        Math.abs(clicked.x - unit.x) + Math.abs(clicked.y - unit.y) <= 2) {
      addFloaters(performAbility(state, unit, clicked));
      endActivation();
    }
    return;
  }
  if (clicked && clicked.side === 'enemy' && inRange(unit, clicked)) {
    if (mode === 'piercing') addFloaters(performAbility(state, unit, clicked));
    else addFloaters(performAttack(state, unit, clicked));
    endActivation();
    return;
  }
  if (mode === 'move') {
    const tile = currentMoveTiles().find((t) => t.x === x && t.y === y);
    if (tile && (x !== unit.x || y !== unit.y)) {
      unit.x = x; unit.y = y;
      moved = true;
      dashBonus = 0;
      mode = 'action';
      const zone = bannerBonusFor(state, unit).zone;
      state.log.push(`${unit.name} moves${zone === 'isolated' ? ' — now ISOLATED from the Banner!' : zone === 'aura' ? ' — inside the Banner aura.' : '.'}`);
      renderHud();
    }
  }
});

window.addEventListener('keydown', (ev) => {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'hero' || mode === 'busy' || state.over) return;
  if (ev.key === ' ') { ev.preventDefault(); endActivation(); }
  else if (ev.key === 'g' || ev.key === 'G') { unit.guarding = true; endActivation(); }
  else if (ev.key === 's' || ev.key === 'S') useAbilityButton();
  else if (ev.key === 'a' || ev.key === 'A') { mode = 'action'; renderHud(); }
  else if (ev.key === 'Escape') { mode = moved ? 'action' : 'move'; renderHud(); }
});

// Deterministic demo scenes for screenshots: real game state, arranged so
// each shot proves a different criterion (core loop, ability combo,
// late-game map, victory).
function setupDemo(name) {
  demoMode = name;
  const byClass = (k) => state.units.find((u) => u.classKey === k);
  const place = (u, x, y, hp) => { u.x = x; u.y = y; if (hp) u.hp = hp; };
  const setActive = (u) => {
    state.turnOrder = [u.id, ...state.turnOrder.filter((id) => id !== u.id)];
    state.turnIndex = 0;
  };

  if (name === 'cover') {
    state = createBattle(0, 3);
    state.round = 3; state.score = 420; state.kills = 2;
    place(byClass('captain'), 4, 3);
    place(byClass('archer'), 4, 1);           // on the hill, in range of the cultist
    place(byClass('pyro'), 3, 4);
    place(byClass('scout'), 5, 3, 14);        // holding the bridge
    place(byClass('cleric'), 2, 3);
    const cultist = byClass('cultist'); place(cultist, 6, 2, 15); // in forest cover
    place(state.units.filter((u) => u.classKey === 'brute')[0], 6, 3, 17);
    place(state.units.filter((u) => u.classKey === 'wolf')[0], 7, 5);
    place(state.units.filter((u) => u.classKey === 'brute')[1], 8, 4);
    place(state.units.filter((u) => u.classKey === 'wolf')[1], 9, 1);
    setActive(byClass('archer'));
    hover = { x: 6, y: 2 };
    mode = 'move';
    state.log = [
      'Scout holds the bridge inside the Banner aura.',
      'Wolf missed Scout — bridge choke, Captain nearby.',
      'Banner Lv3: aura heroes +3 DMG, +15 HIT.',
      'Archer on the hill: forecast before you commit.',
    ];
  } else if (name === 'combo') {
    state = createBattle(1, 2);
    state.round = 4; state.score = 780; state.kills = 3;
    place(byClass('captain'), 4, 4);
    place(byClass('pyro'), 4, 3);
    place(byClass('scout'), 0, 6, 12);        // isolated: the risk on show
    place(byClass('archer'), 3, 5);
    place(byClass('cleric'), 5, 5, 15);
    place(byClass('brute'), 4, 1, 18);
    const wolves = state.units.filter((u) => u.classKey === 'wolf');
    place(wolves[0], 5, 1); place(wolves[1], 3, 1, 9); place(wolves[2], 8, 3);
    const cultists = state.units.filter((u) => u.classKey === 'cultist');
    place(cultists[0], 6, 0); place(cultists[1], 0, 3);
    setActive(byClass('pyro'));
    hover = { x: 4, y: 1 };
    mode = 'fireball';
    state.log = [
      'Wolves cluster in the pines — Fireball bait.',
      'Scout is ISOLATED: -2 DMG, -15 HIT. Wolves know it.',
      'Pyro aims the blast: friendly fire is real.',
    ];
  } else if (name === 'keep') {
    state = createBattle(2, 4);
    state.round = 5; state.score = 1240; state.kills = 4;
    place(byClass('captain'), 4, 3, 21);
    place(byClass('archer'), 3, 2);
    place(byClass('pyro'), 3, 4);
    place(byClass('scout'), 5, 4, 16);
    place(byClass('cleric'), 2, 3);
    place(byClass('golem'), 5, 3, 26);
    place(byClass('warlord'), 7, 3);
    const cultists = state.units.filter((u) => u.classKey === 'cultist');
    place(cultists[0], 7, 1); place(cultists[1], 7, 5);
    const brutes = state.units.filter((u) => u.classKey === 'brute');
    place(brutes[0], 6, 2, 15); place(brutes[1], 6, 4);
    place(byClass('wolf'), 8, 5);
    setActive(byClass('captain'));
    hover = { x: 5, y: 3 };
    mode = 'move';
    state.log = [
      'The Golem blocks the keep gate: DEF 5.',
      'Cultist missed Archer — hill height and Banner.',
      'Warlord ahead: his aura strengthens his guard.',
      'Captain to act: Rally, or strike the Golem?',
    ];
  } else if (name === 'victory') {
    state = createBattle(2, 5);
    state.round = 8; state.kills = 7; state.score = 0;
    place(byClass('captain'), 7, 3, 19);
    place(byClass('archer'), 5, 2);
    place(byClass('pyro'), 5, 4, 11);
    place(byClass('scout'), 8, 4, 13);
    place(byClass('cleric'), 6, 3);
    for (const e of livingUnits(state, 'enemy')) e.hp = 0;
    state.over = 'victory';
    state.score = 500 + 5 * 100 + 5 * 150 - 7 * 40;
    campaignScore = 1620;
    state.log = ['Warlord defeated!', 'The Banner still flies at Lv5.'];
    showOverlay();
  }
  renderHud();
}

const params = new URLSearchParams(location.search);
fitStage();
if (params.get('demo')) {
  setupDemo(params.get('demo'));
} else {
  startBattle(0, 0);
}
draw();

// Headless playtest hook (also handy for debugging in the console).
window.__bannerfall = {
  get state() { return state; },
  get mode() { return mode; },
  startBattle, setupDemo,
};
