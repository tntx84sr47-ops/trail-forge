/**
 * ITEMS I-H1 — what a stable accepts (WORLD WQ3 H1 stables: food / water / grooming while a horse is stabled).
 * One contract so WORLD's stable store never invents its own numbers:
 *  - food: the horse fodder table (horse-feed.ts HORSE_FODDER — hay, feed, vegetables, fresh fiber), the same nourishment
 *    the horse gets when fed by hand; meat, hide and wood are never fodder (IQ1b owner rule);
 *  - water: a water skin's drink value (data/items.json `use.thirst`), the only carried water in the game.
 * WORLD decides how a stable stores and spends supplies; ITEMS owns which items count and how much they are worth.
 */
import { ITEMS } from './data.ts';
import { HORSE_FODDER } from './horse-feed.ts';

export interface Supply {
  /** Nourishment for the horse (same unit as HORSE_FODDER.hunger). */
  food: number;
  /** Water for the trough (same unit as a drink's thirst value). */
  water: number;
}

const waterOf = (id: string): number => ((ITEMS as Record<string, { use?: { thirst?: number } }>)[id]?.use?.thirst ?? 0);

/** Every item a stable accepts, with what one unit gives. */
export const STABLE_SUPPLIES: Readonly<Record<string, Supply>> = Object.freeze({
  ...Object.fromEntries(Object.entries(HORSE_FODDER).map(([id, f]) => [id, { food: f.hunger, water: 0 }])),
  water_skin: { food: 0, water: waterOf('water_skin') },
});

/** What one unit of `id` gives a stable, or null when a stable does not take it. */
export function supplyOf(id: string): Supply | null {
  return STABLE_SUPPLIES[id] ?? null;
}

/** Total a stable gets from a list of plain stacks (unknown items give nothing; graded rows count like plain ones). */
export function supplyTotal(rows: readonly { id: string; qty: number }[]): Supply {
  let food = 0;
  let water = 0;
  for (const r of rows) {
    const s = supplyOf(r.id);
    if (!s || !(r.qty > 0)) continue;
    food += s.food * r.qty;
    water += s.water * r.qty;
  }
  return { food, water };
}
