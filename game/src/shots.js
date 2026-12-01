// Emberfall Vale — staged scenes for the entry screenshots.
// One clear job: when the page opens with ?shot=<name>, set the game up
// exactly as that screenshot needs it (time of day, campfire built,
// wolves in frame, inventory stocked) and start playing at once.
// The game itself is unchanged: these are just starting conditions.

import { DAY_SECONDS, DAY_FRACTION, DUSK_FRACTION, NIGHT_FRACTION } from './config.js';
import { addStructure, nearestNode } from './world.js';
import { createWolf } from './entities.js';

function stockInventory(state, stock) {
  for (const [item, n] of Object.entries(stock)) {
    state.inventory[item] = n;
  }
}

function buildCampfireNearPlayer(state) {
  const p = state.player;
  addStructure(state.world, 'campfire', p.x + 90, p.y - 40);
}

function placeWolves(state, spots) {
  for (const [dx, dy] of spots) {
    state.wolves.push(createWolf(state.player.x + dx, state.player.y + dy));
  }
}

function clearNearbyTrees(state) {
  // Keep the frame readable: thin out nodes right on top of the player.
  const p = state.player;
  state.world.nodes = state.world.nodes.filter((node) => {
    const dx = node.x - p.x;
    const dy = node.y - p.y;
    return dx * dx + dy * dy > 90 * 90 || node.kind === 'tree';
  });
}

export function applyShot(state, name) {
  const p = state.player;
  state.screen = 'play';
  state.freezeClock = true; // a screenshot holds its hour, the game still moves
  const setPhase = () => {
    const f = (state.timeOfDay % DAY_SECONDS) / DAY_SECONDS;
    state.phase = f < DAY_FRACTION ? 'day' : f < DUSK_FRACTION ? 'dusk' : f < NIGHT_FRACTION ? 'night' : 'dawn';
  };
  if (name === 'day') {
    state.day = 1;
    state.timeOfDay = DAY_SECONDS * 0.3; // bright midday
    stockInventory(state, { wood: 6, stone: 4, berry: 5 });
    const tree = nearestNode(state.world, p.x, p.y, 400);
    if (tree && tree.kind === 'tree') {
      p.x = tree.x - 46;
      p.y = tree.y + 10;
      p.facing = 0;
      p.gatherTarget = tree;
      p.gatherProgress = 0.45;
      state.stageGather = true; // keep the chop going for the screenshot
    }
    clearNearbyTrees(state);
  } else if (name === 'dusk') {
    state.day = 1;
    state.timeOfDay = DAY_SECONDS * (DUSK_FRACTION - 0.01); // orange dusk
    stockInventory(state, { wood: 9, stone: 6, berry: 7, roasted: 2 });
    p.hasTorch = true;
    buildCampfireNearPlayer(state);
    addStructure(state.world, 'barricade', p.x - 70, p.y + 60);
    placeWolves(state, [[205, -95], [225, 75], [-195, 130]]);
    clearNearbyTrees(state);
  } else if (name === 'night') {
    state.day = 2;
    state.timeOfDay = DAY_SECONDS * 0.8; // deep night
    stockInventory(state, { wood: 4, stone: 2, berry: 3, roasted: 1, meat: 1 });
    p.hasTorch = true;
    p.health = 72;
    p.hunger = 54;
    buildCampfireNearPlayer(state);
    placeWolves(state, [[145, -65], [175, 85], [-155, -45]]);
    state.wolves.forEach((w) => { w.state = 'chase'; });
    clearNearbyTrees(state);
  } else if (name === 'craft') {
    state.day = 1;
    state.timeOfDay = DAY_SECONDS * 0.25; // morning light
    stockInventory(state, { wood: 12, stone: 8, berry: 6, roasted: 2 });
    p.hasSpear = true;
    buildCampfireNearPlayer(state);
    addStructure(state.world, 'barricade', p.x + 120, p.y + 40);
    addStructure(state.world, 'barricade', p.x + 120, p.y - 60);
    state.events.push({ kind: 'craft', text: 'Spear crafted — your swing hits twice as hard.', t: 0 });
    state.events.push({ kind: 'craft', text: 'Campfire built — wolves keep their distance.', t: 0 });
    clearNearbyTrees(state);
  } else if (name === 'win') {
    state.day = 4;
    state.timeOfDay = DAY_SECONDS * 0.97; // dawn of day 4
    state.screen = 'win';
    state.kills = 5;
    state.gathered = { wood: 41, stone: 23, berry: 18 };
  }
  setPhase();
}
