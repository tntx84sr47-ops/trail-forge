import { describe, it, expect } from 'vitest';
import { StableBudget, nearestKeep } from '../client/src/actors/npc-budget.ts';

describe('LEAD: villagers do not flicker', () => {
  it('a one-second dip of the draw-call budget does not hide anyone', () => {
    const b = new StableBudget(4, 2.5);
    expect(b.step(8, 0.016)).toBe(8);
    for (let i = 0; i < 60; i++) expect(b.step(5, 0.016)).toBe(8); // ~1 s of pressure
    for (let i = 0; i < 60; i++) expect(b.step(8, 0.016)).toBe(8); // and it passes
  });
  it('lasting pressure lowers the count, lasting room raises it one at a time', () => {
    const b = new StableBudget(4, 2.5);
    b.step(8, 0.1);
    let v = 8;
    for (let i = 0; i < 50; i++) v = b.step(5, 0.1); // 5 s
    expect(v).toBe(5);
    const seen: number[] = [];
    for (let i = 0; i < 120; i++) seen.push(b.step(8, 0.1)); // 12 s
    expect(seen[seen.length - 1]).toBe(8);
    for (let i = 1; i < seen.length; i++) expect(seen[i] - seen[i - 1]).toBeLessThanOrEqual(1);
  });
  it('count changes at most once per few seconds under a noisy target', () => {
    const b = new StableBudget(4, 2.5);
    let changes = 0, last = b.step(6, 0.05);
    for (let i = 0; i < 1200; i++) { // 60 s of target flipping between 4 and 8 every 0.5 s
      const v = b.step(Math.floor(i / 10) % 2 ? 4 : 8, 0.05);
      if (v !== last) changes++;
      last = v;
    }
    expect(changes).toBeLessThan(3);
  });
  it('the farthest villagers are the ones that go', () => {
    const items = [{ x: 30, z: 0 }, { x: 2, z: 0 }, { x: 10, z: 0 }, { x: 5, z: 0 }];
    expect([...nearestKeep(items, 0, 0, 2)].sort()).toEqual([1, 3]);
    expect(nearestKeep(items, 0, 0, 0).size).toBe(0);
    expect(nearestKeep(items, 0, 0, 9).size).toBe(4);
  });
});
