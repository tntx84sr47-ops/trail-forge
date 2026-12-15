/**
 * GFX-CRAGS C1–C2 (client/src/render/crags-model.ts + crags-env.ts, no three import): rock outcrops break out where the v2
 * Moontrail slope is steep, mostly on the Ridge; none on gentle ground, near the camp, on roads, rivers, villages, the
 * lake bowl, keep circles or gatherable nodes; slabs sit half-sunk (no floating edge) and lean with the slope; the same
 * world gives the same rocks. C2: each crag's scree lies downhill of it, within the run, bigger stones farther down.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { CRAGS, ERRATIC, SCREE, cellCrags, cellErratics, cellsAround, cragsOn, rockChance, slopeAt } from '../client/src/render/crags-model.ts';
import { cragEnv } from '../client/src/render/crags-env.ts';
import { regionAt } from '../shared/world2-spawn.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: cragEnv(g.state)!, st: g.state };
}

describe('GFX-CRAGS C1: rock outcrops on the steep v2 slopes', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: crags on steep ground, mostly on the Ridge, clear of everything`, () => {
      const { e, st } = env(seed);
      const all = cellsAround(-600, -500, 420).flatMap(([cx, cz]) => cellCrags(e, seed, cx, cz));
      expect(all.length).toBeGreaterThan(120);
      expect(all.filter((o) => regionAt(o.x, o.z) === 'ridge').length / all.length).toBeGreaterThan(0.8);
      for (const o of all) {
        expect(o.slope).toBeGreaterThanOrEqual(CRAGS.slopeMin);
        expect(slopeAt(e, o.x, o.z).deg).toBeCloseTo(o.slope, 6);
        expect(e.ok(o.x, o.z)).toBe(true);
        expect(Math.hypot(o.x - e.camp.x, o.z - e.camp.z)).toBeGreaterThanOrEqual(CRAGS.campClear);
        let gapK = Infinity, gapN = Infinity;
        for (const k of e.keep) gapK = Math.min(gapK, Math.hypot(k.x - o.x, k.z - o.z) - k.r - o.r);
        for (const n of st.resources) gapN = Math.min(gapN, Math.hypot(n.x - o.x, n.z - o.z) - 2.5 - o.r);
        expect(gapK).toBeGreaterThanOrEqual(0);
        expect(gapN).toBeGreaterThanOrEqual(0);
        expect(o.slabs.length).toBeGreaterThanOrEqual(2);
        for (const s of o.slabs) {
          // half-sunk: the centre is below the lowest ground of its footprint, the top above it
          expect(s.y).toBeLessThan(e.height(s.x, s.z));
          expect(s.y + s.sy).toBeGreaterThan(e.height(s.x, s.z));
          expect(Math.hypot(s.x - o.x, s.z - o.z)).toBeLessThanOrEqual(o.r * 1.2);
        }
        // C2: the scree lies below the crag, within the run, on allowed ground, sunk a little
        for (const t of o.scree) {
          const d = (t.x - o.x) * o.dx + (t.z - o.z) * o.dz;
          expect(d).toBeGreaterThan(0);
          expect(d).toBeLessThanOrEqual(o.r * 0.7 + SCREE.run + 1e-9);
          expect(e.ok(t.x, t.z)).toBe(true);
          expect(t.s).toBeGreaterThanOrEqual(SCREE.sMin);
          expect(t.s).toBeLessThanOrEqual(SCREE.sMax);
          expect(t.y).toBeLessThan(e.height(t.x, t.z));
        }
        if (o.apron) expect((o.apron.x - o.x) * o.dx + (o.apron.z - o.z) * o.dz).toBeGreaterThan(0);
        // the main slab's z axis points downhill
        expect(Math.cos(o.slabs[0]!.yaw - Math.atan2(o.dx, o.dz))).toBeGreaterThan(0.9);
      }
      // talus sorts itself: the far half of the scree is bigger on average than the near half
      const pairs = all.flatMap((o) => o.scree.map((t) => ({ d: (t.x - o.x) * o.dx + (t.z - o.z) * o.dz - o.r * 0.7, s: t.s })));
      expect(pairs.length).toBeGreaterThan(all.length * 4);
      const mean = (xs: { s: number }[]) => xs.reduce((a, b) => a + b.s, 0) / xs.length;
      expect(mean(pairs.filter((p) => p.d > SCREE.run / 2))).toBeGreaterThan(mean(pairs.filter((p) => p.d <= SCREE.run / 2)));
      // within a cell, crags keep their gap
      for (const [cx, cz] of cellsAround(-600, -500, 200)) {
        const cs = cellCrags(e, seed, cx, cz);
        for (const a of cs) for (const b of cs) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(CRAGS.gap);
      }
      const e2 = env(seed).e;
      expect(cellsAround(-600, -500, 420).flatMap(([cx, cz]) => cellCrags(e2, seed, cx, cz))).toEqual(all);
    });
  }

  it('C3: erratics on gentle ground, most on the Ridge, some as boulder fields, clear of everything', () => {
    const { e, st } = env(42);
    const all: ReturnType<typeof cellErratics> = [];
    for (let cx = -42; cx < 42; cx++) for (let cz = -42; cz < 42; cz++) all.push(...cellErratics(e, 42, cx, cz));
    expect(all.length).toBeGreaterThan(30);
    const ridge = all.filter((o) => regionAt(o.x, o.z) === 'ridge').length;
    expect(ridge).toBeGreaterThan(all.filter((o) => regionAt(o.x, o.z) === 'forest').length);
    expect(all.filter((o) => o.slabs.length >= 4).length).toBeGreaterThan(2);
    for (const o of all) {
      expect(['ridge', 'wild', 'forest']).toContain(regionAt(o.x, o.z));
      expect(o.slope).toBeLessThan(ERRATIC.slopeMax);
      expect(o.scree).toEqual([]);
      for (const b of o.slabs) {
        expect(e.ok(b.x, b.z)).toBe(true);
        expect(b.tint).toBeGreaterThanOrEqual(0.55); // the rounded variant
        expect(b.y).toBeLessThan(e.height(b.x, b.z));
        let gap = Infinity;
        for (const k of e.keep) gap = Math.min(gap, Math.hypot(k.x - b.x, k.z - b.z) - k.r - b.sx);
        expect(gap).toBeGreaterThanOrEqual(0);
      }
    }
    void st;
  });

  it('gentle ground and deep woods stay rock-free; reach per quality; ?crags=0', () => {
    expect(rockChance(CRAGS.slopeMin - 1, 0)).toBe(0);
    expect(rockChance(CRAGS.slopeFull + 5, 0)).toBe(1);
    expect(rockChance(CRAGS.slopeFull, 1)).toBe(0);
    expect(rockChance(25, 0.5)).toBeLessThan(rockChance(25, 0));
    const { e } = env(42);
    // the meadow round the camp is gentle: no crag within 200 m of it
    const camp = cellsAround(e.camp.x, e.camp.z, 200).flatMap(([cx, cz]) => cellCrags(e, 42, cx, cz)).filter((o) => Math.hypot(o.x - e.camp.x, o.z - e.camp.z) < 200);
    expect(camp).toEqual([]);
    expect(CRAGS.reach.low).toBe(0);
    expect(CRAGS.reach.medium!).toBeLessThan(CRAGS.reach.high!);
    expect(cragsOn('?crags=0')).toBe(false);
    expect(cragsOn('')).toBe(true);
  });
});
