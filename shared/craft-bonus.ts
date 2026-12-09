/**
 * CRAFT-2 stage 4 (docs/design/CRAFT-2.md §3.3): by-products and rare procs.
 * Small surprises that make every craft worth a look, in the spirit of Black Desert's processing by-products:
 * planks leave a lump of resin, smelting leaves scrap, tanning leaves an offcut strap, and a cook now and then
 * makes a double "family recipe" batch. Only EXISTING items are used (no new icons or prices).
 *
 * Pure and deterministic: the roll uses its own hash of (seed, recipe, sim clock, quantity), so it never touches
 * the world RNG stream (replays and snapshots stay identical) and the server and every client agree.
 * Never a punishment: a bonus only ever adds items, a failed roll costs nothing, and the chance grows with the level.
 */
import { mastery } from './progression.ts';

export type CraftBonusKind = 'byproduct' | 'proc';

export interface CraftBonusRule {
  kind: CraftBonusKind;
  /** The extra item (for 'proc' the recipe's own output). */
  item: string;
  /** Extra units per success. */
  qty: number;
  /** Chance per crafted batch unit at level 1 (0..1). */
  chance: number;
}

/** recipe id -> rules. Chances are per unit made, before the level bonus. */
export const CRAFT_BONUS: Readonly<Record<string, readonly CraftBonusRule[]>> = {
  craft_plank: [{ kind: 'byproduct', item: 'resin', qty: 1, chance: 0.1 }],
  craft_ingot: [{ kind: 'byproduct', item: 'scrap', qty: 1, chance: 0.15 }],
  craft_leather: [{ kind: 'byproduct', item: 'strap', qty: 1, chance: 0.12 }],
  craft_cloth: [{ kind: 'byproduct', item: 'thread', qty: 1, chance: 0.12 }],
  craft_charcoal: [{ kind: 'byproduct', item: 'scrap', qty: 1, chance: 0.08 }],
  craft_flour: [{ kind: 'proc', item: 'flour', qty: 1, chance: 0.06 }],
  craft_bread: [{ kind: 'proc', item: 'bread', qty: 1, chance: 0.07 }],
  craft_jerky: [{ kind: 'proc', item: 'jerky', qty: 1, chance: 0.07 }],
};

/** Level bonus: up to +60 % on the chance at high level (same curve family as the other mastery perks). */
export const CRAFT_BONUS_MAX_MUL = 1.6;

/** Per-batch cap so a 100-unit batch can't flood a bag. */
export const CRAFT_BONUS_BATCH_CAP = 12;

export function craftBonusMul(level: number): number {
  return 1 + (CRAFT_BONUS_MAX_MUL - 1) * mastery(level, 26);
}

/** Stable 32-bit hash -> [0,1) generator (mulberry-style), independent of the world RNG. */
function makeRoll(seed: number, recipeId: string, simTime: number, qty: number): () => number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  const mix = (n: number) => {
    h = Math.imul(h ^ (n >>> 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  };
  for (let i = 0; i < recipeId.length; i++) mix(recipeId.charCodeAt(i));
  mix(Math.floor(simTime * 1000));
  mix(qty);
  let t = h >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CraftBonusResult {
  kind: CraftBonusKind;
  item: string;
  qty: number;
}

/** Roll the bonuses for `qty` units of `recipeId`. Empty when the recipe has no rules or luck says no. */
export function rollCraftBonus(recipeId: string, qty: number, level: number, seed: number, simTime: number): CraftBonusResult[] {
  const rules = CRAFT_BONUS[recipeId];
  if (!rules || !(qty >= 1)) return [];
  const roll = makeRoll(seed, recipeId, simTime, qty);
  const mul = craftBonusMul(level);
  const out: CraftBonusResult[] = [];
  for (const rule of rules) {
    let n = 0;
    const p = Math.min(0.5, rule.chance * mul);
    for (let i = 0; i < Math.floor(qty) && n < CRAFT_BONUS_BATCH_CAP; i++) if (roll() < p) n += rule.qty;
    if (n > 0) out.push({ kind: rule.kind, item: rule.item, qty: Math.min(n, CRAFT_BONUS_BATCH_CAP) });
  }
  return out;
}
