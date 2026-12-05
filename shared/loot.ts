/**
 * ITEMS I11 — encounter loot grade (answer to COMBAT K10 "loot-grade function for boss rematches"; QUALITY-1: loot grade
 * ceiling tied to encounter / region progression, grade 4 only from curated encounters).
 *
 *   lootGrade(seed, encounterId, index, tier, regionTier, curated?) → Grade 0..4
 *
 * - tier: the encounter's own tier 0..4 (COMBAT decides it per boss / arena); regionTier: the region's progression 0..4.
 * - The odds reuse the crafting curve (quality.ts craftDistribution) at a score s = 0.4·tier/4 + 0.2·regionTier/4, so the
 *   best encounter in the hardest region sits at s = 0.6 (curated: ~20 % Legendary), far below a master crafter (75 %).
 * - Ceiling: Masterwork (3) for every non-curated encounter, rematches included; Legendary (4) only when `curated` is true
 *   (a one-time, hand-placed reward). Crafting stays the main road to top grades.
 * - Deterministic: jobRoll(seed, `loot:${encounterId}`, index). The caller passes a counter it saves (e.g. the rematch
 *   number), so reloading a save and fighting again rolls the same grade: no reroll by reloading.
 *
 *   rematchMaterials(seed, encounterId, index, tier, regionTier) → { grade, items }
 *
 * A materials-only rematch reward (no coins, no gear, no new item ids): one plain material from the tier's pool, its amount
 * from a small value budget (4 + 2·tier coin-equivalents of data/economy.json baseValue) × the grade bonus. At most ~19
 * coin-equivalents per rematch; how often a rematch may pay stays COMBAT's arena rule (rematch time).
 */
import { craftDistribution, jobRoll, rollGrade, type Dist, type Grade } from './quality.ts';
import economy from '../data/economy.json';

export const LOOT_CAP = 3 as Grade;
export const LOOT_CURATED_CAP = 4 as Grade;
const clampTier = (t: unknown): number => Math.max(0, Math.min(4, Math.floor(Number(t)) || 0));

export function lootScore(tier: number, regionTier: number): number {
  return (0.4 * clampTier(tier)) / 4 + (0.2 * clampTier(regionTier)) / 4;
}
/** Percent odds per grade (sums to 100). */
export function lootDistribution(tier: number, regionTier: number, curated = false): Dist {
  return craftDistribution(lootScore(tier, regionTier), curated ? LOOT_CURATED_CAP : LOOT_CAP);
}
export function lootGrade(seed: number, encounterId: string, index: number, tier: number, regionTier: number, curated = false): Grade {
  const i = Math.max(0, Math.floor(Number(index)) || 0);
  return rollGrade(lootDistribution(tier, regionTier, curated), jobRoll(seed >>> 0, `loot:${encounterId}`, i));
}

/** Material pools by encounter tier (plain, stackable, already in the economy). */
export const LOOT_POOLS: readonly (readonly string[])[] = [
  ['hide', 'fiber', 'wood'],
  ['hide', 'rope', 'scrap'],
  ['leather', 'rope', 'scrap'],
  ['leather', 'cloth', 'ingot'],
  ['ingot', 'leather', 'cloth'],
];
export const LOOT_GRADE_BONUS: readonly number[] = [1, 1.15, 1.3, 1.5, 1.75];
const BASE = (economy as { baseValue: Record<string, number> }).baseValue;

export function rematchMaterials(seed: number, encounterId: string, index: number, tier: number, regionTier: number) {
  const grade = lootGrade(seed, encounterId, index, tier, regionTier, false);
  const pool = LOOT_POOLS[clampTier(tier)]!;
  const i = Math.max(0, Math.floor(Number(index)) || 0);
  const id = pool[Math.floor(jobRoll(seed >>> 0, `lootmat:${encounterId}`, i) * pool.length) % pool.length]!;
  const budget = (4 + 2 * clampTier(tier)) * LOOT_GRADE_BONUS[grade]!;
  const qty = Math.max(1, Math.round(budget / (BASE[id] ?? 1)));
  return { grade, items: [{ id, qty }] };
}
