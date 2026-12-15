/**
 * WORLD W103 RAIN-PUDDLES — the pure model (client/src/render/world2/puddles-model.ts): puddles lie ON the v2 roads in
 * low flat spots (never on bridges, boardwalks, steps, sand or in water), the same every time for a seed, spaced; the
 * ground wets in ~90 s of rain (40 s in a storm) and dries in 5 min; deep hollows fill first and dry last.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { waterAt } from '../shared/world/water.ts';
import { PUDDLE, puddleFill, puddleSites, puddleSize, wetnessStep } from '../client/src/render/world2/puddles-model.ts';

describe('W103 rain puddles', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: puddles on the road surface, in hollows, spaced, none on bridges / sand / water`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const s = puddleSites(c);
      expect(s.length).toBeGreaterThan(120);
      expect(s.length).toBeLessThan(400);
      const w = c.world2!;
      for (const p of s) {
        const hit = w.roadAt(p.x, p.z)!;
        expect(hit).toBeTruthy();
        expect(hit.d).toBeLessThanOrEqual(hit.road.halfWidth + 0.01);
        expect(['bridge', 'bridge_or_ferry', 'boardwalk', 'stone_steps', 'sand']).not.toContain(hit.road.surface);
        expect(waterAt(c, p.x, p.z, 1.3).kind).toBe('dry');
        expect(p.t).toBeGreaterThanOrEqual(0.02);
        expect(p.t).toBeLessThanOrEqual(0.6);
        expect(p.ra).toBeGreaterThanOrEqual(p.rc * 0.99);
      }
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) expect(Math.hypot(s[i]!.x - s[j]!.x, s[i]!.z - s[j]!.z)).toBeGreaterThanOrEqual(PUDDLE.spacingM - 1e-6);
      // the same puddles for the same world (fresh context)
      const again = puddleSites(createHeightContext(seed, 'moontrail', 2));
      expect(again.map((p) => [p.x, p.z])).toEqual(s.map((p) => [p.x, p.z]));
    });
  }

  it('v1 worlds have no road puddles', () => {
    expect(puddleSites(createHeightContext(1, 'moontrail', 1))).toEqual([]);
  });

  it('the ground wets in the rain (faster in a storm) and dries over minutes', () => {
    const run = (wx: string, sec: number, w0 = 0) => { let w = w0; for (let t = 0; t < sec; t += 0.5) w = wetnessStep(w, wx, 0.5); return w; };
    expect(run('rain', 45)).toBeCloseTo(0.5, 1);
    expect(run('rain', 95)).toBe(1);
    expect(run('storm', 41)).toBe(1);
    expect(run('fog', 60, 1)).toBeCloseTo(0.8, 1);
    expect(run('clear', 150, 1)).toBeCloseTo(0.5, 1);
    expect(run('clear', 310, 1)).toBe(0);
  });

  it('deep hollows fill first and dry last; the area grows with the water', () => {
    expect(puddleFill(0.1, 0.2)).toBeGreaterThan(puddleFill(0.4, 0.5) - 1e-9);
    expect(puddleFill(0.1, 0.3)).toBeGreaterThan(0);
    expect(puddleFill(0.4, 0.3)).toBe(0);
    expect(puddleFill(0.1, 1)).toBe(1);
    const p = { x: 0, z: 0, y: 0, ra: 1.2, rc: 0.6, yaw: 0, t: 0.1 };
    const half = puddleSize(p, 0.25), full = puddleSize(p, 1);
    expect(half.a).toBeCloseTo(0.6);
    expect(full.a * full.c).toBeCloseTo(4 * half.a * half.c);
  });
});
