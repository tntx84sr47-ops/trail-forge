import { describe, it, expect } from 'vitest';
import { carryCapacity, bagCarryKg, loadSpeedMul, loadState, inventoryWeight } from '../shared/weight';

describe('T-28 carry weight', () => {
  it('capacity only grows with level, bag tier and grade', () => {
    for (let l = 1; l < 300; l++) expect(carryCapacity(l + 1)).toBeGreaterThan(carryCapacity(l));
    expect(bagCarryKg(2)).toBeGreaterThan(bagCarryKg(1));
    expect(bagCarryKg(1, 1.22)).toBeGreaterThan(bagCarryKg(1, 1));
  });
  it('speed falls monotonically with load and respects floors', () => {
    let prev = 2;
    for (let f = 0; f <= 3; f += 0.05) {
      const m = loadSpeedMul(f * 50, 50, true);
      expect(m).toBeLessThanOrEqual(prev + 1e-9);
      expect(m).toBeGreaterThanOrEqual(0.75); // E1 Family floor
      prev = m;
    }
    expect(loadSpeedMul(10, 50)).toBe(1);
    expect(loadSpeedMul(500, 50, false)).toBeGreaterThanOrEqual(0.55);
  });
  it('state and weight sum', () => {
    expect(loadState(10, 50)).toBe('light');
    expect(loadState(60, 50)).toBe('over');
    expect(inventoryWeight([{ id: 'wood', qty: 10 }])).toBeCloseTo(8); // E1: wood 0.8 kg
  });
});
