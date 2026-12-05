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
 *
 *   bossReward(seed, encounterId, index, tier, regionTier) → { grade, coins, items, gear? }   (owner directive 2026-12-05)
 *   grantBossReward(state, pid, reward, events)                → pays one member (coins + materials + gear instance)
 *
 * Viktor: "boss loot must be serious, not one plain material; rematches pay an adequate coin sum, commensurate with
 * prices". This is the APPROVED coin issuance for boss rematches (the only exception to "do not raise trader issuance").
 * Sized against the coin catalog (economy.ts itemPrice: hammer 14, axe 34, pick 40, ranger_bag 46, saddle 53) and quest
 * rewards (80–400):
 *  - coins: (15 + 10·tier) × grade bonus × 0.9..1.1 jitter → tier 0 ≈ 15–20, tier 4 ≈ 50–80 (a rematch of a top boss ≈
 *    one good tool; ~5 rematches ≈ one quest reward);
 *  - materials: 2 (tier 0–1) or 3 (tier 2–4) DIFFERENT pool materials sharing (8 + 4·tier) value units × grade bonus
 *    (tier 0 ≈ 32 coins of goods, tier 4 ≈ 100–150);
 *  - gear: chance 10 % + 5 %·tier of one graded item from the tier's gear pool (grade = the roll, cap Masterwork), minted
 *    as a durable uid instance like a crafted one. Crafting stays the road to Legendary.
 * Every member inside the arena gets their own reward (family co-op is the point). REMATCH_SEC (300 s) still limits how
 * often one arena pays. Deterministic per (seed, boss, index): reloading cannot reroll.
 */
import { craftDistribution, jobRoll, rollGrade, type Dist, type Grade } from './quality.ts';
import economy from '../data/economy.json';
import { addItem } from './inventory.ts';
import { itemMax, mintUid } from './repair.ts';
import type { ItemId } from './data.ts';
import type { GameEvent, GameState } from './types.ts';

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

// ---------------------------------------------------------------------------------------------- boss reward (owner)

export const BOSS_COIN_BASE = 15;
export const BOSS_COIN_PER_TIER = 10;
export const BOSS_MAT_BASE = 8;
export const BOSS_MAT_PER_TIER = 4;
export const BOSS_GEAR_CHANCE = (tier: number): number => 0.1 + 0.05 * clampTier(tier);
/** Gear pools by tier: only QUALITY_GEAR ids (graded, repairable, never deleted). */
export const BOSS_GEAR_POOLS: readonly (readonly string[])[] = [
  ['cloth_hat', 'leather_gloves', 'hammer'],
  ['hide_pants', 'trail_boots', 'hide_vest'],
  ['hide_vest', 'trail_boots', 'axe'],
  ['axe', 'pick', 'ranger_bag'],
  ['pick', 'ranger_bag', 'saddle'],
];
export interface BossReward {
  grade: Grade;
  coins: number;
  items: Array<{ id: string; qty: number }>;
  gear?: { id: string; g: Grade };
}

export function bossReward(seed: number, encounterId: string, index: number, tier: number, regionTier: number): BossReward {
  const t = clampTier(tier);
  const i = Math.max(0, Math.floor(Number(index)) || 0);
  const s = seed >>> 0;
  const grade = lootGrade(s, encounterId, i, t, regionTier, false);
  const bonus = LOOT_GRADE_BONUS[grade]!;
  const jitter = 0.9 + 0.2 * jobRoll(s, `lootcoin:${encounterId}`, i);
  const coins = Math.round((BOSS_COIN_BASE + BOSS_COIN_PER_TIER * t) * bonus * jitter);
  // materials: k different ids from the pool, starting at a rolled offset
  const pool = LOOT_POOLS[t]!;
  const k = t <= 1 ? 2 : 3;
  const off = Math.floor(jobRoll(s, `lootmat:${encounterId}`, i) * pool.length) % pool.length;
  const share = ((BOSS_MAT_BASE + BOSS_MAT_PER_TIER * t) * bonus) / k;
  const items: Array<{ id: string; qty: number }> = [];
  for (let j = 0; j < k; j++) {
    const id = pool[(off + j) % pool.length]!;
    items.push({ id, qty: Math.max(1, Math.round(share / (BASE[id] ?? 1))) });
  }
  const out: BossReward = { grade, coins, items };
  if (jobRoll(s, `lootgear:${encounterId}`, i) < BOSS_GEAR_CHANCE(t)) {
    const gp = BOSS_GEAR_POOLS[t]!;
    const id = gp[Math.floor(jobRoll(s, `lootgearid:${encounterId}`, i) * gp.length) % gp.length]!;
    out.gear = { id, g: grade };
  }
  return out;
}

/**
 * Pays one member: coins to their purse, materials as plain stacks, gear as a fresh durable uid row (full durability).
 * Toasts go to that member only (pid). Returns false when the member has no inventory (offline / unknown).
 */
export function grantBossReward(state: GameState, pid: string, r: BossReward, events: GameEvent[]): boolean {
  const active = pid === state.activeId;
  const sl = active ? null : state.slices?.[pid];
  const inv = active ? state.inventory : sl?.inventory;
  if (!inv) return false;
  if (r.coins > 0) {
    if (active) state.coins += r.coins;
    else sl!.coins = (sl!.coins ?? 0) + r.coins;
  }
  for (const it of r.items) addItem(inv, it.id as ItemId, it.qty);
  if (r.gear) inv.push({ id: r.gear.id as ItemId, qty: 1, g: r.gear.g, dur: itemMax(r.gear.id, r.gear.g), uid: mintUid(state), by: pid });
  events.push({ type: 'toast', key: 'toast.boss_reward', args: { coins: r.coins }, pid });
  for (const it of r.items) events.push({ type: 'toast', key: 'toast.rematch_reward', args: { item: it.id, qty: it.qty }, pid });
  if (r.gear) events.push({ type: 'toast', key: `toast.boss_gear_${r.gear.g}`, args: { item: r.gear.id }, pid });
  return true;
}
