// Emberfall Vale — the world: terrain, trees, rocks, bushes and the lake.
// One clear job: build a fresh Vale from a seed and answer questions
// about it (what tile is here, what can be gathered, what blocks a walk).

import { TILE, WORLD_W, WORLD_H, TREE_WOOD, ROCK_STONE, BUSH_BERRIES } from './config.js';
import { mulberry32, range, rangeInt, clamp, distance } from './random.js';

export const TERRAIN = {
  GRASS: 0,
  FOREST_FLOOR: 1,
  SAND: 2,
  WATER: 3,
  FLOWERS: 4,
};

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const nodes = []; // gatherable things: trees, rocks, berry bushes
  const structures = []; // built things: campfires, barricades
  const decor = []; // grass tufts, pebbles, mushrooms — pure dressing

  // A lake in the north-west, ringed with sand.
  const lakeX = WORLD_W * 0.22;
  const lakeY = WORLD_H * 0.24;
  const lakeR = 6.5;
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const d = distance(x, y, lakeX, lakeY) + (rand() - 0.5) * 1.6;
      if (d < lakeR) tiles[y * WORLD_W + x] = TERRAIN.WATER;
      else if (d < lakeR + 1.4) tiles[y * WORLD_W + x] = TERRAIN.SAND;
      else tiles[y * WORLD_W + x] = TERRAIN.GRASS;
    }
  }

  // A pine forest in the east, a birch grove in the south.
  const groves = [
    { x: WORLD_W * 0.78, y: WORLD_H * 0.3, r: 9, kind: 'pine' },
    { x: WORLD_W * 0.3, y: WORLD_H * 0.8, r: 8, kind: 'birch' },
    { x: WORLD_W * 0.62, y: WORLD_H * 0.72, r: 6, kind: 'pine' },
  ];
  for (const grove of groves) {
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * grove.r;
      const x = Math.round(grove.x + Math.cos(a) * r);
      const y = Math.round(grove.y + Math.sin(a) * r * 0.8);
      if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
      const idx = y * WORLD_W + x;
      if (tiles[idx] !== TERRAIN.GRASS) continue;
      tiles[idx] = TERRAIN.FOREST_FLOOR;
    }
  }

  // Flower meadows scattered through the grass.
  for (let i = 0; i < 26; i++) {
    const cx = rangeInt(rand, 3, WORLD_W - 4);
    const cy = rangeInt(rand, 3, WORLD_H - 4);
    for (let j = 0; j < 7; j++) {
      const x = clamp(cx + rangeInt(rand, -2, 2), 1, WORLD_W - 2);
      const y = clamp(cy + rangeInt(rand, -2, 2), 1, WORLD_H - 2);
      const idx = y * WORLD_W + x;
      if (tiles[idx] === TERRAIN.GRASS) tiles[idx] = TERRAIN.FLOWERS;
    }
  }

  const occupied = new Set();
  const freeSpot = () => {
    for (let tries = 0; tries < 60; tries++) {
      const x = rangeInt(rand, 2, WORLD_W - 3);
      const y = rangeInt(rand, 2, WORLD_H - 3);
      const idx = y * WORLD_W + x;
      const t = tiles[idx];
      if (t === TERRAIN.WATER || t === TERRAIN.SAND) continue;
      const key = `${x},${y}`;
      if (occupied.has(key)) continue;
      occupied.add(key);
      return { x, y };
    }
    return null;
  };

  const scatter = (kind, count, amount) => {
    for (let i = 0; i < count; i++) {
      const spot = freeSpot();
      if (!spot) break;
      nodes.push({
        kind,
        tx: spot.x,
        ty: spot.y,
        x: (spot.x + 0.5) * TILE + range(rand, -6, 6),
        y: (spot.y + 0.5) * TILE + range(rand, -6, 6),
        amount,
        max: amount,
        sway: rand() * Math.PI * 2,
      });
    }
  };
  scatter('tree', 64, TREE_WOOD);
  scatter('rock', 30, ROCK_STONE);
  scatter('bush', 34, BUSH_BERRIES);

  for (let i = 0; i < 260; i++) {
    const spot = freeSpot();
    if (!spot) break;
    decor.push({
      kind: pickKind(rand),
      x: (spot.x + 0.5) * TILE + range(rand, -12, 12),
      y: (spot.y + 0.5) * TILE + range(rand, -12, 12),
      s: range(rand, 0.7, 1.3),
    });
  }

  return {
    seed,
    tiles,
    nodes,
    structures,
    decor,
    widthPx: WORLD_W * TILE,
    heightPx: WORLD_H * TILE,
    spawn: { x: WORLD_W * TILE * 0.5, y: WORLD_H * TILE * 0.55 },
  };
}

function pickKind(rand) {
  const roll = rand();
  if (roll < 0.45) return 'tuft';
  if (roll < 0.7) return 'pebble';
  if (roll < 0.85) return 'mushroom';
  return 'flower';
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TERRAIN.WATER;
  return world.tiles[ty * WORLD_W + tx];
}

export function isWaterTile(world, tx, ty) {
  return tileAt(world, tx, ty) === TERRAIN.WATER;
}

// A tile blocks walking when it is water, a live tree/rock, or a barricade.
export function isBlocked(world, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (isWaterTile(world, tx, ty)) return true;
  for (const node of world.nodes) {
    if (node.amount <= 0) continue;
    if (node.kind === 'bush') continue;
    if (Math.abs(node.x - px) < 20 && Math.abs(node.y - py) < 20) return true;
  }
  for (const s of world.structures) {
    if (s.kind === 'barricade' && Math.abs(s.x - px) < 24 && Math.abs(s.y - py) < 24) return true;
  }
  return false;
}

export function nearestNode(world, px, py, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    if (node.amount <= 0) continue;
    const d = distance(px, py, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export function nearestCampfire(world, px, py, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = distance(px, py, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function addStructure(world, kind, x, y) {
  const s = { kind, x, y, born: 0, flicker: Math.random() * Math.PI * 2 };
  world.structures.push(s);
  return s;
}
