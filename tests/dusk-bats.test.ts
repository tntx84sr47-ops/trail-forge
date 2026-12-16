import { describe, expect, it } from 'vitest';
import { BAT, batActivity, bats } from '../shared/combat/dusk-bats-model.ts';

describe('DUSK-BATS', () => {
  it('out most at dusk, some at night, a little at dawn, none by day or in rain', () => {
    expect(batActivity(0.5, false)).toBe(0);
    expect(batActivity(0.35, false)).toBe(0);
    expect(batActivity(0.785, false)).toBe(1);
    expect(batActivity(0.95, false)).toBeCloseTo(0.3, 5);
    expect(batActivity(0.205, false)).toBeGreaterThanOrEqual(0.3);
    expect(batActivity(0.205, false)).toBeLessThan(batActivity(0.785, false));
    expect(batActivity(0.785, true)).toBe(0);
  });

  it('they hunt round their haunts, in the air, turning and beating their wings', () => {
    const haunts = [
      { x: 0, z: 0, y: 2, water: true },
      { x: 40, z: 0, y: 5, water: false },
      { x: 0, z: 40, y: 1, water: false },
      { x: 80, z: 80, y: 0, water: true },
      { x: -40, z: 0, y: 3, water: false },
      { x: -80, z: 9, y: 3, water: true },
    ];
    expect(bats(haunts, 0, 3, [])).toHaveLength(0);
    expect(bats(haunts, 1, 3, [])).toHaveLength(BAT.max);
    expect(bats(haunts, 0.3, 3, [])).toHaveLength(3);
    const yaws = new Set<number>();
    let flapUp = 0;
    for (let t = 0; t < 20; t += 0.37) {
      const b = bats(haunts, 1, t, []);
      for (const q of b) {
        const h = haunts.reduce((a, c) => (Math.hypot(q.x - c.x, q.z - c.z) < Math.hypot(q.x - a.x, q.z - a.z) ? c : a));
        expect(Math.hypot(q.x - h.x, q.z - h.z)).toBeLessThan(15);
        expect(q.y - h.y).toBeGreaterThan(BAT.minH - 1.4);
        expect(q.y - h.y).toBeLessThan(BAT.maxH + 0.5);
        expect(Math.abs(q.bank)).toBeLessThanOrEqual(0.9);
        expect(Math.abs(q.flap)).toBeLessThanOrEqual(1);
        if (q.flap > 0) flapUp++;
      }
      yaws.add(Math.round(b[0].yaw * 4));
    }
    expect(yaws.size).toBeGreaterThan(8); // it keeps turning
    expect(flapUp).toBeGreaterThan(50);
    // stable: the same haunts give the same bats whatever else is in the list after them
    const a = bats(haunts.slice(0, 2), 0.4, 5, []);
    const b = bats(haunts, 0.4, 5, []);
    expect(a[0].x).toBeCloseTo(b[0].x, 9);
  });
});
