// Emberfall Vale — the game loop and the state machine.
// One clear job: own the clock, the day/night rhythm, the screens
// (title, play, paused, win, lose) and every click. The world, the
// creatures, the crafting and the drawing all live in their own files.

import {
  VIEW_W, VIEW_H, DAY_SECONDS, DAY_FRACTION, DUSK_FRACTION,
  NIGHT_FRACTION, WIN_DAY, WOLF_SPAWN_PER_NIGHT, RECIPES,
} from './config.js';
import { createWorld } from './world.js';
import { createInput, consumeClick, consumeKey } from './input.js';
import {
  createPlayer, updatePlayer, updateWolves, playerAttack,
  spawnNightWolves,
} from './entities.js';
import { craft, eat, inventoryList } from './crafting.js';
import { render, craftPanelLayout, INVENTORY_SLOT_Y } from './render.js';
import { applyShot } from './shots.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shotParam = params.get('shot');

const input = createInput(canvas);

function freshState() {
  const world = createWorld(seed);
  return {
    world,
    player: createPlayer(world),
    wolves: [],
    particles: [],
    events: [],
    inventory: { wood: 0, stone: 0, berry: 0, roasted: 0, meat: 0, cooked: 0 },
    day: 1,
    timeOfDay: DAY_SECONDS * 0.12, // morning of day 1
    phase: 'day',
    screen: 'title',
    kills: 0,
    gathered: { wood: 0, stone: 0, berry: 0 },
    rain: 0,
    rainTimer: 40 + Math.random() * 50,
    nightSpawned: false,
    tipIndex: Math.floor(Math.random() * 5),
    elapsed: 0,
  };
}

let state = freshState();
if (shotParam) applyShot(state, shotParam);

// A read-only handle for play-testing and debugging from the console.
Object.defineProperty(window, '__vale', { get: () => state });

function phaseOf(t) {
  const f = (t % DAY_SECONDS) / DAY_SECONDS;
  if (f < DAY_FRACTION) return 'day';
  if (f < DUSK_FRACTION) return 'dusk';
  if (f < NIGHT_FRACTION) return 'night';
  return 'dawn';
}

function spawnParticles(dt) {
  const p = state.player;
  const fire = state.world.structures.find((s) => s.kind === 'campfire');
  if (fire && Math.random() < dt * 22) {
    state.particles.push({
      x: fire.x + (Math.random() - 0.5) * 14,
      y: fire.y - 6,
      vx: (Math.random() - 0.5) * 12,
      vy: -26 - Math.random() * 22,
      life: 0.9,
      maxLife: 0.9,
      color: Math.random() < 0.5 ? '#ff9d2e' : '#ffd23e',
      size: 1.5 + Math.random() * 2,
    });
  }
  if (state.phase === 'night' && Math.random() < dt * 6) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 700,
      y: p.y + (Math.random() - 0.5) * 460,
      vx: (Math.random() - 0.5) * 10,
      vy: -6 - Math.random() * 8,
      life: 2.2,
      maxLife: 2.2,
      color: '#d8f79a',
      size: 1.6,
    });
  }
  if (state.phase === 'day' && Math.random() < dt * 3) {
    state.particles.push({
      x: p.x + (Math.random() - 0.5) * 700,
      y: p.y + (Math.random() - 0.5) * 460,
      vx: 14 + Math.random() * 10,
      vy: 8 + Math.random() * 8,
      life: 3,
      maxLife: 3,
      color: '#cfe3b0',
      size: 2,
    });
  }
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function updateRain(dt) {
  state.rainTimer -= dt;
  if (state.rainTimer <= 0) {
    state.rainTimer = 45 + Math.random() * 70;
    state.rain = state.rain > 0.1 ? 0 : 0.4 + Math.random() * 0.6;
  }
  if (state.rain > 0 && state.phase === 'night') state.rain = Math.max(0, state.rain - dt * 0.1);
}

function advanceClock(dt) {
  if (state.freezeClock) return; // staged screenshot scenes hold their hour
  const before = phaseOf(state.timeOfDay);
  state.timeOfDay += dt;
  if (state.timeOfDay >= DAY_SECONDS) {
    state.timeOfDay -= DAY_SECONDS;
    state.day += 1;
    state.nightSpawned = false;
    // The forest grows back a little each morning.
    for (const node of state.world.nodes) {
      if (node.amount <= 0 && Math.random() < 0.5) node.amount = node.max;
    }
    if (state.day >= WIN_DAY) {
      state.screen = 'win';
      sfx.win();
      return;
    }
    state.events.push({ kind: 'dawn', text: `Day ${state.day} dawns. You are still alive.`, t: 0 });
    sfx.dawn();
  }
  state.phase = phaseOf(state.timeOfDay);

  if (before !== 'night' && state.phase === 'night' && !state.nightSpawned) {
    state.nightSpawned = true;
    const count = WOLF_SPAWN_PER_NIGHT + state.day - 1;
    spawnNightWolves(state, count);
    state.events.push({ kind: 'danger', text: `Night falls — ${count} wolves are hunting.`, t: 0 });
    sfx.growl();
  }
  if (before === 'night' && state.phase === 'dawn') {
    for (const wolf of state.wolves) {
      if (wolf.state !== 'dying') wolf.state = 'flee';
    }
  }
}

function eatBestFood() {
  for (const item of ['cooked', 'roasted', 'berry']) {
    if ((state.inventory[item] || 0) > 0) {
      const result = eat(state, item);
      if (result.ok) sfx.eat();
      return result;
    }
  }
  state.events.push({ kind: 'eat', text: 'Nothing to eat. Pick berries from the bushes.', t: 0 });
  return { ok: false, text: 'Nothing to eat.' };
}

function handlePlayClick(click) {
  // Craft panel buttons
  for (const row of craftPanelLayout()) {
    if (click.x >= row.x && click.x <= row.x + row.w && click.y >= row.y && click.y <= row.y + row.h) {
      const result = craft(state, row.recipe.id);
      state.events.push({ kind: 'craft', text: result.text, t: 0 });
      if (result.ok) sfx.craft();
      return true;
    }
  }
  // Inventory slots: click food to eat it
  const items = inventoryList(state);
  const slotW = 86;
  const totalW = items.length * slotW;
  const startX = (VIEW_W - totalW) / 2;
  const slotY = INVENTORY_SLOT_Y;
  for (let i = 0; i < items.length; i++) {
    const x = startX + i * slotW;
    if (click.x >= x && click.x <= x + slotW - 6 && click.y >= slotY && click.y <= slotY + 40) {
      if (['berry', 'roasted', 'meat', 'cooked'].includes(items[i].id)) {
        const result = eat(state, items[i].id);
        if (result.ok) sfx.eat();
        else state.events.push({ kind: 'eat', text: result.text, t: 0 });
      }
      return true;
    }
  }
  return false;
}

function startGame() {
  unlockAudio();
  state.screen = 'play';
  state.events.push({ kind: 'dawn', text: 'Day 1. Gather wood, stone and berries before dark.', t: 0 });
}

function restart() {
  state = freshState();
  state.screen = 'play';
  state.events.push({ kind: 'dawn', text: 'Day 1. Gather wood, stone and berries before dark.', t: 0 });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  state.elapsed += dt;

  // Global keys
  if (consumeKey(input, 'm')) {
    const muted = toggleMute();
    state.events.push({ kind: 'info', text: muted ? 'Sound off.' : 'Sound on.', t: 0 });
  }

  if (state.screen === 'title') {
    const click = consumeClick(input);
    if (click) {
      const bx = VIEW_W / 2 - 130;
      const by = 470;
      if (click.x >= bx && click.x <= bx + 260 && click.y >= by && click.y <= by + 58) startGame();
    }
    if (input.keys.has('enter')) {
      input.keys.delete('enter');
      startGame();
    }
  } else if (state.screen === 'play') {
    if (consumeKey(input, 'p') || consumeKey(input, 'escape')) {
      state.screen = 'paused';
    } else {
      const gathered = updatePlayer(state, input, dt);
      if (gathered) {
        const node = gathered.gathered;
        const kind = node.kind;
        if (kind === 'tree') {
          state.inventory.wood += 1;
          state.gathered.wood += 1;
        } else if (kind === 'rock') {
          state.inventory.stone += 1;
          state.gathered.stone += 1;
        } else {
          state.inventory.berry += 1;
          state.gathered.berry += 1;
        }
        node.amount -= 1;
        sfx.chop();
        if (node.amount <= 0) {
          state.events.push({
            kind: 'gather',
            text: kind === 'tree' ? 'Tree felled.' : kind === 'rock' ? 'Rock cracked open.' : 'Bush picked clean.',
            t: 0,
          });
        }
        sfx.pickup();
      }
      const click = consumeClick(input);
      if (click && !handlePlayClick(click)) {
        // Clicking the world swings toward the click.
        const camX = Math.max(0, Math.min(state.world.widthPx - VIEW_W, state.player.x - VIEW_W / 2));
        const camY = Math.max(0, Math.min(state.world.heightPx - VIEW_H, state.player.y - VIEW_H / 2));
        state.player.facing = Math.atan2(click.y + camY - state.player.y, click.x + camX - state.player.x);
        const result = playerAttack(state);
        if (result) {
          sfx.swing();
          if (result.hits.length > 0) sfx.hit();
        }
      }
      if (consumeKey(input, 'space')) {
        const result = playerAttack(state);
        if (result) {
          sfx.swing();
          if (result.hits.length > 0) sfx.hit();
        }
      }
      for (const recipe of RECIPES) {
        if (consumeKey(input, recipe.key)) {
          const result = craft(state, recipe.id);
          state.events.push({ kind: 'craft', text: result.text, t: 0 });
          if (result.ok) sfx.craft();
        }
      }
      if (consumeKey(input, 'q')) eatBestFood();
      updateWolves(state, dt);
      advanceClock(dt);
      updateRain(dt);
      spawnParticles(dt);
      for (const event of state.events) event.t += dt;
      state.events = state.events.filter((event) => event.t < 6);
      if (state.player.health <= 0) {
        state.screen = 'lose';
        sfx.lose();
      }
    }
  } else if (state.screen === 'paused') {
    if (consumeKey(input, 'p') || consumeKey(input, 'escape')) state.screen = 'play';
    consumeClick(input);
  } else if (state.screen === 'win' || state.screen === 'lose') {
    const click = consumeClick(input);
    if (click) {
      const bx = VIEW_W / 2 - 130;
      const by = 460;
      if (click.x >= bx && click.x <= bx + 260 && click.y >= by && click.y <= by + 58) restart();
    }
    if (consumeKey(input, 'r')) restart();
  }

  render(ctx, state, input, t);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
