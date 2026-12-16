/**
 * WORLD W115 BROOK-EDGE — the brook bed gets its own field for the v1 ground shader (render/world2/v1-paths-field.ts →
 * render/terrain.ts TF_V1B): baked from the brook beds alone with the footpath encoding, it reads ≤ 0 m in the bed and
 * rises to the far value ~2 m out (the damp bank band), so the ground paints a wet bed with damp banks instead of
 * footpath dirt. The beds stay in the footpath field too (no grass grows in them). Also guards the shader fix: the
 * ground's later wetness line keeps the earlier (v2 river bank) wetness instead of overwriting it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { brookBeds, brookDist, v1BrooksOf } from '../shared/world/v1-brook.ts';
import { PATH_FIELD, bakePathField, sampleField } from '../client/src/render/world2/v1-paths-bake.ts';

describe('W115 brook edge', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: the bed field is ≤ 0 in the water, a damp band beside it, far beyond`, () => {
      const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g.tick(0.1);
      const brooks = v1BrooksOf(g.state);
      expect(brooks.length).toBeGreaterThan(0);
      const f = bakePathField(brookBeds(brooks))!;
      expect(f).not.toBeNull();
      const bedAt = (x: number, z: number): number => sampleField(f, x, z) - PATH_FIELD.shaderHalfM; // as tfBedD in the shader
      let n = 0;
      for (const b of brooks) {
        for (let i = 4; i < b.pts.length - 4; i += 6) {
          const p = b.pts[i]!, a = b.pts[i - 1]!, q = b.pts[i + 1]!;
          const L = Math.hypot(q.x - a.x, q.z - a.z) || 1, nx = -(q.z - a.z) / L, nz = (q.x - a.x) / L;
          expect(bedAt(p.x, p.z)).toBeLessThan(0);
          // 1 m past the water's edge: the damp bank band (between bed and far)
          const x1 = p.x + nx * (p.w / 2 + 1), z1 = p.z + nz * (p.w / 2 + 1);
          if (brookDist(brooks, x1, z1) > 0.8) {
            const d = bedAt(x1, z1);
            expect(d).toBeGreaterThan(0.4);
            expect(d).toBeLessThan(1.6);
          }
          // 4 m out: far (no bank tint)
          const x4 = p.x + nx * (p.w / 2 + 4), z4 = p.z + nz * (p.w / 2 + 4);
          if (brookDist(brooks, x4, z4) > 3.5) expect(bedAt(x4, z4)).toBeGreaterThan(1.6);
          n++;
        }
      }
      expect(n).toBeGreaterThan(5);
    });
  }

  it('the ground shader keeps earlier wetness and paints the v1 bed', () => {
    const src = readFileSync(new URL('../client/src/render/terrain.ts', import.meta.url), 'utf8');
    expect(src).toContain('tfWetK = clamp(max(tfWetK,');
    expect(src).toContain('float tfWetK = 0.0;');
    expect(src).toContain('#ifdef TF_V1B');
    const field = readFileSync(new URL('../client/src/render/world2/v1-paths-field.ts', import.meta.url), 'utf8');
    expect(field).toContain('bakePathField([...paths, ...beds])'); // beds stay in the footpath field (no grass in them)
  });
});
