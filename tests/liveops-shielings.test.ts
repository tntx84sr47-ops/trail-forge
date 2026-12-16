/**
 * GFX-SHIELINGS S1 (client/src/render/shielings-model.ts, no three import): one shieling per village where the hill
 * allows, up the hill a long walk out and higher than the village, below the snow, on gentle even good ground clear of
 * the camp, the keep circles, the villages, the circles to avoid and each other; its door looks down the slope; its pen's
 * wall leaves a gap on the door's side; deterministic per world; ?shielings=0 turns it off.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { SHIELING, SITE_PARTS, penPieces, shielings, shielingsOn } from '../client/src/render/shielings-model.ts';
import { partAt } from '../client/src/render/woodcraft-model.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-SHIELINGS', () => {
  it('S1: shielings up the hill from the villages, on gentle good ground below the snow', () => {
    for (const seed of [1, 42, 777]) {
      const { e, seed: s2 } = env(seed);
      const ss = shielings(e, s2);
      expect(ss.length).toBeGreaterThanOrEqual(2);
      expect(ss.length).toBeLessThanOrEqual(e.villages.length);
      for (const s of ss) {
        const v = e.villages.find((w) => w.id === s.village)!;
        const d = Math.hypot(s.x - v.x, s.z - v.z);
        expect(d).toBeGreaterThanOrEqual(v.r + SHIELING.dMin - 0.01);
        expect(d).toBeLessThanOrEqual(v.r + SHIELING.dMax + 0.01);
        expect(s.y).toBeLessThanOrEqual(SHIELING.maxY);
        expect(s.y).toBeGreaterThanOrEqual(e.height(v.x, v.z) + SHIELING.above);
        expect(Math.hypot(s.x - e.camp.x, s.z - e.camp.z)).toBeGreaterThanOrEqual(SHIELING.campClear);
        for (const k of e.keep ?? []) expect(Math.hypot(k.x - s.x, k.z - s.z)).toBeGreaterThan(k.r);
        for (const w of e.villages) expect(Math.hypot(w.x - s.x, w.z - s.z)).toBeGreaterThan(w.r + 50);
        let lo = Infinity, hi = -Infinity;
        SITE_PARTS.forEach(([lx, lz], n) => {
          const p = partAt(s, lx, lz);
          expect(e.ok(p.x, p.z)).toBe(true);
          if (n < 5) { lo = Math.min(lo, e.height(p.x, p.z)); hi = Math.max(hi, e.height(p.x, p.z)); }
        });
        // even ground under the hut
        expect(hi - lo).toBeLessThanOrEqual(SHIELING.relief + 0.01);
        // the door (+z) looks down the slope: the ground in front is not higher than behind
        const f = partAt(s, 0, 6), b = partAt(s, 0, -6);
        expect(e.height(f.x, f.z)).toBeLessThanOrEqual(e.height(b.x, b.z) + 0.3);
        for (const o of ss) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThanOrEqual(SHIELING.gap);
      }
      expect(shielings(e, s2)).toEqual(ss);
    }
  });

  it('S1: the circles to avoid are kept clear', () => {
    const { e, seed } = env(42);
    const ss = shielings(e, seed);
    const avoid = ss.map((s) => ({ x: s.x, z: s.z, r: 20 }));
    for (const s of shielings(e, seed, undefined, avoid)) for (const a of avoid) expect(Math.hypot(a.x - s.x, a.z - s.z)).toBeGreaterThanOrEqual(a.r + 12 - 0.01);
  });

  it('S1: the pen is a ring of wall pieces with its gap on the door side', () => {
    const s = { village: 'v', x: 10, z: -20, yaw: 0.7, y: 90, tint: 0.3 };
    const ps = penPieces(s);
    expect(ps.length).toBeGreaterThan(6);
    const c = partAt(s, SHIELING.pen.x, SHIELING.pen.z), gap = partAt(s, SHIELING.pen.x, SHIELING.pen.z + SHIELING.pen.r);
    for (const p of ps) {
      expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeCloseTo(SHIELING.pen.r, 5);
      expect(Math.hypot(p.x - gap.x, p.z - gap.z)).toBeGreaterThan(SHIELING.pen.gap / 2);
    }
  });

  it('off with ?shielings=0', () => {
    expect(shielingsOn('')).toBe(true);
    expect(shielingsOn('?shielings=0')).toBe(false);
  });
});
