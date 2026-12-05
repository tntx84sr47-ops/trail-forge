/**
 * ITEMS I11: encounter loot grade for COMBAT K10 (rematch rewards). Ceiling Masterwork unless curated; odds rise with the
 * encounter and region tier but stay below a master crafter's; deterministic per (seed, encounter, index) so a reload can
 * not reroll; the rematch reward is a small amount of one plain material, never coins or gear.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { craftDistribution } from '../shared/quality.ts';
import { LOOT_CAP, LOOT_POOLS, lootDistribution, lootGrade, rematchMaterials } from '../shared/loot.ts';

const ITEMS = (JSON.parse(readFileSync('data/items.json', 'utf8')) as { items: Record<string, { quality?: unknown; gear?: unknown }> }).items;
const BASE = (JSON.parse(readFileSync('data/economy.json', 'utf8')) as { baseValue: Record<string, number> }).baseValue;

describe('I11 lootGrade', () => {
  it('odds sum to 100, never Legendary unless curated, and rise with tier and region', () => {
    for (let t = 0; t <= 4; t++)
      for (let r = 0; r <= 4; r++) {
        const d = lootDistribution(t, r);
        expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
        expect(d[4]).toBe(0);
        expect(lootDistribution(t, r, true).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
      }
    const hi = (t: number, r: number) => lootDistribution(t, r)[3] + lootDistribution(t, r)[2];
    expect(hi(4, 4)).toBeGreaterThan(hi(2, 2));
    expect(hi(2, 2)).toBeGreaterThan(hi(0, 0));
    // the top encounter is still well below a full-mastery crafter (75 % Legendary)
    expect(lootDistribution(4, 4, true)[4]).toBeLessThan(craftDistribution(1)[4] / 2);
  });
  it('rolls: a rematch never exceeds Masterwork; curated may reach Legendary; the same index always gives the same grade', () => {
    let max = 0;
    let leg = 0;
    for (let i = 0; i < 2000; i++) {
      max = Math.max(max, lootGrade(7, 'boss_il', i, 4, 4));
      if (lootGrade(7, 'boss_il', i, 4, 4, true) === 4) leg++;
      expect(lootGrade(7, 'boss_il', i, 3, 2)).toBe(lootGrade(7, 'boss_il', i, 3, 2));
    }
    expect(max).toBe(LOOT_CAP);
    expect(leg).toBeGreaterThan(0);
    // another world or another boss rolls independently
    const a = Array.from({ length: 50 }, (_, i) => lootGrade(1, 'boss_il', i, 4, 4)).join('');
    expect(Array.from({ length: 50 }, (_, i) => lootGrade(2, 'boss_il', i, 4, 4)).join('')).not.toBe(a);
    expect(Array.from({ length: 50 }, (_, i) => lootGrade(1, 'boss_x', i, 4, 4)).join('')).not.toBe(a);
    // junk inputs clamp instead of throwing
    expect([0, 1, 2, 3]).toContain(lootGrade(1, 'b', Number.NaN, 99, -5));
  });
});

describe('I11 rematch materials', () => {
  it('one plain material from the tier pool, never coins / gear / graded items; value stays small', () => {
    for (const pool of LOOT_POOLS) for (const id of pool) {
      expect(ITEMS[id], id).toBeDefined();
      expect(ITEMS[id]!.quality, id).toBeUndefined();
      expect(ITEMS[id]!.gear, id).toBeUndefined();
      expect(BASE[id], id).toBeGreaterThan(0);
    }
    let worst = 0;
    for (let t = 0; t <= 4; t++)
      for (let i = 0; i < 300; i++) {
        const r = rematchMaterials(11, 'boss_il', i, t, 4);
        expect(r.items.length).toBe(1);
        const it0 = r.items[0]!;
        expect(LOOT_POOLS[t]).toContain(it0.id);
        expect(Number.isInteger(it0.qty) && it0.qty >= 1).toBe(true);
        worst = Math.max(worst, it0.qty * BASE[it0.id]!);
        expect(rematchMaterials(11, 'boss_il', i, t, 4)).toEqual(r);
      }
    expect(worst).toBeLessThanOrEqual(20);
  });
});
