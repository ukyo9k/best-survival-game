// Emberfall Vale — everything the eye sees.
// One clear job: draw the world, the survivor, the wolves, the light of
// day and night, and the HUD — all on one canvas, in the Vale's own art.

import {
  TILE, VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_SECONDS, DAY_FRACTION, DUSK_FRACTION,
  NIGHT_FRACTION, CAMPFIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS, WIN_DAY,
  RECIPES, TIPS,
} from './config.js';
import { TERRAIN, tileAt } from './world.js';
import { clamp, distance } from './random.js';
import { inventoryList, canAfford } from './crafting.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;

export function cameraFor(state) {
  const p = state.player;
  const x = clamp(p.x - VIEW_W / 2, 0, Math.max(0, state.world.widthPx - VIEW_W));
  const y = clamp(p.y - VIEW_H / 2, 0, Math.max(0, state.world.heightPx - VIEW_H));
  return { x, y };
}

// 0 = high noon, 1 = pitch night. Dusk and dawn sit between.
export function darknessAt(state) {
  const t = (state.timeOfDay % DAY_SECONDS) / DAY_SECONDS;
  if (t < DAY_FRACTION) return 0.06;
  if (t < DUSK_FRACTION) return 0.06 + ((t - DAY_FRACTION) / (DUSK_FRACTION - DAY_FRACTION)) * 0.36;
  if (t < NIGHT_FRACTION) return 0.82;
  return 0.82 - ((t - NIGHT_FRACTION) / (1 - NIGHT_FRACTION)) * 0.76;
}

export function phaseName(state) {
  const t = (state.timeOfDay % DAY_SECONDS) / DAY_SECONDS;
  if (t < DAY_FRACTION) return 'Day';
  if (t < DUSK_FRACTION) return 'Dusk';
  if (t < NIGHT_FRACTION) return 'Night';
  return 'Dawn';
}

function drawTile(ctx, world, tx, ty, sx, sy) {
  const terrain = tileAt(world, tx, ty);
  const wobble = ((tx * 7 + ty * 13) % 5) * 0.02;
  if (terrain === TERRAIN.WATER) {
    ctx.fillStyle = '#2e6f8e';
    ctx.fillRect(sx, sy, TILE, TILE);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    const wave = Math.sin(Date.now() / 700 + tx * 1.3 + ty) * 3;
    ctx.fillRect(sx + 4, sy + 12 + wave, TILE - 8, 2);
    ctx.fillRect(sx + 8, sy + 22 - wave, TILE - 16, 2);
    return;
  }
  if (terrain === TERRAIN.SAND) {
    ctx.fillStyle = '#d9c184';
    ctx.fillRect(sx, sy, TILE, TILE);
    return;
  }
  if (terrain === TERRAIN.FOREST_FLOOR) {
    ctx.fillStyle = '#3f6b2f';
  } else if (terrain === TERRAIN.FLOWERS) {
    ctx.fillStyle = '#5d8a3c';
  } else {
    ctx.fillStyle = '#5a8a3e';
  }
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.fillStyle = `rgba(0,0,0,${0.05 + wobble})`;
  ctx.fillRect(sx, sy, TILE, TILE);
  if (terrain === TERRAIN.FLOWERS) {
    ctx.fillStyle = '#e8e36a';
    ctx.fillRect(sx + 7, sy + 9, 3, 3);
    ctx.fillStyle = '#e58bb0';
    ctx.fillRect(sx + 20, sy + 18, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx + 14, sy + 24, 3, 3);
  }
}

function drawTree(ctx, x, y, sway, kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(Date.now() / 1600 + sway) * 0.02);
  // Trunk
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-3, -2, 6, 14);
  if (kind === 'pine') {
    ctx.fillStyle = '#2c5a26';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-15, -6);
    ctx.lineTo(15, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#356b2e';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(-11, -4);
    ctx.lineTo(11, -4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#7fae4e';
    ctx.beginPath();
    ctx.arc(0, -16, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#93c25f';
    ctx.beginPath();
    ctx.arc(-6, -20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -19, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, x, y, amount) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 8);
  ctx.lineTo(x - 9, y - 10);
  ctx.lineTo(x + 3, y - 13);
  ctx.lineTo(x + 13, y - 2);
  ctx.lineTo(x + 10, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 10);
  ctx.lineTo(x + 3, y - 13);
  ctx.lineTo(x + 8, y - 6);
  ctx.lineTo(x - 4, y - 3);
  ctx.closePath();
  ctx.fill();
  if (amount <= 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x - 6, y - 8, 3, 3);
  }
}

function drawBush(ctx, x, y, amount) {
  ctx.fillStyle = '#3e7a2c';
  ctx.beginPath();
  ctx.arc(x - 7, y + 2, 9, 0, Math.PI * 2);
  ctx.arc(x + 7, y + 2, 9, 0, Math.PI * 2);
  ctx.arc(x, y - 5, 10, 0, Math.PI * 2);
  ctx.fill();
  const berries = Math.min(amount, 4);
  ctx.fillStyle = '#c0392b';
  for (let i = 0; i < berries; i++) {
    ctx.beginPath();
    ctx.arc(x - 8 + i * 5, y - 6 + (i % 2) * 7, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, x, y, t) {
  ctx.fillStyle = '#7a7a80';
  ctx.beginPath();
  ctx.arc(x - 9, y + 6, 5, 0, Math.PI * 2);
  ctx.arc(x + 9, y + 6, 5, 0, Math.PI * 2);
  ctx.arc(x, y + 9, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 2);
  ctx.lineTo(x + 12, y - 4);
  ctx.moveTo(x - 12, y - 4);
  ctx.lineTo(x + 12, y + 2);
  ctx.stroke();
  const flick = Math.sin(t * 11) * 2 + Math.sin(t * 23) * 1.2;
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.moveTo(x, y - 18 - flick);
  ctx.quadraticCurveTo(x - 9, y - 2, x - 3, y + 4);
  ctx.quadraticCurveTo(x + 3, y + 4, x + 9, y - 2);
  ctx.quadraticCurveTo(x + 4, y - 10, x, y - 18 - flick);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(x, y - 12 - flick * 0.6);
  ctx.quadraticCurveTo(x - 5, y, x, y + 4);
  ctx.quadraticCurveTo(x + 5, y, x, y - 12 - flick * 0.6);
  ctx.fill();
}

function drawBarricade(ctx, x, y) {
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 10);
  ctx.lineTo(x + 16, y - 14);
  ctx.moveTo(x - 16, y + 2);
  ctx.lineTo(x + 16, y - 2);
  ctx.moveTo(x - 16, y + 12);
  ctx.lineTo(x + 16, y + 10);
  ctx.stroke();
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 16);
  ctx.lineTo(x - 10, y + 16);
  ctx.moveTo(x + 10, y - 16);
  ctx.lineTo(x + 10, y + 16);
  ctx.stroke();
}

function drawPlayer(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 0.8;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body
  ctx.fillStyle = p.hurtFlash > 0 && Math.floor(t * 14) % 2 === 0 ? '#e05a4e' : '#3f6fb5';
  ctx.beginPath();
  ctx.moveTo(0, -12 + bob * 0.4);
  ctx.quadraticCurveTo(-11, 2, -9, 10);
  ctx.lineTo(9, 10);
  ctx.quadraticCurveTo(11, 2, 0, -12 + bob * 0.4);
  ctx.fill();
  // Head + hood
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -16 + bob * 0.4, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c4f86';
  ctx.beginPath();
  ctx.arc(0, -18 + bob * 0.4, 8.5, Math.PI, 0);
  ctx.fill();
  // Eyes look where the survivor faces
  const ex = Math.cos(p.facing) * 2.5;
  const ey = Math.sin(p.facing) * 1.5;
  ctx.fillStyle = '#1d1d22';
  ctx.fillRect(-3 + ex, -17 + ey + bob * 0.4, 2, 2.5);
  ctx.fillRect(2 + ex, -17 + ey + bob * 0.4, 2, 2.5);
  // Tool in hand: spear or axe, swung on attack
  const swing = p.swing > 0 ? Math.sin(p.swing * Math.PI) * -1.2 : 0;
  const toolAngle = p.swingAngle + swing;
  ctx.save();
  ctx.translate(8, -2);
  ctx.rotate(toolAngle);
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(15, -4);
    ctx.lineTo(15, 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.fillStyle = '#9aa4ad';
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(20, 0);
    ctx.lineTo(12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Torch glow in the off hand
  if (p.hasTorch) {
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.arc(-11, -4, 4 + Math.sin(t * 13) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, t) {
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  if (wolf.state === 'dying') {
    ctx.globalAlpha = Math.max(0, 1 - wolf.dieT);
    ctx.rotate(1.4 * wolf.dieT);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const runBob = Math.sin(wolf.phase * 2) * 1.5;
  ctx.rotate(wolf.facing);
  ctx.fillStyle = wolf.flash > 0 ? '#e8e8e8' : '#5d5d66';
  // Body
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head
  ctx.beginPath();
  ctx.arc(16, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.beginPath();
  ctx.moveTo(12, -6);
  ctx.lineTo(15, -13);
  ctx.lineTo(19, -6);
  ctx.closePath();
  ctx.fill();
  // Snout
  ctx.fillStyle = '#4a4a52';
  ctx.beginPath();
  ctx.moveTo(20, -3);
  ctx.lineTo(28, 0);
  ctx.lineTo(20, 3);
  ctx.closePath();
  ctx.fill();
  // Tail
  ctx.strokeStyle = '#5d5d66';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.quadraticCurveTo(-24, -6 + runBob, -26, 2 + runBob);
  ctx.stroke();
  // Legs
  ctx.strokeStyle = '#4a4a52';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, 6);
  ctx.lineTo(-8, 12 + runBob);
  ctx.moveTo(8, 6);
  ctx.lineTo(8, 12 - runBob);
  ctx.stroke();
  // Eyes: they glow in the dark, so the player sees danger coming.
  ctx.rotate(-wolf.facing);
  ctx.fillStyle = '#ffdf3e';
  ctx.beginPath();
  ctx.arc(18, -3, 1.8, 0, Math.PI * 2);
  ctx.arc(18, 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Health pips when hurt
  if (wolf.health < wolf.maxHealth && wolf.state !== 'dying') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-14, -24, 28, 4);
    ctx.fillStyle = '#e05a4e';
    ctx.fillRect(-14, -24, 28 * (wolf.health / wolf.maxHealth), 4);
  }
  ctx.restore();
}

function drawParticles(ctx, state, cam) {
  for (const pt of state.particles) {
    const sx = pt.x - cam.x;
    const sy = pt.y - cam.y;
    if (sx < -10 || sy < -10 || sx > VIEW_W + 10 || sy > VIEW_H + 10) continue;
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam) {
  const dark = darknessAt(state);
  if (dark <= 0.07) return;
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'source-over';
  const duskTint = state.phase === 'dusk' ? 'rgba(40,16,60,0.82)' : 'rgba(6,10,28,0.82)';
  lc.fillStyle = duskTint;
  lc.globalAlpha = dark / 0.82;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalAlpha = 1;
  lc.globalCompositeOperation = 'destination-out';
  const cut = (wx, wy, radius) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = lc.createRadialGradient(sx, sy, 10, sx, sy, radius);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, radius, 0, Math.PI * 2);
    lc.fill();
  };
  cut(state.player.x, state.player.y, state.player.hasTorch ? TORCH_LIGHT_RADIUS : 110);
  for (const s of state.world.structures) {
    if (s.kind === 'campfire') cut(s.x, s.y, CAMPFIRE_LIGHT_RADIUS);
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawRain(ctx, state, t) {
  if (state.rain <= 0.02) return;
  ctx.strokeStyle = `rgba(180,200,230,${0.35 * state.rain})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 70 * state.rain; i++) {
    const x = ((i * 173 + t * 900) % (VIEW_W + 40)) - 20;
    const y = ((i * 97 + t * 1400) % (VIEW_H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2b2b33';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function craftPanelLayout() {
  const x = VIEW_W - 218;
  const y = 96;
  const w = 204;
  const rowH = 52;
  return RECIPES.map((recipe, i) => ({
    recipe,
    x,
    y: y + i * (rowH + 6),
    w,
    h: rowH,
  }));
}

export const INVENTORY_SLOT_Y = VIEW_H - 64;

function drawHUD(ctx, state, input) {
  const p = state.player;
  // Top bar
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = '#f4e9c8';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${state.day} — ${phaseName(state)}`, 16, 26);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3b0';
  ctx.fillText(`Survive until the dawn of Day ${WIN_DAY}  •  Wolves slain: ${state.kills}`, 16, 48);

  // Sun / moon dial: the orb travels left to right over the arc,
  // a sun by day and a moon by night.
  const t = (state.timeOfDay % DAY_SECONDS) / DAY_SECONDS;
  const cx = 330;
  const cy = 32;
  ctx.strokeStyle = 'rgba(244,233,200,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, Math.PI, 0);
  ctx.stroke();
  const isNight = state.phase === 'night' || state.phase === 'dusk';
  const dayProgress = t < DUSK_FRACTION ? t / DUSK_FRACTION : (t - DUSK_FRACTION) / (1 - DUSK_FRACTION);
  const orbAngle = Math.PI - dayProgress * Math.PI;
  const bx = cx + Math.cos(orbAngle) * 20;
  const by = cy - Math.sin(orbAngle) * 20;
  ctx.fillStyle = isNight ? '#dfe6f2' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(bx, by, 8, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    ctx.fillStyle = '#6b7a99';
    ctx.beginPath();
    ctx.arc(bx - 3, by - 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vital bars
  bar(ctx, 400, 12, 210, 16, p.health / 100, '#d84a3a', `Health ${Math.ceil(p.health)}`);
  bar(ctx, 400, 34, 210, 16, p.hunger / 100, '#e8a13a', `Hunger ${Math.ceil(p.hunger)}`);
  bar(ctx, 626, 12, 150, 16, p.warmth / 100, '#e86a8a', `Warmth ${Math.ceil(p.warmth)}`);
  ctx.fillStyle = '#cfe3b0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Q: eat  •  E: gather  •  Click: swing / gather  •  P: pause  •  M: mute', 626, 46);

  // Danger pulse when wolves are close
  const nearWolf = state.wolves.some((w) => w.state !== 'dying' && distance(p.x, p.y, w.x, w.y) < 260);
  if (nearWolf && state.screen === 'play') {
    const pulse = 0.1 + 0.08 * Math.sin(Date.now() / 180);
    ctx.strokeStyle = `rgba(216,74,58,${pulse + 0.12})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, VIEW_W - 6, VIEW_H - 6);
  }

  // Craft panel
  const rows = craftPanelLayout();
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  ctx.fillRect(rows[0].x - 8, rows[0].y - 30, rows[0].w + 16, rows.length * 58 + 30);
  ctx.fillStyle = '#f4e9c8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('Craft  (keys 1–6)', rows[0].x, rows[0].y - 12);
  for (const row of rows) {
    const { recipe } = row;
    const afford = canAfford(state.inventory, recipe.cost);
    const hover = input.mouseX >= row.x && input.mouseX <= row.x + row.w
      && input.mouseY >= row.y && input.mouseY <= row.y + row.h;
    ctx.fillStyle = afford ? (hover ? 'rgba(120,160,80,0.9)' : 'rgba(70,100,50,0.85)') : 'rgba(40,40,40,0.8)';
    ctx.fillRect(row.x, row.y, row.w, row.h);
    ctx.strokeStyle = afford ? '#a8c686' : '#555';
    ctx.lineWidth = 1;
    ctx.strokeRect(row.x + 0.5, row.y + 0.5, row.w - 1, row.h - 1);
    ctx.fillStyle = '#f4e9c8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, row.x + 8, row.y + 18);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#d8ecc0' : '#999';
    const cost = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(cost, row.x + 8, row.y + 36);
  }

  // Inventory bar
  const items = inventoryList(state);
  const slotW = 86;
  const totalW = items.length * slotW;
  const startX = (VIEW_W - totalW) / 2;
  const slotY = INVENTORY_SLOT_Y;
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  ctx.fillRect(startX - 8, slotY - 8, totalW + 16, 56);
  items.forEach((item, i) => {
    const x = startX + i * slotW;
    const hover = input.mouseX >= x && input.mouseX <= x + slotW - 6
      && input.mouseY >= slotY && input.mouseY <= slotY + 40;
    ctx.fillStyle = hover ? 'rgba(120,140,90,0.9)' : 'rgba(50,60,40,0.85)';
    ctx.fillRect(x, slotY, slotW - 6, 40);
    ctx.strokeStyle = '#7a8a5a';
    ctx.strokeRect(x + 0.5, slotY + 0.5, slotW - 7, 39);
    drawItemIcon(ctx, item.id, x + 16, slotY + 20);
    ctx.fillStyle = '#cfe3b0';
    ctx.font = '9px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(item.label, x + 28, slotY + 15);
    ctx.fillStyle = '#f4e9c8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`×${item.count}`, x + 30, slotY + 31);
  });

  // Event log
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  const recent = state.events.slice(-4);
  recent.forEach((event, i) => {
    ctx.globalAlpha = clamp(1.6 - event.t / 2.4, 0, 1);
    ctx.fillStyle = event.kind === 'bite' ? '#ff9d8a' : '#f4e9c8';
    ctx.fillText(event.text, 16, VIEW_H - 92 - (recent.length - 1 - i) * 20);
  });
  ctx.globalAlpha = 1;

  // Objective banner
  ctx.fillStyle = 'rgba(12,18,12,0.6)';
  ctx.fillRect(16, 76, 300, 30);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`Goal: live to the dawn of Day ${WIN_DAY}`, 26, 96);

  // Gather progress ring, above the node being worked (world → screen).
  if (p.gatherTarget) {
    const cam = cameraFor(state);
    const wx = p.gatherTarget.x - cam.x;
    const wy = p.gatherTarget.y - cam.y;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(wx, wy - 26, 12, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawItemIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'wood') {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-8, -3, 16, 6);
    ctx.fillStyle = '#a5824f';
    ctx.fillRect(-8, -3, 4, 6);
  } else if (id === 'stone') {
    ctx.fillStyle = '#9aa4ad';
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.lineTo(-4, -6);
    ctx.lineTo(5, -5);
    ctx.lineTo(7, 4);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'berry' || id === 'roasted') {
    ctx.fillStyle = id === 'berry' ? '#c0392b' : '#a34a1e';
    ctx.beginPath();
    ctx.arc(-3, 1, 4, 0, Math.PI * 2);
    ctx.arc(4, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    if (id === 'roasted') {
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath();
      ctx.arc(0, -6, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'meat' || id === 'cooked') {
    ctx.fillStyle = id === 'meat' ? '#c96a5e' : '#8a4a2b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4e9c8';
    ctx.fillRect(4, -2, 4, 4);
  } else if (id === 'torch') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(4, -4);
    ctx.stroke();
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.arc(5, -6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'spear') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 7);
    ctx.lineTo(5, -5);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(10, -10);
    ctx.lineTo(4, -4);
    ctx.lineTo(6, -8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawOffscreenWolfArrows(ctx, state, cam) {
  const p = state.player;
  for (const wolf of state.wolves) {
    if (wolf.state === 'dying') continue;
    const sx = wolf.x - cam.x;
    const sy = wolf.y - cam.y;
    if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
    if (distance(p.x, p.y, wolf.x, wolf.y) > 560) continue;
    const cx = clamp(sx, 30, VIEW_W - 30);
    const cy = clamp(sy, 90, VIEW_H - 90);
    const a = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#ffdf3e';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffdf3e';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WOLF', cx, cy + 20);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Painted sky gradient + hills
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#2c4a6b');
  g.addColorStop(0.55, '#7a8a4a');
  g.addColorStop(1, '#1c2b1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(1020, 140, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f6b2f';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(320, 420, 640, 540);
  ctx.quadraticCurveTo(960, 640, 1280, 500);
  ctx.lineTo(1280, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();
  // A pine and a campfire silhouette
  drawTree(ctx, 180, 620, 0, 'pine');
  drawTree(ctx, 240, 640, 1, 'pine');
  drawCampfire(ctx, 1060, 660, 1.2);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e9c8';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', VIEW_W / 2, 190);
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('A tiny survival game: gather by day, fear the dark, live to dawn.', VIEW_W / 2, 232);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0d8';
  const lines = [
    'WASD / Arrows — walk      E or hold click — chop, mine, pick berries',
    'Click / Space — swing your axe      1–6 — craft      Q — eat the best food',
    'Build a campfire before night: its light keeps the wolves away.',
    'Cook berries and meat at the fire. Survive until the dawn of Day 4.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 300 + i * 28));
  // Start button
  const bx = VIEW_W / 2 - 130;
  const by = 470;
  ctx.fillStyle = '#d8842a';
  ctx.fillRect(bx, by, 260, 58);
  ctx.strokeStyle = '#f4e9c8';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, 258, 56);
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('BEGIN  (Enter)', VIEW_W / 2, by + 38);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3b0';
  ctx.fillText(TIPS[state.tipIndex % TIPS.length], VIEW_W / 2, 580);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state) {
  const won = state.screen === 'win';
  ctx.fillStyle = won ? 'rgba(20,40,18,0.82)' : 'rgba(30,10,10,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4e9c8';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(won ? 'YOU SURVIVED THE VALE' : 'THE VALE CLAIMS YOU', VIEW_W / 2, 280);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(
    won
      ? 'Dawn breaks on Day 4. The wolves slink away, and you are still here.'
      : 'Night was too long, and the fire too small. The Vale keeps its dead.',
    VIEW_W / 2,
    330,
  );
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0d8';
  ctx.fillText(`Days survived: ${state.day}   •   Wolves slain: ${state.kills}   •   Wood gathered: ${state.gathered.wood}   •   Stone: ${state.gathered.stone}   •   Berries: ${state.gathered.berry}`, VIEW_W / 2, 400);
  const bx = VIEW_W / 2 - 130;
  const by = 460;
  ctx.fillStyle = '#d8842a';
  ctx.fillRect(bx, by, 260, 58);
  ctx.strokeStyle = '#f4e9c8';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, 258, 56);
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN  (R)', VIEW_W / 2, by + 38);
  ctx.textAlign = 'left';
}

export function render(ctx, state, input, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  const cam = cameraFor(state);
  const world = state.world;
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      drawTile(ctx, world, tx, ty, tx * TILE - cam.x, ty * TILE - cam.y);
    }
  }
  // Decor under everything else
  for (const d of world.decor) {
    const sx = d.x - cam.x;
    const sy = d.y - cam.y;
    if (sx < -20 || sy < -20 || sx > VIEW_W + 20 || sy > VIEW_H + 20) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = '#4a7a30';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy);
      ctx.lineTo(sx - 5, sy - 7 * d.s);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy - 9 * d.s);
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 5, sy - 7 * d.s);
      ctx.stroke();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#7d7d84';
      ctx.beginPath();
      ctx.arc(sx, sy, 3 * d.s, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'mushroom') {
      ctx.fillStyle = '#e8e6da';
      ctx.fillRect(sx - 1, sy - 4, 2, 5);
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(sx, sy - 4, 4 * d.s, Math.PI, 0);
      ctx.fill();
    } else {
      ctx.fillStyle = '#e58bb0';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Gather nodes, sorted with the player and wolves by depth
  const drawables = [];
  for (const node of world.nodes) {
    if (node.amount <= 0) continue;
    drawables.push({ y: node.y, draw: () => {
      const sx = node.x - cam.x;
      const sy = node.y - cam.y;
      if (node.kind === 'tree') drawTree(ctx, sx, sy, node.sway, node.x % 2 === 0 ? 'pine' : 'birch');
      if (node.kind === 'rock') drawRock(ctx, sx, sy, node.amount);
      if (node.kind === 'bush') drawBush(ctx, sx, sy, node.amount);
    } });
  }
  for (const s of world.structures) {
    drawables.push({ y: s.y, draw: () => {
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      if (s.kind === 'campfire') drawCampfire(ctx, sx, sy, t);
      else drawBarricade(ctx, sx, sy);
    } });
  }
  for (const wolf of state.wolves) {
    drawables.push({ y: wolf.y, draw: () => {
      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      drawWolf(ctx, wolf, t);
      ctx.restore();
    } });
  }
  drawables.push({ y: state.player.y, draw: () => {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawPlayer(ctx, state.player, t);
    ctx.restore();
  } });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state, cam);
  drawLighting(ctx, state, cam);
  drawRain(ctx, state, t);
  drawOffscreenWolfArrows(ctx, state, cam);
  drawHUD(ctx, state, input);

  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4e9c8';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P to keep surviving', VIEW_W / 2, VIEW_H / 2 + 30);
    ctx.textAlign = 'left';
  }
  if (state.screen === 'win' || state.screen === 'lose') {
    drawEnd(ctx, state);
  }
}
