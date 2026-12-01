// Emberfall Vale — the living things: the survivor and the wolves.
// One clear job: move the player, run the wolf hunt, and resolve every
// bite, swing and death. It never draws anything.

import {
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER,
  HUNGER_DRAIN_PER_SECOND, STARVE_DAMAGE_PER_SECOND, COLD_DAMAGE_PER_SECOND,
  WOLF_HEALTH, WOLF_SPEED, WOLF_BITE_DAMAGE, WOLF_BITE_COOLDOWN,
  ATTACK_RANGE, ATTACK_ARC, ATTACK_COOLDOWN, SPEAR_DAMAGE, AXE_DAMAGE,
  GATHER_SECONDS, CAMPFIRE_LIGHT_RADIUS, WOLF_FIRE_KEEPOUT, TILE,
} from './config.js';
import { clamp, distance, angleTo } from './random.js';
import { isBlocked, nearestNode, nearestCampfire, isWaterTile } from './world.js';

export function createPlayer(world) {
  return {
    x: world.spawn.x,
    y: world.spawn.y,
    facing: -Math.PI / 2,
    moving: false,
    walkPhase: 0,
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    warmth: 100,
    attackCooldown: 0,
    swing: 0, // 0..1 swing animation progress, 0 = idle
    swingAngle: 0,
    gatherTarget: null,
    gatherProgress: 0,
    hasTorch: false,
    hasSpear: false,
    hurtFlash: 0,
    steps: 0,
  };
}

export function createWolf(x, y) {
  return {
    x, y,
    health: WOLF_HEALTH,
    maxHealth: WOLF_HEALTH,
    speed: WOLF_SPEED,
    biteCooldown: 0,
    growlCooldown: 0,
    phase: Math.random() * Math.PI * 2,
    state: 'stalk', // stalk | chase | flee | dying
    dieT: 0,
    flash: 0,
    howled: false,
  };
}

// Wolves arrive from the dark edge of the map when night falls.
export function spawnNightWolves(state, count) {
  const world = state.world;
  const spawned = [];
  for (let i = 0; i < count; i++) {
    const side = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = 60 + Math.random() * (world.widthPx - 120); y = 60; }
    if (side === 1) { x = 60 + Math.random() * (world.widthPx - 120); y = world.heightPx - 60; }
    if (side === 2) { x = 60; y = 60 + Math.random() * (world.heightPx - 120); }
    if (side === 3) { x = world.widthPx - 60; y = 60 + Math.random() * (world.heightPx - 120); }
    const wolf = createWolf(x, y);
    state.wolves.push(wolf);
    spawned.push(wolf);
  }
  return spawned;
}

function tryMove(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (nx < 20 || ny < 20 || nx > state.world.widthPx - 20 || ny > state.world.heightPx - 20) return;
  if (isBlocked(state.world, nx, p.y)) return;
  if (isBlocked(state.world, p.x, ny)) return;
  if (isBlocked(state.world, nx, ny)) return;
  p.x = nx;
  p.y = ny;
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  const world = state.world;

  let mx = 0;
  let my = 0;
  if (input.keys.has('w') || input.keys.has('arrowup')) my -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) my += 1;
  if (input.keys.has('a') || input.keys.has('arrowleft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) mx += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (p.moving) {
    const nx = (mx / len) * PLAYER_SPEED * dt;
    const ny = (my / len) * PLAYER_SPEED * dt;
    tryMove(state, nx, ny);
    p.facing = Math.atan2(my, mx);
    p.walkPhase += dt * 9;
    p.steps += dt * 9;
  }

  // Hunger always falls; an empty belly eats your health.
  p.hunger = clamp(p.hunger - HUNGER_DRAIN_PER_SECOND * dt, 0, PLAYER_MAX_HUNGER);
  if (p.hunger <= 0) {
    p.health = clamp(p.health - STARVE_DAMAGE_PER_SECOND * dt, 0, PLAYER_MAX_HEALTH);
  }

  // Warmth: a campfire or a torch keeps you warm; freezing night far
  // from any fire slowly hurts.
  const fire = nearestCampfire(world, p.x, p.y, CAMPFIRE_LIGHT_RADIUS + 60);
  const nearFire = fire !== null;
  const isNight = state.phase === 'night' || state.phase === 'dusk';
  if (nearFire || p.hasTorch) {
    p.warmth = clamp(p.warmth + 14 * dt, 0, 100);
  } else if (isNight) {
    p.warmth = clamp(p.warmth - 4 * dt, 0, 100);
  } else {
    p.warmth = clamp(p.warmth + 3 * dt, 0, 100);
  }
  if (p.warmth <= 0 && isNight) {
    p.health = clamp(p.health - COLD_DAMAGE_PER_SECOND * dt, 0, PLAYER_MAX_HEALTH);
  }

  if (p.attackCooldown > 0) p.attackCooldown -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt / 0.28);

  // Gathering: hold E (or hold the mouse) beside a tree, rock or bush.
  // A staged screenshot scene keeps gathering without input.
  const wantGather = input.keys.has('e') || input.mouseDown || state.stageGather;
  const target = nearestNode(world, p.x, p.y, 64);
  if (wantGather && target && p.attackCooldown <= 0) {
    if (p.gatherTarget !== target) {
      p.gatherTarget = target;
      p.gatherProgress = 0;
    }
    p.gatherProgress += dt / GATHER_SECONDS;
    p.facing = angleTo(p.x, p.y, target.x, target.y);
    if (p.gatherProgress >= 1) {
      p.gatherProgress = 0;
      p.gatherTarget = null;
      return { gathered: target };
    }
  } else {
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }
  return null;
}

export function playerAttack(state) {
  const p = state.player;
  if (p.attackCooldown > 0) return null;
  p.attackCooldown = ATTACK_COOLDOWN;
  p.swing = 1;
  p.swingAngle = p.facing;
  const damage = p.hasSpear ? SPEAR_DAMAGE : AXE_DAMAGE;
  const hits = [];
  for (const wolf of state.wolves) {
    if (wolf.state === 'dying') continue;
    const d = distance(p.x, p.y, wolf.x, wolf.y);
    if (d > ATTACK_RANGE + 14) continue;
    let da = Math.abs(angleTo(p.x, p.y, wolf.x, wolf.y) - p.facing);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da > ATTACK_ARC / 2 + 0.35) continue;
    wolf.health -= damage;
    wolf.flash = 0.18;
    hits.push(wolf);
    if (wolf.health <= 0) {
      wolf.state = 'dying';
      wolf.dieT = 0;
      state.kills += 1;
      state.inventory.meat = (state.inventory.meat || 0) + 1;
      state.events.push({ kind: 'kill', text: 'Wolf down! +1 raw meat', t: 0 });
    }
  }
  return { hits, damage };
}

export function updateWolves(state, dt) {
  const p = state.player;
  const world = state.world;
  for (const wolf of state.wolves) {
    if (wolf.state === 'dying') {
      wolf.dieT += dt;
      continue;
    }
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
    if (wolf.growlCooldown > 0) wolf.growlCooldown -= dt;
    wolf.phase += dt * 6;

    const d = distance(wolf.x, wolf.y, p.x, p.y);
    const fire = nearestCampfire(world, wolf.x, wolf.y, WOLF_FIRE_KEEPOUT + 40);
    const scared = fire !== null;

    if (scared && d > WOLF_FIRE_KEEPOUT) {
      wolf.state = 'flee';
    } else if (d < 420 || wolf.state === 'chase') {
      wolf.state = 'chase';
    } else {
      wolf.state = 'stalk';
    }

    let vx = 0;
    let vy = 0;
    if (wolf.state === 'chase') {
      const a = angleTo(wolf.x, wolf.y, p.x, p.y);
      vx = Math.cos(a);
      vy = Math.sin(a);
      if (d < 34 && wolf.biteCooldown <= 0) {
        wolf.biteCooldown = WOLF_BITE_COOLDOWN;
        p.health = clamp(p.health - WOLF_BITE_DAMAGE, 0, PLAYER_MAX_HEALTH);
        p.hurtFlash = 0.35;
        state.events.push({ kind: 'bite', text: `Bitten! -${WOLF_BITE_DAMAGE} health`, t: 0 });
      }
    } else if (wolf.state === 'flee') {
      const a = angleTo(p.x, p.y, wolf.x, wolf.y);
      vx = Math.cos(a);
      vy = Math.sin(a);
    } else {
      // Stalk: circle slowly at a distance, closing in.
      const a = angleTo(wolf.x, wolf.y, p.x, p.y) + 0.6;
      vx = Math.cos(a) * 0.4;
      vy = Math.sin(a) * 0.4;
    }

    const speed = wolf.state === 'chase' ? wolf.speed : wolf.speed * 0.55;
    // A wolf holds at bite range instead of walking through its prey,
    // so it stays where a swing can reach it.
    const holdGround = wolf.state === 'chase' && d < 30;
    const nx = wolf.x + (holdGround ? 0 : vx * speed * dt);
    const ny = wolf.y + (holdGround ? 0 : vy * speed * dt);
    if (!isWaterTile(world, Math.floor(nx / TILE), Math.floor(ny / TILE))) {
      let blocked = false;
      for (const s of world.structures) {
        if (s.kind === 'barricade' && Math.abs(s.x - nx) < 24 && Math.abs(s.y - ny) < 24) blocked = true;
      }
      if (!blocked) {
        wolf.x = nx;
        wolf.y = ny;
      }
    }
    if (!holdGround && (vx !== 0 || vy !== 0)) wolf.facing = Math.atan2(vy, vx);
  }
  state.wolves = state.wolves.filter((w) => !(w.state === 'dying' && w.dieT > 0.9));
}
