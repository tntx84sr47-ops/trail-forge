/**
 * ITEMS E1 (owner ECONOMY-2 "generous carry"): capacity points, bag, unit weights audit, no slowdown until 100 %, Family floor,
 * starting kit fits, excess legacy cargo is kept (never deleted, only slower).
 */
import { describe, it, expect } from 'vitest';
import { createGame, serializeState, deserializeSave, applySaveBlob } from '../shared/index.ts';
import { CARRY_POINTS, WEIGHT_TABLE, bagCarryKg, carryCapacity, loadSpeedMul, playerLoad } from '../shared/weight.ts';
import { GRADE_EFFECT } from '../shared/quality.ts';
import itemsJson from '../data/items.json';

describe('E1 carry capacity (owner points)', () => {
  it('exact at L1/5/15/30/60/100/150, strictly increasing, continuous past 150, bounded', () => {
    expect(CARRY_POINTS.map(([l, kg]) => [l, carryCapacity(l)])).toEqual([[1, 150], [5, 165], [15, 195], [30, 240], [60, 320], [100, 410], [150, 500]]);
    for (let l = 1; l < 400; l++) expect(carryCapacity(l + 1)).toBeGreaterThan(carryCapacity(l));
    expect(carryCapacity(151) - carryCapacity(150)).toBeLessThan(1.5);
    expect(carryCapacity(1e9)).toBeLessThan(650.01);
  });
  it('top bag (tier 5, Legendary) adds 300 × 1.22: 866 kg total at L150', () => {
    expect(bagCarryKg(5, GRADE_EFFECT[4]!)).toBeCloseTo(366, 6);
    expect(carryCapacity(150, bagCarryKg(5, GRADE_EFFECT[4]!))).toBeCloseTo(866, 6);
    expect(bagCarryKg(1)).toBe(60);
  });
});

describe('E1 weights and speed', () => {
  it('owner unit weights; every item id has an explicit weight', () => {
    expect([WEIGHT_TABLE.wood, WEIGHT_TABLE.stone, WEIGHT_TABLE.fiber, WEIGHT_TABLE.plank, WEIGHT_TABLE.ingot]).toEqual([0.8, 1, 0.1, 0.65, 1.2]);
    const ids = Object.keys((itemsJson as { items: Record<string, unknown> }).items);
    const missing = ids.filter((id) => !(id in WEIGHT_TABLE));
    expect(missing).toEqual([]);
  });
  it('no slowdown up to 100 %; Family floor .75; Classic/Hardcore floor .55', () => {
    expect(loadSpeedMul(100, 100)).toBe(1);
    expect(loadSpeedMul(99.9, 100, false)).toBe(1);
    expect(loadSpeedMul(130, 100, false)).toBeLessThan(1);
    expect(loadSpeedMul(1000, 100, true)).toBe(0.75);
    expect(loadSpeedMul(1000, 100, false)).toBe(0.55);
  });
  it('starting kit fits easily (light, full speed)', () => {
    const g = createGame({ seed: 3 });
    const l = playerLoad(g.state);
    expect(l.load).toBe('light');
    expect(l.speed).toBe(1);
    expect(l.kg / l.cap).toBeLessThan(0.4);
  });
  it('excess legacy cargo survives save/load untouched (slower, never deleted)', () => {
    const g = createGame({ seed: 3 });
    g.state.inventory.push({ id: 'brick', qty: 400 });
    const code = serializeState(g.state);
    const g2 = createGame({ seed: 3 });
    applySaveBlob(g2.state, deserializeSave(code)!);
    expect(g2.state.inventory.find((r) => r.id === 'brick')?.qty).toBe(400);
    const l = playerLoad(g2.state);
    expect(l.load).toBe('over');
    expect(l.speed).toBeGreaterThanOrEqual(0.55);
  });
});
