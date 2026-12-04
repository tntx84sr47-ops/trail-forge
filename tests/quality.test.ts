import { describe, it, expect } from 'vitest';
import { maxDurability as md, statMult, craftDistribution, cumulative, masteryScore, rollGrade, jobRoll, repairQuote, applyWear, wearState, maxDurability } from '../shared/quality';

describe('T-18 quality model', () => {
  it('max mastery = exactly 75% legendary, sums to 100', () => {
    const d = craftDistribution(1);
    expect(d[4]).toBe(75);
    expect(d.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('full mastery inputs give s=1; worn station lowers it', () => {
    const full = { profession: 1, station: 1, materials: 1, level: 1, condition: 1 };
    expect(masteryScore(full)).toBe(1);
    expect(masteryScore({ ...full, condition: 0.5 })).toBeLessThan(1);
    expect(masteryScore({ ...full, condition: 0 })).toBe(0);
  });
  it('missing dimension renormalises (not free max, not free min)', () => {
    expect(masteryScore({ profession: 1, station: 1, level: 1 })).toBeCloseTo(1, 10);
    expect(masteryScore({ profession: 0, station: 0, level: 0 })).toBe(0);
  });
  it('every s: sums to 100, cumulative monotone, legendary monotone up', () => {
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const d = craftDistribution(i / 100);
      expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
      const c = cumulative(d);
      for (let g = 1; g < 5; g++) expect(c[g]!).toBeLessThanOrEqual(c[g - 1]! + 1e-9);
      expect(d[4]!).toBeGreaterThanOrEqual(prev);
      prev = d[4]!;
    }
  });
  it('cap folds probability down, never loses it', () => {
    const d = craftDistribution(1, 2);
    expect(d[3] + d[4]).toBe(0);
    expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
  });
  it('deterministic roll: same job -> same grade; frequency matches 75%', () => {
    const d = craftDistribution(1);
    expect(rollGrade(d, jobRoll(1, 'j1', 0))).toBe(rollGrade(d, jobRoll(1, 'j1', 0)));
    let n = 0;
    for (let i = 0; i < 20000; i++) if (rollGrade(d, jobRoll(7, `job${i}`, 0)) === 4) n++;
    expect(n / 20000).toBeGreaterThan(0.73);
    expect(n / 20000).toBeLessThan(0.77);
    expect(rollGrade(craftDistribution(0), 0.999)).toBeLessThan(4);
  });
  it('wear/repair: family never breaks, broken is repairable, max never shrinks', () => {
    expect(applyWear(3, 10, true)).toBe(0); // B1: reaches 0 (broken, kept, repairable) in every mode
    expect(applyWear(3, 10, false)).toBe(0);
    expect(wearState(0, 100)).toBe('broken');
    expect(wearState(20, 100)).toBe('warn25');
    expect(wearState(8, 100)).toBe('warn10');
    const max = maxDurability(100, 4);
    expect(max).toBe(175);
    const field = repairQuote(0, max, 4, 10, false);
    const shop = repairQuote(0, max, 4, 10, true);
    expect(field.restore).toBeGreaterThan(0);
    expect(shop.restore).toBe(max);
    expect(repairQuote(max, max, 4, 10, true).cost).toBe(0);
  });
  it('durability and stats grow with tier and grade (never shrink)', () => {
    for (let tier = 1; tier < 6; tier++) for (let g = 0; g < 4; g++) {
      expect(md(100, (g + 1) as 1, tier)).toBeGreaterThan(md(100, g as 0, tier));
      expect(md(100, g as 0, tier + 1)).toBeGreaterThan(md(100, g as 0, tier));
      expect(statMult((g + 1) as 1, tier)).toBeGreaterThan(statMult(g as 0, tier));
      expect(statMult(g as 0, tier + 1)).toBeGreaterThan(statMult(g as 0, tier));
    }
  });
});

import { addItem, addGraded, itemQty } from '../shared/inventory';
describe('T-18 inventory rows', () => {
  it('plain ops never touch graded/durable rows', () => {
    const inv: { id: any; qty: number; g?: any; dur?: number }[] = [];
    addItem(inv, 'wood', 5);
    addGraded(inv, 'wood', 2);
    addGraded(inv, 'axe' as any, 4, 120);
    addGraded(inv, 'axe' as any, 4, 120);
    addItem(inv, 'wood', 1);
    expect(itemQty(inv, 'wood')).toBe(6);
    expect(inv.filter((r) => r.id === 'axe').length).toBe(2);
    expect(inv.find((r) => r.g === 2)!.qty).toBe(1);
  });
});
