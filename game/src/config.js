// Emberfall Vale — tuning, recipes and world constants.
// One clear job: every number the game balances on lives here, so a
// designer can retune the whole game without touching the logic.

export const TILE = 32;
export const WORLD_W = 56;
export const WORLD_H = 40;

export const VIEW_W = 1280;
export const VIEW_H = 800;

// A full day lasts three minutes of real play.
export const DAY_SECONDS = 180;
export const DAY_FRACTION = 0.52; // sun is up
export const DUSK_FRACTION = 0.63; // orange light, wolves stir
export const NIGHT_FRACTION = 0.94; // dark, wolves hunt
// The rest of the cycle is dawn: pale light, wolves leave.

export const WIN_DAY = 4; // reach the dawn of day 4 to survive the Vale

export const PLAYER_SPEED = 170; // pixels per second
export const PLAYER_RADIUS = 13;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;

export const HUNGER_DRAIN_PER_SECOND = 0.55;
export const STARVE_DAMAGE_PER_SECOND = 2.2;
export const COLD_DAMAGE_PER_SECOND = 1.0; // far from any fire at night

export const WOLF_HEALTH = 3;
export const WOLF_SPEED = 118;
export const WOLF_BITE_DAMAGE = 12;
export const WOLF_BITE_COOLDOWN = 1.1;
export const WOLF_SPAWN_PER_NIGHT = 2; // plus one per day survived

export const AXE_DAMAGE = 1;
export const SPEAR_DAMAGE = 2;
export const ATTACK_RANGE = 58;
export const ATTACK_ARC = 1.9; // radians of swing in front of the player
export const ATTACK_COOLDOWN = 0.42;

export const GATHER_SECONDS = 0.55; // one chop / pick per resource node hit
export const TREE_WOOD = 3;
export const ROCK_STONE = 3;
export const BUSH_BERRIES = 4;

export const CAMPFIRE_LIGHT_RADIUS = 190;
export const TORCH_LIGHT_RADIUS = 130;
export const WOLF_FIRE_KEEPOUT = 150; // wolves will not step inside this

export const FOOD = {
  berry: { hunger: 18, health: 0, label: 'Berry' },
  roasted: { hunger: 36, health: 6, label: 'Roast Berry' },
  meat: { hunger: 14, health: -2, label: 'Raw Meat' },
  cooked: { hunger: 48, health: 10, label: 'Cooked Meat' },
};

// Crafting recipes: what each build costs and what it does.
export const RECIPES = [
  {
    id: 'campfire',
    key: '1',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    hint: 'Warm light. Wolves keep away. Cook food beside it.',
  },
  {
    id: 'torch',
    key: '2',
    name: 'Torch',
    cost: { wood: 2 },
    hint: 'Carry light with you through the night.',
  },
  {
    id: 'barricade',
    key: '3',
    name: 'Barricade',
    cost: { wood: 4 },
    hint: 'A wooden wall. Wolves must walk around it.',
  },
  {
    id: 'spear',
    key: '4',
    name: 'Spear',
    cost: { wood: 3, stone: 2 },
    hint: 'Twice the bite of your axe. Swing with click or Space.',
  },
  {
    id: 'roast',
    key: '5',
    name: 'Roast Berries',
    cost: { berry: 1 },
    needsFire: true,
    repeat: true,
    hint: 'Needs a campfire nearby. Berries worth double.',
  },
  {
    id: 'cook',
    key: '6',
    name: 'Cook Meat',
    cost: { meat: 1 },
    needsFire: true,
    repeat: true,
    hint: 'Needs a campfire nearby. Raw meat is risky eating.',
  },
];

export const TIPS = [
  'Chop trees and crack rocks before dark — wolves hunt at night.',
  'A campfire keeps wolves at bay and lets you cook.',
  'Berries fill your belly. Roast them at a fire for twice the meal.',
  'Eat before hunger hits zero, or your health starts to fall.',
  'Survive until the dawn of Day 4 to win.',
];
