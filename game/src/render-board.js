// Board rendering: bright readable terrain, one distinct silhouette per
// unit class drawn with canvas shapes (no emoji art), movement and attack
// overlays that never hide the board, the golden Banner aura ring, and
// floating combat feedback that says why a shot missed.

import { classOf } from './unit-classes.js';
import { terrainAt, mapWidth, mapHeight } from './terrain-maps.js';
import { bannerBonusFor, captainOf, BANNER_AURA_RADIUS } from './banner-morale.js';

export const CELL = 86;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrainTile(ctx, state, x, y) {
  const px = x * CELL, py = y * CELL;
  const ch = state.map.rows[y][x];
  const checker = (x + y) % 2 === 0;
  const base = {
    '.': checker ? '#a8dc6d' : '#97d159',
    R: '#ecd9a8', F: checker ? '#7fc94f' : '#72bc44',
    H: '#e3cf8f', T: '#cfd6dd', '=': '#c99a5b',
    '~': '#4db6e8', '^': '#b9c2cc',
  }[ch];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, CELL, CELL);
  ctx.strokeStyle = 'rgba(60,90,40,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

  if (ch === 'F') {
    for (const [ox, oy, s] of [[24, 30, 1], [58, 22, 0.8], [42, 56, 0.9]]) {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(px + ox - 3, py + oy + 14 * s, 6, 12 * s);
      ctx.fillStyle = '#1e7a34';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 22 * s);
      ctx.lineTo(px + ox - 17 * s, py + oy + 16 * s);
      ctx.lineTo(px + ox + 17 * s, py + oy + 16 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e9e47';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 22 * s);
      ctx.lineTo(px + ox - 10 * s, py + oy + 4 * s);
      ctx.lineTo(px + ox + 10 * s, py + oy + 4 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.fillStyle = '#d9b96a';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 68); ctx.lineTo(px + 43, py + 18); ctx.lineTo(px + 76, py + 68);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff7dd';
    ctx.beginPath();
    ctx.moveTo(px + 33, py + 34); ctx.lineTo(px + 43, py + 18); ctx.lineTo(px + 53, py + 34);
    ctx.lineTo(px + 46, py + 30); ctx.lineTo(px + 40, py + 36);
    ctx.closePath(); ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (const oy of [24, 48, 70]) {
      ctx.beginPath();
      ctx.arc(px + 22, py + oy, 11, Math.PI * 0.15, Math.PI * 0.85);
      ctx.arc(px + 58, py + oy, 11, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = '#a97a3f';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 20, CELL - 8, 13);
    ctx.fillStyle = '#7c5527';
    ctx.fillRect(px + 6, py + 2, 7, CELL - 4);
    ctx.fillRect(px + CELL - 13, py + 2, 7, CELL - 4);
  } else if (ch === '^') {
    ctx.fillStyle = '#8d99a6';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 74); ctx.lineTo(px + 34, py + 14); ctx.lineTo(px + 56, py + 48);
    ctx.lineTo(px + 66, py + 30); ctx.lineTo(px + 82, py + 74);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 30); ctx.lineTo(px + 34, py + 14); ctx.lineTo(px + 42, py + 30);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'T') {
    ctx.strokeStyle = 'rgba(90,100,110,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 7, py + 7, CELL - 14, CELL - 14);
    ctx.fillStyle = '#9aa7b4';
    for (const [ox, oy] of [[7, 7], [CELL - 19, 7], [7, CELL - 19], [CELL - 19, CELL - 19]]) {
      ctx.fillRect(px + ox, py + oy, 12, 12);
    }
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(180,150,90,0.5)';
    for (const [ox, oy] of [[18, 24], [52, 44], [30, 66], [66, 18]]) {
      ctx.beginPath(); ctx.arc(px + ox, py + oy, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  void terrainAt;
}

function drawBannerAura(ctx, state) {
  const captain = captainOf(state);
  if (!captain) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(245,158,11,0.95)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  const cx = captain.x * CELL + CELL / 2;
  const cy = captain.y * CELL + CELL / 2;
  const r = (BANNER_AURA_RADIUS + 0.5) * CELL;
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(245,158,11,0.10)';
  ctx.fill();
  // Label the aura so a first glance explains the golden diamond.
  ctx.font = 'bold 14px system-ui, sans-serif';
  const label = `BANNER AURA +${state.bannerLevel}`;
  const w = ctx.measureText(label).width + 16;
  const lx = Math.max(4, Math.min(cx - w / 2, 860 - w - 4));
  const ly = Math.max(4, cy - r - 24);
  ctx.fillStyle = '#b45309';
  roundRect(ctx, lx, ly, w, 21, 7); ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + w / 2, ly + 11);
  ctx.restore();
}

// One silhouette per class. dir = 1 heroes face right, -1 enemies face left.
function drawUnitBody(ctx, unit, cx, cy) {
  const c = classOf(unit);
  const dir = unit.side === 'hero' ? 1 : -1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir, 1);
  ctx.lineJoin = 'round';
  const skin = '#f2c79b';
  const dark = '#1f2937';

  if (unit.classKey === 'wolf') {
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.ellipse(0, 6, 27, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, -6, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); // snout + ears
    ctx.moveTo(32, -4); ctx.lineTo(44, 0); ctx.lineTo(32, 4); ctx.closePath(); ctx.fill();
    ctx.moveTo(16, -14); ctx.lineTo(20, -26); ctx.lineTo(26, -14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(-38, -10, -34, -22); ctx.stroke();
    ctx.lineWidth = 6;
    for (const lx of [-16, 14]) { ctx.beginPath(); ctx.moveTo(lx, 16); ctx.lineTo(lx, 30); ctx.stroke(); }
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(27, -8, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); return;
  }
  if (unit.classKey === 'golem') {
    ctx.fillStyle = c.color;
    roundRect(ctx, -22, -18, 44, 44, 8); ctx.fill();
    roundRect(ctx, -14, -38, 28, 24, 6); ctx.fill();
    ctx.fillStyle = '#57534e';
    roundRect(ctx, -36, -12, 15, 38, 7); ctx.fill();
    roundRect(ctx, 21, -12, 15, 38, 7); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(-6, -27, 3.5, 0, Math.PI * 2); ctx.arc(7, -27, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(0, 12); ctx.lineTo(12, 2); ctx.stroke();
    ctx.restore(); return;
  }

  // Cloak / robe / armor body shared by the humanoid classes.
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-17, 30); ctx.quadraticCurveTo(-19, -8, -9, -16);
  ctx.lineTo(9, -16); ctx.quadraticCurveTo(19, -8, 17, 30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  // Head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -24, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(4, -25, 1.8, 0, Math.PI * 2); ctx.fill();

  if (unit.classKey === 'captain' || unit.classKey === 'warlord') {
    // Banner pole behind the captain; warlord gets horns and a cape instead.
    if (unit.classKey === 'captain') {
      ctx.strokeStyle = '#7c5527'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-15, 30); ctx.lineTo(-15, -52); ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-15, -52); ctx.lineTo(16, -44); ctx.lineTo(-15, -34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff7dd';
      ctx.beginPath(); ctx.arc(-4, -43, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#450a0a';
      ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-30, 30); ctx.lineTo(-6, 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, -32); ctx.quadraticCurveTo(-22, -42, -20, -52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -32); ctx.quadraticCurveTo(22, -42, 20, -52); ctx.stroke();
    }
    ctx.fillStyle = c.trim; // helmet band + plume
    ctx.fillRect(-11, -36, 22, 7);
    ctx.fillStyle = unit.classKey === 'captain' ? '#ef4444' : '#1f2937';
    ctx.beginPath(); ctx.ellipse(0, -40, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
    // Shield and sword
    ctx.fillStyle = unit.classKey === 'captain' ? '#1d4ed8' : '#991b1b';
    ctx.beginPath();
    ctx.moveTo(10, -10); ctx.lineTo(26, -10); ctx.lineTo(26, 12);
    ctx.quadraticCurveTo(18, 24, 10, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, 6); ctx.lineTo(34, -16); ctx.stroke();
  } else if (unit.classKey === 'archer' || unit.classKey === 'cultist') {
    ctx.fillStyle = c.color; // hood
    ctx.beginPath();
    ctx.moveTo(-13, -18); ctx.quadraticCurveTo(0, -46, 14, -20);
    ctx.quadraticCurveTo(0, -28, -13, -18); ctx.closePath(); ctx.fill();
    if (unit.classKey === 'archer') {
      ctx.strokeStyle = '#7c5527'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(16, -4, 24, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
      const top = [16 + 24 * Math.cos(-Math.PI * 0.42), -4 + 24 * Math.sin(-Math.PI * 0.42)];
      const bot = [16 + 24 * Math.cos(Math.PI * 0.42), -4 + 24 * Math.sin(Math.PI * 0.42)];
      ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(34, -4); ctx.stroke();
    } else {
      ctx.fillStyle = '#a855f7';
      ctx.beginPath(); ctx.arc(22, -8, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath(); ctx.arc(19, -11, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (unit.classKey === 'pyro') {
    ctx.fillStyle = '#9a3412'; // pointy hat
    ctx.beginPath();
    ctx.moveTo(-15, -30); ctx.lineTo(3, -58); ctx.lineTo(15, -30);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-18, -33, 36, 6);
    ctx.strokeStyle = '#7c5527'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20, 28); ctx.lineTo(20, -26); ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(20, -34, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(20, -36, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.classKey === 'scout') {
    ctx.fillStyle = '#4c1d95'; // swept cloak + hood
    ctx.beginPath();
    ctx.moveTo(-8, -16); ctx.quadraticCurveTo(-34, 4, -26, 30); ctx.lineTo(-8, 30);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, -20); ctx.quadraticCurveTo(2, -42, 13, -22);
    ctx.quadraticCurveTo(0, -29, -12, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, 8); ctx.lineTo(30, -2); ctx.stroke();
    ctx.fillStyle = '#facc15'; ctx.fillRect(9, 5, 6, 6);
  } else if (unit.classKey === 'cleric') {
    ctx.fillStyle = '#f59e0b'; // circlet
    ctx.fillRect(-11, -34, 22, 5);
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20, 28); ctx.lineTo(20, -30); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(20, -44); ctx.lineTo(20, -24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -36); ctx.lineTo(29, -36); ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(0, 2, 6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.classKey === 'brute') {
    ctx.fillStyle = '#292524'; // wild hair
    ctx.beginPath(); ctx.arc(0, -30, 12, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c5527'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, 20); ctx.lineTo(26, -18); ctx.stroke();
    ctx.fillStyle = '#d6d3d1'; // axe head
    ctx.beginPath();
    ctx.moveTo(26, -26); ctx.quadraticCurveTo(46, -18, 40, 2);
    ctx.quadraticCurveTo(30, -4, 24, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.fillRect(-14, 12, 28, 6); // belt
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, ui) {
  const cx = unit.x * CELL + CELL / 2;
  const cy = unit.y * CELL + CELL / 2 + 13;
  // Shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 32, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#2563eb' : '#dc2626';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 32, 27, 9, 0, 0, Math.PI * 2); ctx.stroke();
  if (ui.activeId === unit.id) {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 40, 0, Math.PI * 2); ctx.stroke();
  }
  if (ui.hoverId === unit.id) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 36, 0, Math.PI * 2); ctx.stroke();
  }
  drawUnitBody(ctx, unit, cx, cy);

  // Name plate + HP bar (big enough to read shrunk to 768 wide)
  const label = unit.name;
  ctx.font = 'bold 14px system-ui, sans-serif';
  const w = Math.max(52, ctx.measureText(label).width + 14);
  const lx = cx - w / 2, ly = unit.y * CELL + 3;
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(30,64,175,0.92)' : 'rgba(153,27,27,0.92)';
  roundRect(ctx, lx, ly, w, 19, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, ly + 10);
  const bw = 54, bx = cx - bw / 2, by = (unit.y + 1) * CELL - 13;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, 11, 4); ctx.fill();
  ctx.fillStyle = unit.hp / unit.maxHp > 0.45 ? '#22c55e' : '#ef4444';
  roundRect(ctx, bx, by, bw * Math.max(0, unit.hp / unit.maxHp), 7, 3); ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.max(0, unit.hp)}/${unit.maxHp}`, cx, by + 4);

  const zone = bannerBonusFor(state, unit).zone;
  if (zone === 'isolated') {
    ctx.font = 'bold 12px system-ui, sans-serif';
    const text = 'ISOLATED';
    const tw = ctx.measureText(text).width + 12;
    ctx.fillStyle = '#7c2d12';
    roundRect(ctx, cx - tw / 2, ly + 21, tw, 17, 5); ctx.fill();
    ctx.fillStyle = '#fed7aa';
    ctx.fillText(text, cx, ly + 30);
  }
  if (unit.guarding) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#334155';
    roundRect(ctx, cx - 26, ly + 21, 52, 17, 5); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('GUARD', cx, ly + 30);
  }
}

// ui: { moveTiles, targetTiles, blastTiles, activeId, hoverId, floaters }
export function drawBoard(ctx, state, ui) {
  const w = mapWidth(state.map) * CELL;
  const h = mapHeight(state.map) * CELL;
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < mapHeight(state.map); y++) {
    for (let x = 0; x < mapWidth(state.map); x++) drawTerrainTile(ctx, state, x, y);
  }
  drawBannerAura(ctx, state);

  for (const t of ui.moveTiles || []) {
    ctx.fillStyle = 'rgba(37,99,235,0.17)';
    ctx.fillRect(t.x * CELL + 3, t.y * CELL + 3, CELL - 6, CELL - 6);
    ctx.strokeStyle = 'rgba(37,99,235,0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(t.x * CELL + 4, t.y * CELL + 4, CELL - 8, CELL - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(t.x * CELL + CELL / 2, t.y * CELL + CELL / 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  for (const t of ui.targetTiles || []) {
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 5;
    ctx.strokeRect(t.x * CELL + 5, t.y * CELL + 5, CELL - 10, CELL - 10);
    ctx.fillStyle = 'rgba(220,38,38,0.16)';
    ctx.fillRect(t.x * CELL + 3, t.y * CELL + 3, CELL - 6, CELL - 6);
  }
  for (const t of ui.blastTiles || []) {
    ctx.fillStyle = 'rgba(249,115,22,0.45)';
    ctx.fillRect(t.x * CELL + 3, t.y * CELL + 3, CELL - 6, CELL - 6);
    ctx.strokeStyle = '#ea580c'; ctx.lineWidth = 4;
    ctx.strokeRect(t.x * CELL + 5, t.y * CELL + 5, CELL - 10, CELL - 10);
  }

  const sorted = [...state.units].filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, ui);

  for (const f of ui.floaters || []) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    if (f.sub) {
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(f.sub, f.x, f.y + 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(f.sub, f.x, f.y + 22);
    }
  }
}
