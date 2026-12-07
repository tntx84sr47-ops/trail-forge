/**
 * ITEMS I-B2 — one weapon / tool stat sheet for every screen (bag tooltip, item card, COMBAT's HUD chip), read from the tables
 * the rules use — never a copy of a number:
 *  - gathering: data/balance.json gather.toolTiers by tool level (shared/gather.ts toolTier), the resource kinds the tool works
 *    (data TOOL_FOR), the next upgrade's cost (gather.upgradeCost);
 *  - durability: shared/repair.ts itemMax (base × grade × variant), so grades are visible as the max condition they give;
 *  - weight: shared/weight.ts;
 *  - fight: COMBAT's shared/combat/weapon-info.ts weaponInfo (data/ranged.json for ranged tools, melee in Hardcore only).
 * What a grade changes is stated, not guessed: for gathering tools the grade raises durability (and resale value); it does not
 * change gathering speed — speed and yield come from the tool level (upgrades). Gear grades scale gear stats (quality.ts).
 */
import { GEAR, TOOL_FOR, type ResourceKind } from './data.ts';
import { toolTier, upgradeCost } from './gather.ts';
import { isDurable, itemMax } from './repair.ts';
import { GRADE_DURABILITY, statMult, type Grade } from './quality.ts';
import { sgEffect } from './sidegrade.ts';
import { unitWeight } from './weight.ts';
import { weaponInfo, type WeaponInfo } from './combat/weapon-info.ts';
import { meleeRoleOf, type MeleeRole } from './combat/weapon-roles.ts';
import type { GameState } from './types.ts';

export interface ToolSheet {
  id: string;
  /** Tool level (1–5, upgrades) and what it gives when gathering; null when the item gathers nothing. */
  level: number;
  gather: { kinds: ResourceKind[]; speed: number; yieldBonus: number } | null;
  /** What the next level gives (null at max level or for non-gathering items). */
  next: { speed: number; yieldBonus: number } | null;
  /** Durability: the max at this grade and at every grade (so a player sees what a better grade gives). */
  durability: { max: number; byGrade: number[] } | null;
  grade: Grade;
  weightKg: number;
  /** Fight stats in the current mode (null in gentle worlds for tools that do not fight there). */
  fight: WeaponInfo | null;
  /** I-E2: the melee role (COMBAT weapon-roles.ts) when the tool fights in melee here (Hardcore); null otherwise. */
  role: MeleeRole | null;
  /** Next level's materials (null at max level or for non-upgradable items). */
  upgrade: Record<string, number> | null;
}

export function toolSheet(id: string, opts: { level?: number; g?: number; sg?: string; hardcore?: boolean } = {}): ToolSheet {
  const level = Math.max(1, Math.floor(opts.level ?? 1));
  const grade = Math.max(0, Math.min(4, Math.floor(opts.g ?? 0))) as Grade;
  const kinds = (Object.keys(TOOL_FOR) as ResourceKind[]).filter((k) => TOOL_FOR[k] === id);
  const tier = toolTier(level);
  const durable = isDurable(id);
  const fight = weaponInfo(id, !!opts.hardcore);
  return {
    id,
    level,
    gather: kinds.length ? { kinds, speed: tier.speed, yieldBonus: tier.yield } : null,
    next: kinds.length && upgradeCost(level) ? { speed: toolTier(level + 1).speed, yieldBonus: toolTier(level + 1).yield } : null,
    durability: durable ? { max: itemMax(id, grade, opts.sg), byGrade: GRADE_DURABILITY.map((_, gi) => itemMax(id, gi as Grade, opts.sg)) } : null,
    grade,
    weightKg: unitWeight(id),
    fight,
    role: fight?.kind === 'melee' ? meleeRoleOf(id) : null,
    upgrade: kinds.length ? upgradeCost(level) : null,
  };
}

// ==== I-B2c: wearable gear sheet — what each grade gives (the same formula as create-game gearStat) ====

export type GearKey = 'armor' | 'warmth' | 'mobility' | 'bagSlots';
export const GEAR_KEYS: readonly GearKey[] = ['armor', 'warmth', 'mobility', 'bagSlots'];
export interface GearSheet {
  id: string;
  grade: Grade;
  /** Worn but broken: gives nothing until repaired (never deleted). */
  broken: boolean;
  /** Each stat the item has: the value now (grade × variant × condition) and at every grade (full condition, same variant). */
  stats: { key: GearKey; now: number; byGrade: number[] }[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** null when the item is not wearable gear. Mirrors create-game gearStat: base × statMult(grade, 1, dur) × sgEffect. */
export function gearSheet(id: string, opts: { g?: number; dur?: number; sg?: string } = {}): GearSheet | null {
  const def = GEAR[id] as Partial<Record<GearKey, number>> | undefined;
  if (!def) return null;
  const grade = Math.max(0, Math.min(4, Math.floor(opts.g ?? 0))) as Grade;
  const dur = opts.dur ?? 1;
  const sg = sgEffect(id, opts.sg);
  const stats = GEAR_KEYS.filter((k) => (def[k] ?? 0) !== 0).map((key) => {
    const base = def[key]!;
    // I-C5: bag slots shown floored — the number the player sees is the number that works (fractions stay internal)
    const show = (v: number) => (key === 'bagSlots' ? Math.floor(v + 1e-9) : r1(v));
    return { key, now: show(base * statMult(grade, 1, dur) * sg), byGrade: GRADE_DURABILITY.map((_, gi) => show(base * statMult(gi as Grade, 1, 1) * sg)) };
  });
  return { id, grade, broken: dur <= 0, stats };
}

/**
 * I-B2d: total of what the worn gear gives — exactly create-game gearStat (base × statMult(grade, 1, dur) × variant; broken = 0),
 * and bag slots floored like create-game bagCap. For the backpack summary, so it shows what the game applies.
 */
export function gearTotal(state: Pick<GameState, 'equipment' | 'equipQ'>, key: GearKey): number {
  let n = 0;
  for (const [slot, id] of Object.entries(state.equipment ?? {})) {
    if (!id) continue;
    const q = (state.equipQ as Record<string, { g: number; dur?: number; sg?: string } | undefined> | undefined)?.[slot];
    n += ((GEAR[id] as Partial<Record<GearKey, number>> | undefined)?.[key] ?? 0) * (q ? statMult(q.g as Grade, 1, q.dur ?? 1) * sgEffect(id, q.sg) : 1);
  }
  return key === 'bagSlots' ? Math.floor(n + 1e-9) : r1(n);
}
