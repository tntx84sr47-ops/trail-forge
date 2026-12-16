/**
 * WORLD W107 V1-WAYFARERS — villagers walking the W106 footpaths of the family's v1 world (shared/world/travellers.ts
 * v1TravellerPlans): one per village-to-village side path, then the longest camp paths (a visit to the camp edge),
 * ≤ TRAVEL_V1.max; they keep close to the path middle, never walk in the water, rest at the far end and walk back,
 * the same for every client (a pure function of the world clock); v2 worlds get none from here.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1Paths, nearestPath } from '../shared/world/v1-paths.ts';
import { TRAVEL, TRAVEL_V1, travellerAt, v1TravellerPlans } from '../shared/world/travellers.ts';
import { v1Sights } from '../shared/world/v1-wayside.ts';

describe('W107 v1 wayfarers', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: walkers on the footpaths, near the middle, dry, rest and return`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const vs = g.state.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
      const c = createHeightContext(seed, 'moontrail', 1);
      const plans = v1TravellerPlans(c, seed, vs);
      const paths = v1Paths(c, seed, vs);
      const sights = v1Sights(c, seed, vs); // W108: the short walks over to a spring / bench are off the path
      expect(plans.length).toBeGreaterThanOrEqual(3);
      expect(plans.length).toBeLessThanOrEqual(TRAVEL_V1.max);
      expect(plans.filter((p) => p.to === 'camp').length).toBeGreaterThanOrEqual(1);
      const ids = new Set(vs.map((v) => v.id));
      for (const p of plans) {
        expect(p.id.startsWith('trav1:')).toBe(true);
        expect(ids.has(p.from)).toBe(true);
        expect(p.to === 'camp' || ids.has(p.to)).toBe(true);
        expect(p.length).toBeGreaterThanOrEqual(TRAVEL_V1.minLen);
        expect(p.segs.some((s) => s.clip === 'idle' && s.at === p.to)).toBe(true);
        expect(p.segs.some((s) => s.clip === 'idle' && s.at === p.from)).toBe(true);
        let walked = 0, off = 0;
        for (let t = 0; t < p.cycle; t += 3) {
          const q = travellerAt(p, t);
          expect(c.heightAt(q.x, q.z)).toBeGreaterThan(c.waterLevel);
          if (q.clip === 'walk') {
            walked++;
            if (nearestPath(paths, q.x, q.z).d > 0.75 && !sights.some((r) => Math.hypot(r.x - q.x, r.z - q.z) < 5)) off++;
          }
        }
        expect(walked).toBeGreaterThan(10);
        expect(off / walked).toBeLessThan(0.08); // only the short cross-overs at the turn-round
        // walking pace: about the road travellers' speed
        const w = p.segs.find((s) => s.clip === 'walk' && s.dur > 1)!;
        expect(Math.hypot(w.bx - w.ax, w.bz - w.az) / w.dur).toBeCloseTo(TRAVEL.speed, 5);
      }
      // the same for every client: a fresh context gives the same poses
      const again = v1TravellerPlans(createHeightContext(seed, 'moontrail', 1), seed, vs);
      expect(again.map((p) => travellerAt(p, 1234.5))).toEqual(plans.map((p) => travellerAt(p, 1234.5)));
    });
  }

  it('none on a v2 world', () => {
    const c = createHeightContext(1, 'moontrail', 2);
    if (c.world2) expect(v1TravellerPlans(c, 1, [])).toEqual([]);
  });
});
