/**
 * T-18 QUALITY-1 — pure model (no state): grades, exact craft distribution, deterministic roll, durability, repair quote.
 * Owner decision: at max mastery the final unlocked grade 4 (Legendary) is EXACTLY 75 %.
 * Tech tier, quality grade and durability are independent. Integration into InvStack/containers/E1 is a separate step.
 */
import itemsJson from '../data/items.json';

export const GRADES = ['standard', 'fine', 'superior', 'masterwork', 'legendary'] as const;
export type Grade = 0 | 1 | 2 | 3 | 4;
export type Dist = [number, number, number, number, number]; // percent, sums to 100

/** Anchors over normalised mastery s = 0, .5, 1 (owner-approved candidate). */
const NOVICE: Dist = [85, 12, 2.5, 0.5, 0];
const MID: Dist = [30, 28, 24, 12, 6];
const MAX: Dist = [0, 2, 6, 17, 75];

export const GRADE_DURABILITY: readonly number[] = [1, 1.15, 1.3, 1.5, 1.75];
export const GRADE_EFFECT: readonly number[] = [1, 1.05, 1.1, 1.16, 1.22];
export const REPAIR_COST_MULT: readonly number[] = [1, 1.2, 1.5, 2, 2.6];

export interface Mastery {
  /** each 0..1; `undefined` = dimension not available in this recipe (weights renormalise) */
  profession?: number;
  station?: number;
  materials?: number;
  level?: number;
  /** 0..1 condition of the workstation and the relevant crafting tools (1 = fully repaired) */
  condition?: number;
}
const W = { profession: 0.45, station: 0.3, materials: 0.15, level: 0.1 } as const;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Effective mastery s in [0,1]. Worn equipment lowers the whole score (broken = 0 contribution from it). */
export function masteryScore(m: Mastery): number {
  let sum = 0;
  let w = 0;
  for (const k of ['profession', 'station', 'materials', 'level'] as const) {
    const v = m[k];
    if (v === undefined) continue;
    sum += W[k] * clamp01(v);
    w += W[k];
  }
  if (w === 0) return 0;
  const cond = m.condition === undefined ? 1 : clamp01(m.condition);
  return (sum / w) * cond;
}

/** Exact distribution in percent for mastery s, with the recipe's grade cap folded down. Sums to exactly 100. */
export function craftDistribution(s: number, cap: Grade = 4): Dist {
  const t = clamp01(s);
  const [a, b, f] = t <= 0.5 ? [NOVICE, MID, t * 2] : [MID, MAX, (t - 0.5) * 2];
  const d = a.map((v, i) => v + (b[i]! - v) * f) as Dist;
  for (let g = 4; g > cap; g--) {
    d[g - 1] = d[g - 1]! + d[g]!;
    d[g] = 0;
  }
  return d;
}

/** P(grade >= g) in percent, monotone non-increasing in g. */
export function cumulative(d: Dist): number[] {
  const out: number[] = [0, 0, 0, 0, 0];
  let acc = 0;
  for (let g = 4; g >= 0; g--) {
    acc += d[g]!;
    out[g] = acc;
  }
  return out;
}

/** Deterministic roll: u in [0,1) comes from the authoritative job/output RNG (one per output unit), never re-rolled on reload. */
export function rollGrade(d: Dist, u: number): Grade {
  let x = u * 100;
  for (let g = 0; g < 5; g++) {
    if (x < d[g]!) return g as Grade;
    x -= d[g]!;
  }
  for (let g = 4; g >= 0; g--) if (d[g]! > 0) return g as Grade;
  return 0;
}

/** Stable per-output roll value from the job id and output index (FNV-1a → [0,1)). */
export function jobRoll(seed: number, jobId: string, index: number): number {
  let h = (2166136261 ^ seed) >>> 0;
  const s = `${jobId}#${index}`;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// ---- durability and repair ----------------------------------------------------------------------------------------

/** Tech tier (workbench/material tier 1..): durability AND stats only ever grow with tier and grade, never shrink. */
export const TIER_DURABILITY = (tier: number): number => 1 + 0.6 * (Math.max(1, tier) - 1);
export const TIER_STAT = (tier: number): number => 1 + 0.25 * (Math.max(1, tier) - 1);
export const maxDurability = (base: number, grade: Grade, tier = 1): number => Math.round(base * TIER_DURABILITY(tier) * GRADE_DURABILITY[grade]!);
/** Stat multiplier of an item (damage, armor, yield, bag slots...): tier x grade. A broken item gives NOTHING (0) until repaired. */
export const statMult = (grade: Grade, tier = 1, dur = 1): number => (dur <= 0 ? 0 : TIER_STAT(tier) * GRADE_EFFECT[grade]!);
export type WearState = 'ok' | 'warn25' | 'warn10' | 'broken';
export function wearState(dur: number, max: number): WearState {
  if (dur <= 0) return 'broken';
  const f = dur / max;
  return f <= 0.1 ? 'warn10' : f <= 0.25 ? 'warn25' : 'ok';
}
/** Wear applies only for confirmed gameplay use. Reaches 0 (= broken, kept, repairable) in every mode; the Family safety
 *  fallback is functional (bare-hands gathering, see repair.ts toolCycle), not a hidden durability floor. `_family` kept for callers. */
export function applyWear(dur: number, amount: number, _family?: boolean): number {
  return Math.max(0, dur - Math.max(0, amount));
}
/** Effect multiplier: broken gear gives no bonus (and never negative effects). */
export const effectMult = (grade: Grade, dur: number): number => (dur <= 0 ? 1 : GRADE_EFFECT[grade]!);

export interface RepairQuote { restore: number; cost: number; field: boolean }
/** Field repair: limited (up to 50 % of max) and pricier; workshop: full. Repair works at durability 0. Max durability never shrinks. */
export function repairQuote(dur: number, max: number, grade: Grade, baseCost: number, workshop: boolean): RepairQuote {
  const target = workshop ? max : Math.min(max, Math.max(dur, Math.floor(max * 0.5)));
  const restore = Math.max(0, target - dur);
  const unit = (workshop ? 1 : 1.5) * REPAIR_COST_MULT[grade]! * baseCost;
  return { restore, cost: restore === 0 ? 0 : Math.max(1, Math.ceil((restore / max) * unit)), field: !workshop };
}

/** ITEMS I5: per-item quality settings, authored in data/items.json (`quality: {enabled, maxGrade, durability}`). */
export interface QualitySpec {
  enabled: boolean;
  /** Highest grade this item can roll (the recipe tier cap still applies on top). */
  maxGrade: Grade;
  /** Base max durability at Standard grade, tier 1. */
  durability: number;
}
const SPECS: Record<string, QualitySpec> = {};
for (const [id, def] of Object.entries(itemsJson.items as Record<string, { quality?: Partial<QualitySpec> }>)) {
  const q = def.quality;
  if (!q || typeof q !== 'object') continue;
  SPECS[id] = {
    enabled: q.enabled === true,
    maxGrade: Math.max(0, Math.min(4, Math.floor(Number(q.maxGrade ?? 4)))) as Grade,
    durability: Math.max(1, Math.floor(Number(q.durability ?? 100))),
  };
}
export const qualitySpec = (id: string): QualitySpec | undefined => SPECS[id];

/** Quality-enabled craftable gear, from data (I5 rollout: tools, clothes, saddle; first slice was axe, pick, boots, bag). */
export const QUALITY_GEAR: ReadonlySet<string> = new Set(Object.keys(SPECS).filter((id) => SPECS[id]!.enabled));

/**
 * ITEMS I5b: authored sidegrades — a refit at a workbench trades one stat for another (shared/sidegrade.ts). No random affixes,
 * no new item ids: the row keeps its id, grade and maker and gains `sg`. Authored in data/items.json (`sidegrades`), only for
 * the first-slice items. A missing factor is 1. `effect` = tool speed / boots mobility / bag carry, `durability` = max condition,
 * `stamina` = stamina used while gathering (tools) or sprinting (boots).
 */
export type Sidegrade = 'swift' | 'sturdy' | 'steady';
export const SIDEGRADES: readonly Sidegrade[] = ['swift', 'sturdy', 'steady'];
export interface SidegradeSpec { effect: number; durability: number; stamina: number }
const SG: Record<string, Partial<Record<Sidegrade, SidegradeSpec>>> = {};
for (const [id, def] of Object.entries(itemsJson.items as Record<string, { sidegrades?: Record<string, Partial<SidegradeSpec>> }>)) {
  const s = def.sidegrades;
  if (!s || typeof s !== 'object') continue;
  for (const k of SIDEGRADES) {
    const v = s[k];
    if (!v || typeof v !== 'object') continue;
    const f = (x: unknown) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Number(x) : 1);
    (SG[id] ??= {})[k] = { effect: f(v.effect), durability: f(v.durability), stamina: f(v.stamina) };
  }
}
const ONE: SidegradeSpec = { effect: 1, durability: 1, stamina: 1 };
/** Sidegrades authored for an item (empty when it has none). */
export const sidegradesOf = (id: string): Sidegrade[] => SIDEGRADES.filter((k) => SG[id]?.[k]);
/** A row's sidegrade if it is valid for its item, else undefined (unknown keys from old/foreign saves count as none). */
export const sgOf = (id: string, sg: unknown): Sidegrade | undefined => (typeof sg === 'string' && SG[id]?.[sg as Sidegrade] ? (sg as Sidegrade) : undefined);
/** Factors of a sidegrade (all 1 when none). */
export const sgSpec = (id: string, sg: unknown): SidegradeSpec => SG[id]?.[sgOf(id, sg)!] ?? ONE;
