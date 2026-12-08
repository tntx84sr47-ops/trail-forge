import { GEAR, ITEMS, RECIPES, type ItemId, type Recipe } from './data.ts';
import { recipeInMode } from './mode-items.ts'; // S-6df9835 (was hardcoreRules; the rule now lives in mode-items)
import { plainTotal } from './inventory.ts';
import { QUALITY_GEAR } from './quality.ts';
import type { GameState } from './types.ts';

/** Craft menu tabs, in display order. */
export const CRAFT_CATS = ['tools', 'weapons', 'clothes', 'horse', 'food', 'build', 'trade', 'materials'] as const; // LEAD (owner 2026-12-07): weapons & ammo get their own tab
export type CraftCat = (typeof CRAFT_CATS)[number];

/** The most jobs the craft queue can ever hold (IQ1: 8 slots + 2 per workbench tier in reach, see craft-queue.ts). */
export const CRAFT_QUEUE_MAX = 14;
/** Max batch of a durable output (tools, clothes, saddles: each unit is its own graded row). */
export const CRAFT_BATCH_MAX = 20;
/** IQ1: max batch of stackable goods (planks, cloth, food, ingots…). */
export const CRAFT_BATCH_STACK = 100;

/** What the recipe really makes: a placed object (campfire), a farm plot, or an item id. */
export function recipeOutputId(r: Recipe): string {
  if (r.meta?.place) return r.meta.place;
  if (r.meta?.farm) return 'farm_plot';
  return r.output;
}

/** Icon for the recipe result (placed objects have their own icon instead of the material they cost). */
export function recipeIcon(r: Recipe): string {
  return r.meta?.icon ?? ITEMS[recipeOutputId(r) as ItemId]?.icon ?? '✨';
}

export function recipeCat(r: Recipe): CraftCat {
  return r.meta?.cat ?? (r.meta?.place || r.meta?.farm ? 'build' : 'materials');
}

/** Placed objects and farm plots are made one at a time (they appear in front of the player). */
export function recipeSingle(r: Recipe): boolean {
  return !!(r.meta?.place || r.meta?.farm);
}

export function recipeTime(r: Recipe): number {
  return Number(r.meta?.time) || 2;
}

/**
 * ITEMS RANGED-1: is the recipe part of this world at all? `meta.mode: 'hardcore'` (broadhead arrows) exists only in
 * Hardcore (same rule as COMBAT's `gentle`); Family and Classic never see or craft it.
 */
export function recipeShown(state: GameState, r: Recipe): boolean {
  return recipeInMode(state, r); // S-6df9835: one mode rule for craft, hotbar, loadout (shared/mode-items.ts)
}

export function recipeLocked(state: GameState, r: Recipe): boolean {
  if (!recipeShown(state, r)) return true;
  return !state.unlockedRecipes.includes(r.id) && (r.meta?.unlock ?? 'start') !== 'start';
}

/** ITEMS I6: does a placed build satisfy the recipe's unlock ('workbench' is met by workbench, workbench_2, …)? */
const meets = (buildId: string, unlock: string): boolean => buildId === unlock || buildId.startsWith(`${unlock}_`);

/**
 * ITEMS I6: recipes with `unlock: <station>` open once such a station stands in the world. Before I6 nothing ever added to
 * `unlockedRecipes`, so the furnace, ingot, brick, cabin, door lock and workbench 2 could never be crafted (the I6 graph audit
 * found it). Not saved: on load it is derived again from the builds. Returns the newly opened recipe ids.
 */
export function unlockFromBuilds(state: GameState): string[] {
  const builds = state.builds ?? [];
  if (!builds.length) return [];
  const out: string[] = [];
  for (const r of RECIPES) {
    const u = r.meta?.unlock ?? 'start';
    if (u === 'start' || state.unlockedRecipes.includes(r.id)) continue;
    if (builds.some((b) => meets(b.id, u))) {
      state.unlockedRecipes.push(r.id);
      out.push(r.id);
    }
  }
  return out;
}

/** IQ1: does the recipe make durable units (each its own graded row with condition) rather than a stack? */
const DURABLE_OUT = new Set(['axe', 'pick', 'sickle', 'hammer', 'saddle']);
export function recipeDurable(r: Recipe): boolean {
  const out = recipeOutputId(r);
  return DURABLE_OUT.has(out) || out in GEAR || QUALITY_GEAR.has(out);
}
/** IQ1: largest batch one job may hold. */
export function craftBatchCap(r: Recipe): number {
  return recipeSingle(r) ? 1 : recipeDurable(r) ? CRAFT_BATCH_MAX : CRAFT_BATCH_STACK;
}

/** How many times the player can afford this recipe right now (materials + labor), capped by batch size. */
export function craftMaxQty(state: GameState, r: Recipe): number {
  let n = craftBatchCap(r);
  for (const [id, need] of Object.entries(r.cost)) {
    if (!need) continue;
    n = Math.min(n, Math.floor(plainTotal(state.inventory, id) / need)); // IQ1: every plain row counts
  }
  const labor = r.meta?.labor ?? 0;
  if (labor > 0) n = Math.min(n, Math.floor(state.labor.points / labor));
  return Math.max(0, n);
}

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}
