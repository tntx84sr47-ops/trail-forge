/**
 * T-28 carry weight (pure). Capacity only GROWS with level, bag tier/grade and worn gear; being over capacity slows you down
 * (never blocks in Family mode, never destroys anything — excess legacy cargo is kept). Weights in kg per unit.
 * ITEMS E1 (owner ECONOMY-2 "generous carry"): base 150/165/195/240/320/410/500 kg at L1/5/15/30/60/100/150, continuous;
 * top bag +300 × 1.22; wood .8, stone 1, fiber .1, plank .65, ingot 1.2; no slowdown until 100 %; Family floor .75.
 * These are generous gameplay mass units, not physical claims.
 */
import type { InvStack } from './types.ts';
import { mastery } from './progression.ts';
import { sgSpec, statMult } from './quality.ts';
import type { GameState } from './types.ts';

const W: Record<string, number> = {
  wood: 0.8, stone: 1, fiber: 0.1, sawdust: 0.05, slag: 0.6, meat: 0.8, hide: 1, scrap: 0.4, seed_fiber: 0.02, bandage: 0.05, water_skin: 1, trade_pack: 8,
  feed: 0.5, hay: 0.35, plank: 0.65, rope: 0.4, leather: 0.6, charcoal: 0.3, ingot: 1.2, cloth: 0.2, flour: 0.5, bread: 0.3, vegetables: 0.5, jerky: 0.15, brick: 2, bone: 0.4,
  axe: 2, pick: 2.5, sickle: 0.6, dart_rifle: 3, net_gun: 3.5, lasso: 0.7, sling: 0.3, hammer: 1.5,
  cloth_hat: 0.2, hide_vest: 1.5, hide_pants: 1, leather_gloves: 0.3, trail_boots: 1, ranger_bag: 1, saddle: 6, repair_kit: 0.8,
  thread: 0.02, strap: 0.15, resin: 0.4, waxed_leather: 0.65, canvas: 0.5, rivet: 0.02, // IQ2 I1 processed materials
  iron_rod: 0.5, iron_sheet: 2.2, // IQ2 stage 2 tool parts
  horseshoe: 0.3, // I-E1: one 1.2 kg ingot → 4 shoes
  bow: 0.8, arrow: 0.03, blunt_arrow: 0.03, // RANGED-1 R-I1 short bow + arrows
  crossbow: 3, crossbow_bolt: 0.05, // I-E5 crossbow (COMBAT K8c); I-E9 bolts (id crossbow_bolt, LEAD)
  wood_stirrups: 1.2, iron_stirrups: 2, rope_halter: 0.4, leather_bridle: 0.8, iron_shoes: 2.4, studded_shoes: 2.8, quilted_barding: 6, plume: 0.1, // LEAD HORSE-2 stage 2 horse gear
  pack_saddle: 9, horse_blanket: 2.5, // IQ3 stage 1 horse tack (carried in the bag; on the horse it weighs nothing for the player)
  waxed_boots: 1.1, canvas_coat: 1.2, field_hat: 0.25, work_gloves: 0.35, canvas_pack: 1.4, // IQ2 I1 tier-2 gear
};
/** Explicit weights (audit: every item id in data/items.json must be listed; tests/items-e1 checks it). */
export const WEIGHT_TABLE: Readonly<Record<string, number>> = W;
export const unitWeight = (id: string): number => W[id] ?? 0.5;
export function inventoryWeight(inv: readonly InvStack[]): number {
  let t = 0;
  for (const r of inv) t += unitWeight(r.id) * r.qty;
  return t;
}

/** Owner capacity points (level, kg). Piecewise linear between them; beyond L150 it keeps growing with diminishing returns (+150 kg limit). */
export const CARRY_POINTS: ReadonlyArray<readonly [number, number]> = [[1, 150], [5, 165], [15, 195], [30, 240], [60, 320], [100, 410], [150, 500]];
export const CARRY_BASE = CARRY_POINTS[0]![1];
export function carryCapacity(level: number, bagKg = 0, gearKg = 0): number {
  const L = Math.max(1, level);
  let base: number;
  const last = CARRY_POINTS[CARRY_POINTS.length - 1]!;
  if (L >= last[0]) base = last[1] + 150 * mastery(L - last[0] + 1, 150);
  else {
    let i = 0;
    while (L > CARRY_POINTS[i + 1]![0]) i++;
    const [l0, k0] = CARRY_POINTS[i]!;
    const [l1, k1] = CARRY_POINTS[i + 1]!;
    base = k0 + ((k1 - k0) * (L - l0)) / (l1 - l0);
  }
  return base + bagKg + gearKg;
}
/** E1: +60 kg per bag tier (1–5 → top bag +300), times the grade/condition multiplier (Legendary 1.22 → +366). */
export const bagCarryKg = (tier = 1, gradeMult = 1): number => 60 * Math.max(1, Math.min(5, Math.floor(tier))) * gradeMult;

export type Load = 'light' | 'heavy' | 'over';
export function loadState(weight: number, cap: number): Load {
  const f = weight / cap;
  return f <= 0.8 ? 'light' : f <= 1 ? 'heavy' : 'over';
}
/** Walking speed multiplier (E1): no slowdown up to 100 %, then 1 → 0.55 at 150 % and stays there; Family floor 0.75. */
export function loadSpeedMul(weight: number, cap: number, family = true): number {
  const f = weight / cap;
  const m = f <= 1 ? 1 : 1 - Math.min(0.5, f - 1) * 0.9;
  return Math.max(family ? 0.75 : 0.55, m);
}

/** B3: the player's current load — the same capacity the movement code uses (level + equipped ranger bag by grade/condition). */
export function playerLoad(state: GameState): { kg: number; cap: number; load: Load; speed: number } {
  const q = state.equipQ?.bag;
  const bag = state.equipment?.bag === 'ranger_bag' ? bagCarryKg(1, statMult(q?.g ?? 0, 1, q?.dur ?? 1) * sgSpec('ranger_bag', q?.sg).effect) : 0;
  const kg = inventoryWeight(state.inventory);
  const cap = carryCapacity(state.vitals.level, bag);
  const hard = !!state.parental?.hardcoreUnlocked && !state.familyMode;
  return { kg, cap, load: loadState(kg, cap), speed: loadSpeedMul(kg, cap, !hard) };
}
