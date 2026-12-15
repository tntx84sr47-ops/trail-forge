/**
 * GFX-FALLS F1 (client/src/render/falls-model.ts + riverbanks-env.ts, no three import): white water lies only on steep
 * reaches (never on the calm lake outflow), off bridges, roads and keep circles; falls are real drops (≥ FALLS.fallDrop
 * within FALLS.fallRun m), spaced FALLS.fallGap apart, a handful per world; everything deterministic per seed.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FALLS, falls, fallsOn, pointGrades, whiteReaches, whiteness } from '../client/src/render/falls-model.ts';
import { bankEnv } from '../client/src/render/riverbanks-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return bankEnv(g.state)!;
}

describe('GFX-FALLS F1: white water and falls', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: white water only on steep reaches, clear of bridges, roads and keep circles`, () => {
      const e = env(seed);
      const reaches = whiteReaches(e);
      expect(reaches.length).toBeGreaterThan(3);
      const metres = reaches.reduce((a, r) => a + r.pts[r.pts.length - 1]!.s - r.pts[0]!.s, 0);
      expect(metres).toBeGreaterThan(400);
      expect(reaches.some((r) => r.river === 'lake_outflow')).toBe(false);
      for (const r of reaches) {
        const river = e.rivers.find((q) => q.id === r.river)!;
        const g = pointGrades(river);
        for (const p of r.pts) {
          if (p.g > 0) expect(p.g).toBeGreaterThanOrEqual(FALLS.wwStart);
          const i = river.pts.findIndex((q) => q.s === p.s);
          expect(Math.max(g[i]!, g[i - 1] ?? 0, g[i + 1] ?? 0)).toBeGreaterThanOrEqual(FALLS.wwStart);
          expect(e.road(p.x, p.z)).toBe(false);
          for (const b of e.bridges) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(FALLS.bridgeClear);
          for (const k of e.keep) expect(Math.hypot(k.x - p.x, k.z - p.z)).toBeGreaterThan(k.r);
          expect(Math.hypot(p.nx, p.nz)).toBeCloseTo(1, 5);
        }
      }
    });

    it(`seed ${seed}: falls are real drops, spaced apart, a handful per world, deterministic`, () => {
      const e = env(seed);
      const f = falls(e);
      expect(f.length).toBeGreaterThanOrEqual(3);
      expect(f.length).toBeLessThanOrEqual(FALLS.fallMax * e.rivers.length);
      for (const a of f) {
        expect(a.drop).toBeGreaterThanOrEqual(FALLS.fallDrop);
        expect(a.top - a.foot).toBeCloseTo(a.drop, 5);
        expect(Math.hypot(a.fx - a.x, a.fz - a.z)).toBeLessThanOrEqual(FALLS.fallRun + 1);
        expect(e.road(a.x, a.z) || e.road(a.fx, a.fz)).toBe(false);
        for (const b of f) if (b !== a && b.river === a.river) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(FALLS.fallGap);
      }
      expect(f.some((a) => a.river === 'lake_outflow')).toBe(false);
      expect(falls(env(seed))).toEqual(f);
      expect(whiteReaches(env(seed))).toEqual(whiteReaches(e));
    });
  }

  it('whiteness rises with the gradient; ?falls=0 turns it off', () => {
    expect(whiteness(0)).toBe(0);
    expect(whiteness(FALLS.wwStart)).toBe(0);
    expect(whiteness(0.15)).toBeGreaterThan(0);
    expect(whiteness(0.2)).toBeGreaterThan(whiteness(0.1));
    expect(whiteness(2)).toBe(1);
    expect(fallsOn('')).toBe(true);
    expect(fallsOn('?falls=0')).toBe(false);
    expect(FALLS.reach.low).toBe(0);
  });
});
