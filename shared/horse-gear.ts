/**
 * HORSE-2 stage 1 (LEAD-2, owner 2026-12-07: "everything BDO and Red Dead Redemption have for horses").
 * Pure model, no gameplay change yet (docs/design/HORSE-2.md §5): 8 tack slots, 6 stats, horse class × personal roll × bond,
 * gear graded like every instance (quality.ts GRADE_EFFECT) and scaled by condition; broken gear gives nothing but is never
 * deleted. All bonuses are bounded so a family horse stays a horse.
 */
import RAW from '../data/horse-gear.json';
import { GRADE_EFFECT, type Grade } from './quality.ts';

export type HorseStat = 'speed' | 'accel' | 'turn' | 'stamina' | 'carry' | 'courage';
export type GearSlot = 'saddle' | 'stirrups' | 'horseshoes' | 'bridle' | 'blanket' | 'saddlebags' | 'barding' | 'head';
export type HorseClass = 'work' | 'trail' | 'race' | 'war';
export type GearDef = { id: string; slot: GearSlot; set: 'work' | 'trail' | 'parade'; ru: string; en: string; stats: Partial<Record<HorseStat, number>>; legacy?: string };
export type WornGear = { id: string; grade?: Grade; cond?: number; max?: number };
export type Stats = Record<HorseStat, number>;

export const GEAR_SLOTS = RAW.slots as GearSlot[];
export const HORSE_STATS = RAW.stats as HorseStat[];
export const HORSE_GEAR: Record<string, GearDef> = Object.fromEntries((RAW.gear as GearDef[]).map((g) => [g.id, g]));
export const HORSE_CLASSES = RAW.classes as Record<HorseClass, Stats>;
export const BOND_LEVELS = RAW.bond as { level: number; xp: number; skills: string[] }[];

/** One piece never adds more than +15 % to a stat; all gear together never more than +45 % over a bare horse. */
export const PIECE_CAP = 0.15;
export const TOTAL_CAP = 0.45;
/** Bond adds up to +6 % to every stat at level 4 (RDR2: a bonded horse handles better). */
export const BOND_BONUS = [0, 0, 0.02, 0.04, 0.06] as const;

const zero = (): Stats => ({ speed: 0, accel: 0, turn: 0, stamina: 0, carry: 0, courage: 0 });
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The legacy item that already exists in a save (saddle, pack_saddle, horse_blanket, horseshoe) → its HORSE-2 gear id. */
export function gearForLegacy(itemId: string): string | null {
  for (const g of Object.values(HORSE_GEAR)) if (g.legacy === itemId) return g.id;
  return null;
}

/** Bonus fractions from worn gear (grade-scaled, condition-scaled, capped). Wrong slot or unknown id gives nothing. */
export function gearBonus(worn: Partial<Record<GearSlot, WornGear>>): Stats {
  const out = zero();
  for (const slot of GEAR_SLOTS) {
    const w = worn[slot];
    const def = w && HORSE_GEAR[w.id];
    if (!w || !def || def.slot !== slot) continue;
    const condF = w.max && w.max > 0 ? clamp((w.cond ?? w.max) / w.max, 0, 1) : 1;
    if (condF <= 0) continue; // broken: no bonus, never deleted
    const gradeF = GRADE_EFFECT[w.grade ?? 0] ?? 1;
    for (const [k, v] of Object.entries(def.stats) as [HorseStat, number][]) {
      const piece = v >= 0 ? Math.min(PIECE_CAP, v * gradeF) * condF : v; // penalties (barding weight) are not scaled up
      out[k] += piece;
    }
  }
  for (const k of HORSE_STATS) out[k] = clamp(out[k], -TOTAL_CAP, TOTAL_CAP);
  return out;
}

/** Bond level for bond XP (1..4). */
export function bondLevel(xp: number): number {
  let lv = 1;
  for (const b of BOND_LEVELS) if (xp >= b.xp) lv = b.level;
  return lv;
}

/** Skills a horse knows at this bond XP (call, follow, sprint_plus, skid_stop, drift_turn, rear, instant_accel, piaffe). */
export function bondSkills(xp: number): string[] {
  const lv = bondLevel(xp);
  return BOND_LEVELS.filter((b) => b.level <= lv).flatMap((b) => b.skills);
}

/** A personal roll in [-5 %, +5 %] per stat, stable for the horse id (no gambling, no rerolls). */
export function personalRoll(horseId: string): Stats {
  let h = 2166136261;
  for (let i = 0; i < horseId.length; i++) h = Math.imul(h ^ horseId.charCodeAt(i), 16777619);
  const out = zero();
  for (const k of HORSE_STATS) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ k.length;
    out[k] = (((h >>> 0) % 1001) / 1000 - 0.5) * 0.1;
  }
  return out;
}

/** Final multipliers (1 = a bare trail horse): class × (1 + roll) × (1 + bond) × (1 + gear). */
export function horseStats(o: { id: string; cls?: HorseClass; bondXp?: number; worn?: Partial<Record<GearSlot, WornGear>> }): Stats {
  const cls = HORSE_CLASSES[o.cls ?? 'trail'] ?? HORSE_CLASSES.trail;
  const roll = personalRoll(o.id);
  const bond = BOND_BONUS[bondLevel(o.bondXp ?? 0)] ?? 0;
  const gear = gearBonus(o.worn ?? {});
  const out = zero();
  for (const k of HORSE_STATS) out[k] = cls[k] * (1 + roll[k]) * (1 + bond) * (1 + gear[k]);
  return out;
}

/** "What changes if I put this on?" — per-stat difference for the Stable window (stage 3). */
export function gearDiff(worn: Partial<Record<GearSlot, WornGear>>, put: WornGear): Stats {
  const def = HORSE_GEAR[put.id];
  if (!def) return zero();
  const before = gearBonus(worn);
  const after = gearBonus({ ...worn, [def.slot]: put });
  const out = zero();
  for (const k of HORSE_STATS) out[k] = after[k] - before[k];
  return out;
}
