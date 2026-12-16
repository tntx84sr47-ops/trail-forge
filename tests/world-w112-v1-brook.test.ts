/**
 * WORLD W112 V1-BROOK — the family v1 world's brook (shared/world/v1-brook.ts): found from the land itself (priority
 * flood + flow accumulation round the lake), it rises at a spring, keeps its fall (hollows on the way are ponds at their
 * spill level, wading-deep at most), runs into the lake or seeps away in low ground, keeps clear of the camp, the
 * villages, the story stream and the family's builds; stones, reeds, stepping stones where a path crosses; deterministic;
 * none on v2.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1Paths } from '../shared/world/v1-paths.ts';
import { v1VillagesOf } from '../shared/world/v1-wayside.ts';
import { V1_BROOK, brookBeds, brookDist, drainage, pondAt, v1Brooks, v1BrooksOf, waterRise } from '../shared/world/v1-brook.ts';

const seg = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
  return Math.hypot(x - (ax + vx * t), z - (az + vz * t));
};

describe('W112 v1 brook', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: a brook from a spring down to the lake, clear of the camp, villages and story stream`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const st = g.state;
      const c = createHeightContext(seed, 'moontrail', 1);
      const vs = v1VillagesOf(st);
      const bs = v1BrooksOf(st);
      expect(bs.length).toBeGreaterThanOrEqual(1);
      expect(bs.length).toBeLessThanOrEqual(V1_BROOK.max);
      const story = st.story!.sites.stream;
      for (const b of bs) {
        expect(b.length).toBeGreaterThanOrEqual(V1_BROOK.minLenM);
        // it runs downhill: the spring well above the end, and the water never climbs more than a little anywhere
        const hs = c.heightAt(b.spring.x, b.spring.z), he = c.heightAt(b.pts[b.pts.length - 1]!.x, b.pts[b.pts.length - 1]!.z);
        expect(hs - he).toBeGreaterThan(0.8);
        expect(waterRise(c, b)).toBeLessThan(1.0);
        // a lake brook ends in the drawn lake, a seeping one on dry ground below the lake level or in a hollow
        if (!b.seep) {
          expect(he).toBeLessThan(c.waterLevel);
          expect(Math.abs(b.pts[b.pts.length - 1]!.x - c.lake.x)).toBeLessThan(V1_BROOK.lakeHalfM + 4);
        }
        for (const p of b.pts) {
          expect(Math.hypot(p.x - c.camp.x, p.z - c.camp.z)).toBeGreaterThan(V1_BROOK.campClearM - 5);
          for (const v of vs) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeGreaterThan(v.r + V1_BROOK.villageClearM - 5);
          expect(seg(p.x, p.z, story.x - story.dx * story.half, story.z - story.dz * story.half, story.x + story.dx * story.half, story.z + story.dz * story.half)).toBeGreaterThan(V1_BROOK.storyClearM - 5);
          expect(p.w).toBeGreaterThan(0.05);
          expect(p.w).toBeLessThanOrEqual(V1_BROOK.widthMax);
        }
        // it widens downstream (a seeping one narrows again at its very end)
        const q = Math.floor(b.pts.length * 0.15), r = Math.floor(b.pts.length * 0.7);
        expect(b.pts[r]!.w).toBeGreaterThanOrEqual(b.pts[q]!.w - 1e-6);
        // stones on the banks and in fast water; samples evenly spaced and counted from the spring
        expect(b.stones.length).toBeGreaterThan(5);
        for (let i = 1; i < b.pts.length; i++) expect(b.pts[i]!.s).toBeGreaterThan(b.pts[i - 1]!.s);
        for (const s of b.stones) expect(brookDist([b], s.x, s.z)).toBeLessThan(1.2);
        for (const rd of b.reeds) expect(brookDist([b], rd.x, rd.z)).toBeLessThan(1.0);
        // ponds: flat water at the spill level over a hollow, never deeper than a child can wade
        for (const pd of b.ponds) {
          expect(pd.cells.length).toBeGreaterThanOrEqual(V1_BROOK.pondMinCells);
          expect(pd.cells.length).toBeLessThanOrEqual(V1_BROOK.pondMaxCells);
          const low = Math.min(...pd.cells.map((q2) => c.heightAt(q2.x, q2.z)));
          expect(pd.level - low).toBeLessThanOrEqual(V1_BROOK.pondMaxDepthM + 0.05);
          expect(pondAt(b, pd.cells[0]!.x, pd.cells[0]!.z)).toBe(pd);
        }
      }
      // deterministic and cached: the same course again
      const again = v1Brooks(c, seed, vs, { story, built: [] }, v1Paths(c, seed, vs));
      expect(again.map((b) => b.pts.length)).toEqual(bs.map((b) => b.pts.length));
      // the bed for the ground's path field covers the water
      const beds = brookBeds(bs);
      expect(beds.length).toBeGreaterThan(0);
      for (const bed of beds) expect(bed.width).toBeGreaterThan(0.2);
    });
  }

  it('keeps off the family builds: a build on the course moves the water off it', () => {
    const seed = 42;
    const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const st = g.state;
    const b0 = v1BrooksOf(st)[0]!;
    const mid = b0.pts[Math.floor(b0.pts.length * 0.4)]!;
    const withBuild = v1BrooksOf({ ...st, builds: [{ x: mid.x, z: mid.z }] as never });
    for (const b of withBuild) for (const p of b.pts) expect(Math.hypot(p.x - mid.x, p.z - mid.z)).toBeGreaterThan(V1_BROOK.builtClearM - 4);
  });

  it('stepping stones where a footpath crosses, laid along the path', () => {
    const seed = 42;
    const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const st = g.state;
    const c = createHeightContext(seed, 'moontrail', 1);
    const vs = v1VillagesOf(st);
    const b0 = v1BrooksOf(st)[0]!;
    const i = Math.floor(b0.pts.length / 2), p = b0.pts[i]!, q = b0.pts[i + 2]!;
    const L = Math.hypot(q.x - p.x, q.z - p.z), nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L;
    const path = { id: 'test-path', width: 1.5, length: 20, pts: [{ x: p.x - nx * 10, z: p.z - nz * 10 }, { x: p.x + nx * 10, z: p.z + nz * 10 }] };
    const bs = v1Brooks(c, seed, vs, { story: st.story!.sites.stream }, [path]);
    const x = bs[0]!.crossings;
    expect(x.length).toBe(1);
    expect(x[0]!.pathId).toBe('test-path');
    expect(x[0]!.stones.length).toBeGreaterThanOrEqual(2);
    expect(Math.hypot(x[0]!.x - p.x, x[0]!.z - p.z)).toBeLessThan(2);
    for (const s of x[0]!.stones) expect(seg(s.x, s.z, path.pts[0]!.x, path.pts[0]!.z, path.pts[1]!.x, path.pts[1]!.z)).toBeLessThan(0.2);
  });

  it('the drainage runs to the lake: every cell drains somewhere, the accumulation adds up', () => {
    const c = createHeightContext(42, 'moontrail', 1);
    const D = drainage(c);
    let outlets = 0;
    for (let k = 0; k < D.rec.length; k++) {
      expect(D.rec[k]).toBeGreaterThanOrEqual(-1);
      if (D.rec[k] === -1) outlets++;
      expect(D.filled[k]).toBeGreaterThanOrEqual(D.h[k]! - 1e-4);
    }
    let sum = 0;
    for (let k = 0; k < D.rec.length; k++) if (D.rec[k] === -1) sum += D.acc[k]!;
    expect(sum).toBe(D.rec.length);
    expect(outlets).toBeGreaterThan(0);
  });

  it('v2 worlds have none (they have rivers)', () => {
    expect(v1BrooksOf({ seed: 42, mapId: 'moontrail', worldV: 2 })).toEqual([]);
  });
});
