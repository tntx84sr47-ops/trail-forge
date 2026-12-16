/**
 * WORLD W116 BROOK-VALLEY — the wet meadow of the v1 brook's valley floor (shared/world/v1-brook-valley.ts): wet next to
 * the water, dry beyond reachM or a little higher up the slope; the baked field matches the function; tussocks and flower
 * clumps only on the wet meadow, off the water, paths, camp and villages, deterministic; the family world's water for
 * GFX-MIST (client/src/render/world2/v1-mist-env.ts): the drawn lake + the brooks as rivers, null on v2.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { v1Paths } from '../shared/world/v1-paths.ts';
import { v1VillagesOf } from '../shared/world/v1-wayside.ts';
import { brookDist, v1BrooksOf } from '../shared/world/v1-brook.ts';
import { pathEdgeDist, V1_BANKS, type BankWorld } from '../shared/world/v1-brook-banks.ts';
import { V1_VALLEY, bakeValley, sampleValley, valleyPlants, valleyWet } from '../shared/world/v1-brook-valley.ts';
import { v1MistEnv } from '../client/src/render/world2/v1-mist-env.ts';
import { waterSheets } from '../client/src/render/mist-model.ts';

const worldOf = (seed: number) => {
  const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const st = g.state;
  const c = createHeightContext(seed, 'moontrail', 1);
  const villages = v1VillagesOf(st);
  const w: BankWorld = { camp: st.camp, villages, built: [], paths: v1Paths(c, seed, villages) };
  return { g, st, c, w, brooks: v1BrooksOf(st) };
};

describe('W116 brook valley', () => {
  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: wet beside the water, dry far off and up the slope; field = function; plants on the wet meadow`, () => {
      const { c, w, brooks } = worldOf(seed);
      expect(brooks.length).toBeGreaterThan(0);
      const t0 = performance.now();
      const f = bakeValley(brooks, c.heightAt)!;
      const ms = performance.now() - t0;
      expect(ms).toBeLessThan(1500);
      let near = 0, nearN = 0;
      for (const b of brooks) for (let i = 4; i < b.pts.length - 4; i += 5) {
        const p = b.pts[i]!, a = b.pts[i - 1]!, q = b.pts[i + 1]!;
        if (c.heightAt(p.x, p.z) < c.waterLevel) continue;
        const L = Math.hypot(q.x - a.x, q.z - a.z) || 1, nx = -(q.z - a.z) / L, nz = (q.x - a.x) / L;
        for (const side of [-1, 1]) {
          const x = p.x + side * nx * (p.w / 2 + 2), z = p.z + side * nz * (p.w / 2 + 2);
          near += valleyWet(brooks, c.heightAt, x, z); nearN++;
          const xf = p.x + side * nx * (p.w / 2 + V1_VALLEY.reachM + 3), zf = p.z + side * nz * (p.w / 2 + V1_VALLEY.reachM + 3);
          if (brookDist(brooks, xf, zf) > V1_VALLEY.reachM + 0.5) expect(valleyWet(brooks, c.heightAt, xf, zf)).toBe(0);
          // the field agrees with the function at its texels (within a byte)
          const tx = f.minX + Math.round((x - f.minX) / f.texelM) * f.texelM, tz = f.minZ + Math.round((z - f.minZ) / f.texelM) * f.texelM;
          expect(Math.abs(sampleValley(f, tx, tz) - valleyWet(brooks, c.heightAt, tx, tz))).toBeLessThan(0.01);
        }
      }
      expect(near / nearN).toBeGreaterThan(0.45); // 2 m off the water is mostly wet meadow
      // up the slope: a point well above the water nearby is dry
      for (let k = 0; k < 400; k++) {
        const b = brooks[0]!, p = b.pts[(k * 7) % b.pts.length]!;
        const x = p.x + Math.sin(k) * 8, z = p.z + Math.cos(k) * 8;
        if (c.heightAt(x, z) > c.heightAt(p.x, p.z) + V1_VALLEY.riseM + 0.6 && brookDist(brooks, x, z) > 2) {
          // only check where this brook point really is the nearest water
          if (Math.hypot(x - p.x, z - p.z) < 9) expect(valleyWet(brooks, c.heightAt, x, z)).toBeLessThan(0.35);
        }
      }
      const plants = valleyPlants(brooks, seed, w, c.heightAt, c.waterLevel, f);
      const tus = plants.filter((p) => p.kind === 'tussock').length, fl = plants.length - tus;
      expect(tus).toBeGreaterThan(10);
      expect(fl).toBeGreaterThan(3);
      for (const p of plants) {
        expect(p.wet).toBeGreaterThanOrEqual(V1_VALLEY.minWet);
        expect(brookDist(brooks, p.x, p.z)).toBeGreaterThanOrEqual(V1_VALLEY.waterClearM);
        expect(pathEdgeDist(w.paths, p.x, p.z)).toBeGreaterThanOrEqual(V1_BANKS.pathClearM);
        expect(Math.hypot(p.x - w.camp.x, p.z - w.camp.z)).toBeGreaterThan(V1_BANKS.campClearM);
        for (const v of w.villages) expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeGreaterThan(v.r + V1_BANKS.villageClearM);
      }
      const again = valleyPlants(brooks.slice(), seed, w, c.heightAt, c.waterLevel, f);
      expect(again.map((p) => `${p.kind}${p.x.toFixed(2)}`)).toEqual(plants.map((p) => `${p.kind}${p.x.toFixed(2)}`));
    });
  }

  it('the family world water for the mist: lake + brooks as rivers; none on v2', () => {
    const { st, c, brooks } = worldOf(42);
    const env = v1MistEnv(st)!;
    expect(env).not.toBeNull();
    expect(env.rivers.length).toBe(brooks.length);
    expect(env.lake!.level).toBeCloseTo(c.waterLevel, 5);
    expect(env.lake!.inLake(c.lake.x, c.lake.z)).toBe(true);
    expect(env.lake!.inLake(c.camp.x, c.camp.z)).toBe(false);
    for (const r of env.rivers) for (const p of r.pts) expect(p.surface).toBeGreaterThanOrEqual(c.waterLevel);
    const sheets = waterSheets(env);
    expect(sheets.some((s) => s.y > c.waterLevel + 0.06)).toBe(true); // on the brook, above the lake
    expect(sheets.filter((s) => Math.abs(s.y - c.waterLevel) < 1e-6).length).toBeGreaterThan(10); // on the lake
    const g2 = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g2.tick(0.1);
    expect(v1MistEnv(g2.state)).toBeNull();
  });
});
