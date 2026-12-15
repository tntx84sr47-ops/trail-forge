/**
 * WORLD W106 V1-FOOTPATHS — trodden footpaths on the family's v1 world (client/src/render/world2/v1-paths-model.ts):
 * the camp to every village, the camp down to the lake shore, villages to their nearest neighbour; never through the
 * water, sampled every ~2 m, ends at the camp / village edges, the same for the same seed. W106 also puts puddles in
 * their ruts (puddles-model.ts puddleSitesV1 with paths), and bakes them into the ground shader's distance field
 * (v1-paths-bake.ts): on the centre line the shader reads the path, a few metres off it reads grass.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { V1_PATHS, nearestPath, v1Paths } from '../client/src/render/world2/v1-paths-model.ts';
import { PUDDLE, PUDDLE_V1, puddleSitesV1 } from '../client/src/render/world2/puddles-model.ts';
import { PATH_FIELD, bakePathField, decodeD, encodeD, sampleField } from '../client/src/render/world2/v1-paths-bake.ts';

describe('W106 footpaths on v1', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: camp↔villages, lake path, dry, evenly sampled, deterministic; rut puddles`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const vs = g.state.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
      const c = createHeightContext(seed, 'moontrail', 1);
      const ps = v1Paths(c, seed, vs);
      for (const v of vs) {
        const p = ps.find((q) => q.id === `camp-${v.id}`);
        expect(p, v.id).toBeTruthy();
        const a = p!.pts[0]!, b = p!.pts[p!.pts.length - 1]!;
        expect(Math.hypot(a.x - c.camp.x, a.z - c.camp.z)).toBeLessThan(V1_PATHS.campGapM + 2);
        expect(Math.hypot(b.x - v.x, b.z - v.z)).toBeLessThan(v.r * V1_PATHS.villageIn + 2);
      }
      expect(ps.some((p) => p.id === 'camp-lake')).toBe(true);
      expect(ps.some((p) => p.id.startsWith('side-'))).toBe(true);
      expect(new Set(ps.map((p) => p.id)).size).toBe(ps.length);
      for (const p of ps) {
        expect(p.pts.length).toBeGreaterThan(5);
        for (let i = 0; i < p.pts.length; i++) {
          const q = p.pts[i]!;
          expect(c.heightAt(q.x, q.z)).toBeGreaterThan(c.waterLevel);
          if (i) {
            const d = Math.hypot(q.x - p.pts[i - 1]!.x, q.z - p.pts[i - 1]!.z);
            expect(d).toBeLessThan(V1_PATHS.sampleM * 2.6);
          }
        }
        expect(p.length).toBeGreaterThan(15);
      }
      // a fresh height context routes the same paths (the 3D layer and the puddles agree)
      const again = v1Paths(createHeightContext(seed, 'moontrail', 1), seed, vs);
      expect(again.map((p) => p.pts.length)).toEqual(ps.map((p) => p.pts.length));
      expect(nearestPath(ps, ps[0]!.pts[3]!.x, ps[0]!.pts[3]!.z).d).toBeLessThan(1e-6);
      // rut puddles: more than without, on the paths, dry, spaced, capped
      const base = puddleSitesV1(c, seed, vs), withP = puddleSitesV1(c, seed, vs, ps);
      expect(withP.slice(0, base.length)).toEqual(base);
      const extra = withP.slice(base.length);
      expect(extra.length).toBeGreaterThan(5);
      expect(extra.length).toBeLessThanOrEqual(PUDDLE_V1.pathMax);
      for (const p of extra) {
        expect(nearestPath(ps, p.x, p.z).d).toBeLessThan(1);
        expect(p.y).toBeGreaterThanOrEqual(c.waterLevel + PUDDLE_V1.aboveWaterM);
        expect(p.ra).toBeGreaterThan(p.rc);
      }
      for (let i = 0; i < withP.length; i++) for (let j = i + 1; j < withP.length; j++) expect(Math.hypot(withP[i]!.x - withP[j]!.x, withP[i]!.z - withP[j]!.z)).toBeGreaterThanOrEqual(PUDDLE.spacingM - 1e-6);
      // the baked field: path centre ≤ the shader's half-width (on the path), 4 m off the side path = grass
      const t0 = performance.now();
      const f = bakePathField(ps)!;
      expect(performance.now() - t0).toBeLessThan(400);
      expect(f.w * f.h).toBeLessThan(2_000_000);
      for (const p of ps) for (let i = 2; i < p.pts.length - 2; i += 5) {
        const q = p.pts[i]!;
        expect(sampleField(f, q.x, q.z)).toBeLessThan(PATH_FIELD.shaderHalfM - p.width / 2 + 0.3) // bilinear rounds the V at the centre line;
      }
      let far = 0, n = 0;
      for (const p of ps) for (let i = 2; i < p.pts.length - 2; i += 7) {
        const a = p.pts[i - 1]!, b = p.pts[i + 1]!, q = p.pts[i]!, L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const x = q.x + ((b.z - a.z) / L) * 4.5, z = q.z - ((b.x - a.x) / L) * 4.5;
        if (nearestPath(ps, x, z).d < 4) continue; // another path runs close by
        n++;
        if (sampleField(f, x, z) > 1.6) far++;
      }
      expect(far / Math.max(1, n)).toBeGreaterThan(0.95);
      expect(sampleField(f, c.camp.x + 900, c.camp.z)).toBe(PATH_FIELD.hi);
    });
  }

  it('field byte encoding round-trips within a few cm', () => {
    for (const d of [-1, -0.5, 0, 0.4, 1.05, 1.4, 2.3, 3]) expect(Math.abs(decodeD(encodeD(d)) - d)).toBeLessThan(0.01);
    expect(encodeD(-5)).toBe(0);
    expect(encodeD(9)).toBe(255);
  });
});
