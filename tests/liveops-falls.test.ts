/**
 * GFX-FALLS F1 (client/src/render/falls-model.ts + riverbanks-env.ts, no three import): white water lies only on steep
 * reaches (never on the calm lake outflow), off bridges, roads and keep circles; falls are real drops (≥ FALLS.fallDrop
 * within FALLS.fallRun m), spaced FALLS.fallGap apart, a handful per world; everything deterministic per seed.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FALLS, SPRAY, fallRocks, falls, fallsOn, pointGrades, sprayPuffs, whiteReaches, whiteness } from '../client/src/render/falls-model.ts';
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

  it('F2: wet rocks line both sides of each fall, mossier toward the spray; taller falls throw more spray', () => {
    const f = falls(env(1));
    for (const a of f) {
      const rocks = fallRocks(a);
      expect(rocks.filter((r) => r.lip).length).toBe(2);
      expect(rocks.length).toBeGreaterThanOrEqual(2 * (SPRAY.rocksBase + 1));
      expect(rocks.length).toBeLessThanOrEqual(2 * (SPRAY.rocksMax + 1));
      const tx = Math.sin(a.flow), tz = Math.cos(a.flow);
      for (const r of rocks) {
        // beside the water, not in the middle of the fall: across-distance from the fall line
        const across = Math.abs((r.x - a.x) * tz - (r.z - a.z) * tx);
        expect(across).toBeGreaterThanOrEqual(a.width / 2);
        expect(r.level).toBeLessThanOrEqual(a.top + 1e-6);
        expect(r.level).toBeGreaterThanOrEqual(a.foot - 1e-6);
        expect(r.moss).toBeGreaterThanOrEqual(0);
        expect(r.moss).toBeLessThanOrEqual(1);
      }
      const side = rocks.filter((r) => !r.lip);
      const lip = rocks.filter((r) => r.lip);
      expect(Math.max(...side.map((r) => r.moss))).toBeGreaterThan(Math.max(...lip.map((r) => r.moss)));
      expect(fallRocks(a)).toEqual(rocks);
      expect(sprayPuffs(a)).toBeGreaterThanOrEqual(SPRAY.puffBase);
      expect(sprayPuffs(a)).toBeLessThanOrEqual(SPRAY.puffMax);
    }
    const small = { ...f[0]!, drop: 2.2 }, big = { ...f[0]!, drop: 9 };
    expect(sprayPuffs(big)).toBeGreaterThan(sprayPuffs(small));
    expect(fallRocks(big).length).toBeGreaterThan(fallRocks(small).length);
  });
});
