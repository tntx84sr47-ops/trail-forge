import { describe, expect, it } from 'vitest';
import { FROG, MOTH, frogShine, frogSpots, moths, mothsFor, quietAt } from '../shared/combat/night-life-model.ts';

describe('NIGHT-LIFE', () => {
  const camp = { x: 0, z: 0, r: 9 };
  const fire = { x: 30, z: 0, r: 8 };
  const hand = { x: 10, z: 10, r: 4.5, hand: true };

  it('moths circle the lights at night, close round each light, none by day or in rain', () => {
    expect(moths([camp, fire, hand], 0, false, 1, [])).toHaveLength(0);
    expect(moths([camp, fire, hand], 1, true, 1, [])).toHaveLength(0);
    const m = moths([camp, fire, hand], 1, false, 1, []);
    expect(m).toHaveLength(mothsFor(camp) + mothsFor(fire) + mothsFor(hand));
    expect(mothsFor(hand)).toBe(2);
    expect(mothsFor({ x: 0, z: 0, r: 16 })).toBe(6);
    for (const q of m) {
      const near = Math.min(...[camp, fire, hand].map((L) => Math.hypot(q.x - L.x, q.z - L.z)));
      expect(near).toBeLessThan(2.4);
      expect(q.h).toBeGreaterThan(0.4);
      expect(q.h).toBeLessThan(3.7);
      expect(q.a).toBeGreaterThan(0);
    }
    // they move, and keep to their own light whatever the list order
    const m2 = moths([camp, fire, hand], 1, false, 1.5, []);
    expect(m2[0].x).not.toBe(m[0].x);
    const swapped = moths([fire, camp], 1, false, 1, []);
    expect(swapped[0].x).toBeCloseTo(m[mothsFor(camp)].x, 6);
    // capped
    const many = Array.from({ length: 30 }, (_, i) => ({ x: i * 20, z: 0, r: 16 }));
    expect(moths(many, 1, false, 2, []).length).toBe(MOTH.max);
  });

  it('frogs sit only at the water edge near the hero, nearest first, capped', () => {
    const water = 2;
    // a shore along x = 0: land rises to +x, water deepens to -x (1 m per 10 m)
    const h = (x: number) => water + x * 0.1;
    const s = frogSpots(0, 0, water, (x) => h(x));
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(FROG.max);
    for (const f of s) {
      expect(h(f.x)).toBeGreaterThanOrEqual(water - FROG.below);
      expect(h(f.x)).toBeLessThanOrEqual(water + FROG.above);
      expect(Math.hypot(f.x, f.z)).toBeLessThanOrEqual(FROG.reach);
    }
    for (let i = 1; i < s.length; i++) expect(Math.hypot(s[i].x, s[i].z)).toBeGreaterThanOrEqual(Math.hypot(s[i - 1].x, s[i - 1].z) - 1e-9);
    expect(frogSpots(0, 0, water, () => water + 5)).toHaveLength(0); // dry hill
    // stable keys as the hero steps
    const a = new Set(s.map((f) => f.key));
    expect(frogSpots(0.5, 0, water, (x) => h(x)).filter((f) => a.has(f.key)).length).toBeGreaterThan(0);
  });

  it('frog eyes shine near at night only; no spider sparkles in camp or village light', () => {
    expect(frogShine(5, 1)).toBeGreaterThan(0.5);
    expect(frogShine(5, 0)).toBe(0);
    expect(frogShine(FROG.reach + 1, 1)).toBe(0);
    expect(frogShine(14, 1)).toBeLessThan(frogShine(5, 1));
    expect(quietAt([camp], 3, 3)).toBe(true);
    expect(quietAt([camp], 20, 0)).toBe(false);
    expect(quietAt([hand], 10, 10)).toBe(false); // the hero's own lantern is not a camp
  });
});
