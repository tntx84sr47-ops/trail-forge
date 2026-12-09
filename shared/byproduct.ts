/**
 * ITEMS C2-5 (docs/design/CRAFT-2.md 6.1 item 3) — small surprises: sawing planks leaves sawdust, smelting an ingot leaves slag.
 * One roll per crafted unit of the recipe, deterministic (seed + sim time + recipe + index), so server and client agree and a
 * replay gives the same result. Never takes anything away; the output item is untouched.
 */
import { createRng } from './rng.ts';
import { addItem } from './inventory.ts';
import type { GameState } from './types.ts';
import type { ItemId } from './data.ts';

export interface Byproduct {
  item: ItemId;
  chance: number;
}
export const BYPRODUCTS: Readonly<Record<string, Byproduct>> = {
  craft_plank: { item: 'sawdust' as ItemId, chance: 0.35 },
  craft_ingot: { item: 'slag' as ItemId, chance: 0.3 },
};
export const BYPRODUCT_MAX_ROLLS = 50;

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** How many by-product units this finished batch yields (0 for recipes without one). Pure. */
export function byproductCount(state: Pick<GameState, 'simTime'>, seed: number, recipeId: string, qty: number): number {
  const bp = BYPRODUCTS[recipeId];
  if (!bp) return 0;
  const rng = createRng((seed ^ hash(`${recipeId}|${Math.floor(state.simTime * 20)}`)) >>> 0);
  let n = 0;
  for (let i = 0; i < Math.min(qty, BYPRODUCT_MAX_ROLLS); i++) if (rng.next() < bp.chance) n++;
  return n;
}

/** Grants the by-product to the bag and returns what was granted (for the toast), or null. */
export function grantByproduct(state: GameState, seed: number, recipeId: string, qty: number): { item: ItemId; qty: number } | null {
  const bp = BYPRODUCTS[recipeId];
  const n = byproductCount(state, seed, recipeId, qty);
  if (!bp || n <= 0) return null;
  addItem(state.inventory, bp.item, n);
  return { item: bp.item, qty: n };
}
