/** CRAFT-2 stage 4: by-products and rare procs (shared/craft-bonus.ts). */
import { describe, it, expect } from 'vitest';
import { CRAFT_BONUS, CRAFT_BONUS_BATCH_CAP, craftBonusMul, rollCraftBonus } from '../shared/craft-bonus';
import { ITEMS, RECIPES } from '../shared/data';

describe('CRAFT-2 stage 4 bonuses', () => {
  it('only references real recipes and real items', () => {
    for (const [rid, rules] of Object.entries(CRAFT_BONUS)) {
      expect(RECIPES.some((r) => r.id === rid), rid).toBe(true);
      for (const rule of rules) {
        expect((ITEMS as Record<string, unknown>)[rule.item], `${rid} -> ${rule.item}`).toBeTruthy();
        expect(rule.chance).toBeGreaterThan(0);
        expect(rule.chance).toBeLessThanOrEqual(0.5);
      }
    }
  });
  it('is deterministic for the same inputs and varies with the clock', () => {
    const a = rollCraftBonus('craft_plank', 50, 5, 123, 77.5);
    expect(rollCraftBonus('craft_plank', 50, 5, 123, 77.5)).toEqual(a);
    const seen = new Set<string>();
    for (let t = 0; t < 40; t++) seen.add(JSON.stringify(rollCraftBonus('craft_plank', 10, 5, 123, t)));
    expect(seen.size).toBeGreaterThan(1);
  });
  it('gives nothing for recipes without rules or zero units, never more than the batch cap', () => {
    expect(rollCraftBonus('craft_axe', 5, 10, 1, 1)).toEqual([]);
    expect(rollCraftBonus('craft_plank', 0, 10, 1, 1)).toEqual([]);
    for (let t = 0; t < 200; t++) for (const b of rollCraftBonus('craft_plank', 100, 60, 9, t)) expect(b.qty).toBeLessThanOrEqual(CRAFT_BONUS_BATCH_CAP);
  });
  it('rate over many batches is near the table chance and grows with level', () => {
    const rate = (level: number) => {
      let units = 0;
      const N = 4000;
      for (let t = 0; t < N; t++) units += rollCraftBonus('craft_ingot', 1, level, 42, t).reduce((s, b) => s + b.qty, 0);
      return units / N;
    };
    const lo = rate(1);
    const hi = rate(80);
    expect(lo).toBeGreaterThan(0.15 * 0.7);
    expect(lo).toBeLessThan(0.15 * 1.3);
    expect(hi).toBeGreaterThan(lo);
    expect(craftBonusMul(1)).toBe(1);
    expect(craftBonusMul(80)).toBeLessThan(1.6);
  });
  it('kinds: cooking is a proc of its own output, materials leave by-products', () => {
    expect(CRAFT_BONUS.craft_bread![0]).toMatchObject({ kind: 'proc', item: 'bread' });
    expect(CRAFT_BONUS.craft_plank![0]!.kind).toBe('byproduct');
  });
});
