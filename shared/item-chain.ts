/**
 * LEAD G-2 (Guild economy, chain viewer): the read model behind the "Made from / Used for" lines on an item card.
 * Pure reads over RECIPES, nothing is spent or saved. A recipe the world's mode hides (Hardcore-only broadheads in a Family
 * world) is never listed, so a child's card never shows what the world does not have.
 */
import { RECIPES, type Recipe } from './data.ts';
import { recipeOutputId, recipeShown } from './craft.ts';
import type { GameState } from './types.ts';

export interface MadeFrom {
  recipeId: string;
  /** units one craft gives */
  qty: number;
  cost: Record<string, number>;
  station: string;
}
export interface UsedFor {
  recipeId: string;
  /** the thing it helps make */
  output: string;
  /** units of this item one craft takes */
  need: number;
}

const stationOf = (r: Recipe): string => (r.meta?.station && r.meta.station !== 'none' ? r.meta.station : '');
/** Cards stay short: at most this many "used for" rows. */
export const USED_FOR_MAX = 5;

/** Recipes that make `item` (usually one, sometimes a cheaper second route). */
export function madeFrom(state: GameState, item: string): MadeFrom[] {
  return RECIPES.filter((r) => recipeOutputId(r) === item && recipeShown(state, r)).map((r) => ({ recipeId: r.id, qty: r.qty ?? 1, cost: { ...r.cost } as Record<string, number>, station: stationOf(r) }));
}

/** What `item` goes into: one row per distinct result, the cheapest need first, capped at USED_FOR_MAX. */
export function usedFor(state: GameState, item: string): UsedFor[] {
  const best = new Map<string, UsedFor>();
  for (const r of RECIPES) {
    const need = (r.cost as Record<string, number> | undefined)?.[item];
    if (!need || !recipeShown(state, r)) continue;
    const output = recipeOutputId(r);
    const cur = best.get(output);
    if (!cur || need < cur.need) best.set(output, { recipeId: r.id, output, need });
  }
  return [...best.values()].sort((a, b) => a.need - b.need || a.output.localeCompare(b.output)).slice(0, USED_FOR_MAX);
}
