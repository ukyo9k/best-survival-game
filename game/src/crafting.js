// Emberfall Vale — crafting and eating.
// One clear job: know every recipe, check what the survivor can afford,
// spend the cost, and hand back the result.

import { RECIPES, FOOD } from './config.js';
import { clamp } from './random.js';
import { addStructure, nearestCampfire } from './world.js';

export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function payCost(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) {
    inventory[item] = (inventory[item] || 0) - n;
  }
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

// Crafting happens at the player's feet, except cooking, which needs a
// campfire close by. Returns a short message for the event log.
export function craft(state, recipeId) {
  const recipe = recipeById(recipeId);
  if (!recipe) return { ok: false, text: 'No such recipe.' };
  const inv = state.inventory;
  if (recipe.needsFire) {
    const fire = nearestCampfire(state.world, state.player.x, state.player.y, 260);
    if (!fire) return { ok: false, text: 'You need a campfire nearby to cook.' };
  }
  if (!canAfford(inv, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => (inv[item] || 0) < n)
      .map(([item, n]) => `${n - (inv[item] || 0)} more ${item}`)
      .join(', ');
    return { ok: false, text: `Not enough: ${missing}.` };
  }
  payCost(inv, recipe.cost);
  const p = state.player;

  if (recipe.id === 'campfire') {
    addStructure(state.world, 'campfire', p.x + Math.cos(p.facing) * 44, p.y + Math.sin(p.facing) * 44);
    state.events.push({ kind: 'craft', text: 'Campfire built — wolves keep their distance.', t: 0 });
    return { ok: true, text: 'Campfire built.' };
  }
  if (recipe.id === 'torch') {
    p.hasTorch = true;
    state.events.push({ kind: 'craft', text: 'Torch lit. The dark shrinks back a little.', t: 0 });
    return { ok: true, text: 'Torch lit.' };
  }
  if (recipe.id === 'barricade') {
    addStructure(state.world, 'barricade', p.x + Math.cos(p.facing) * 48, p.y + Math.sin(p.facing) * 48);
    state.events.push({ kind: 'craft', text: 'Barricade raised.', t: 0 });
    return { ok: true, text: 'Barricade raised.' };
  }
  if (recipe.id === 'spear') {
    p.hasSpear = true;
    state.events.push({ kind: 'craft', text: 'Spear crafted — your swing hits twice as hard.', t: 0 });
    return { ok: true, text: 'Spear crafted.' };
  }
  if (recipe.id === 'roast') {
    inv.roasted = (inv.roasted || 0) + 1;
    return { ok: true, text: 'Roasted berries — twice the meal.' };
  }
  if (recipe.id === 'cook') {
    inv.cooked = (inv.cooked || 0) + 1;
    return { ok: true, text: 'Cooked meat — safe and filling.' };
  }
  return { ok: false, text: 'Nothing happened.' };
}

export function eat(state, item) {
  const food = FOOD[item];
  if (!food) return { ok: false, text: 'That is not food.' };
  const inv = state.inventory;
  if ((inv[item] || 0) <= 0) return { ok: false, text: `No ${food.label.toLowerCase()} to eat.` };
  inv[item] -= 1;
  const p = state.player;
  p.hunger = clamp(p.hunger + food.hunger, 0, 100);
  p.health = clamp(p.health + food.health, 0, 100);
  state.events.push({ kind: 'eat', text: `Ate ${food.label.toLowerCase()}. +${food.hunger} hunger.`, t: 0 });
  return { ok: true, text: `Ate ${food.label}.` };
}

export function inventoryList(state) {
  const inv = state.inventory;
  const order = ['wood', 'stone', 'berry', 'roasted', 'meat', 'cooked'];
  const labels = {
    wood: 'Wood',
    stone: 'Stone',
    berry: 'Berries',
    roasted: 'Roast Berry',
    meat: 'Raw Meat',
    cooked: 'Cooked Meat',
  };
  const list = order.map((id) => ({ id, label: labels[id], count: inv[id] || 0 }));
  if (state.player.hasTorch) list.push({ id: 'torch', label: 'Torch', count: 1 });
  if (state.player.hasSpear) list.push({ id: 'spear', label: 'Spear', count: 1 });
  return list;
}
