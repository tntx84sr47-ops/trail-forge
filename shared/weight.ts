/**
 * T-28 carry weight (pure). Capacity only GROWS with level, bag tier/grade and worn gear; being over capacity slows you down
 * (never blocks in Family mode, never destroys anything). Weights in kg per unit.
 */
import type { InvStack } from './types.ts';
import { mastery } from './progression.ts';
import { statMult } from './quality.ts';
import type { GameState } from './types.ts';

const W: Record<string, number> = {
  wood: 1.2, stone: 1.6, fiber: 0.15, meat: 0.8, hide: 1, scrap: 0.4, seed_fiber: 0.02, bandage: 0.05, water_skin: 1, trade_pack: 8,
  feed: 0.5, plank: 1, rope: 0.4, leather: 0.6, charcoal: 0.3, ingot: 2, cloth: 0.2, flour: 0.5, bread: 0.3, jerky: 0.15, brick: 2, bone: 0.4,
  axe: 2, pick: 2.5, sickle: 0.6, dart_rifle: 3, net_gun: 3.5, lasso: 0.7, sling: 0.3, hammer: 1.5,
  cloth_hat: 0.2, hide_vest: 1.5, hide_pants: 1, leather_gloves: 0.3, trail_boots: 1, ranger_bag: 1,
};
export const unitWeight = (id: string): number => W[id] ?? 0.5;
export function inventoryWeight(inv: readonly InvStack[]): number {
  let t = 0;
  for (const r of inv) t += unitWeight(r.id) * r.qty;
  return t;
}

/** ITEMS B3: base 70 kg — the starting kit (24 wood + 12 stone + … ≈ 56 kg) must be "light"; at 35 kg every new player started
 *  overloaded and walked at 70 % speed (T-28 bug). Level (PROGRESSION-2): +45·m(L,45) — always increasing, diminishing, bounded. */
export const CARRY_BASE = 70;
export function carryCapacity(level: number, bagKg = 0, gearKg = 0): number {
  return CARRY_BASE + 45 * mastery(level, 45) + bagKg + gearKg;
}
/** Extra kg of a ranger bag: base 12, grows with tier and grade (same multipliers as other stats). */
export const bagCarryKg = (tier = 1, gradeMult = 1): number => 12 * (1 + 0.25 * (Math.max(1, tier) - 1)) * gradeMult;

export type Load = 'light' | 'heavy' | 'over';
export function loadState(weight: number, cap: number): Load {
  const f = weight / cap;
  return f <= 0.8 ? 'light' : f <= 1 ? 'heavy' : 'over';
}
/** Walking speed multiplier: 1 up to 80 %, eases to 0.85 at 100 %, then 0.85 → 0.55 at 150 % and stays there (Family floor 0.7). */
export function loadSpeedMul(weight: number, cap: number, family = true): number {
  const f = weight / cap;
  let m = 1;
  if (f > 0.8) m = f <= 1 ? 1 - ((f - 0.8) / 0.2) * 0.15 : 0.85 - Math.min(0.5, f - 1) * 0.6;
  return Math.max(family ? 0.7 : 0.55, m);
}

/** B3: the player's current load — the same capacity the movement code uses (level + equipped ranger bag by grade/condition). */
export function playerLoad(state: GameState): { kg: number; cap: number; load: Load; speed: number } {
  const q = state.equipQ?.bag;
  const bag = state.equipment.bag === 'ranger_bag' ? bagCarryKg(1, statMult(q?.g ?? 0, 1, q?.dur ?? 1)) : 0;
  const kg = inventoryWeight(state.inventory);
  const cap = carryCapacity(state.vitals.level, bag);
  const hard = !!state.parental?.hardcoreUnlocked && !state.familyMode;
  return { kg, cap, load: loadState(kg, cap), speed: loadSpeedMul(kg, cap, !hard) };
}
