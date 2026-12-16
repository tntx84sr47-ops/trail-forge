/**
 * WORLD W122 V1-COUNTRYSIDE — the v1 envs for LIVEOPS GFX-WOODFLOOR and GFX-WILDSIGNS
 * (client/src/render/world2/v1-countryside-env.ts, pure: no three.js): the wood floor follows the trees the v1 forest
 * really placed (not the woods field alone), the ground rules keep the camp, paths, brooks and the lake clear, and
 * molehills / anthills come out of the unchanged LIVEOPS model on a v1 world.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { V1_COUNTRY, noteV1Tree, resetV1Trees, v1CanopyAt, v1FloorEnv, v1Ground, v1TreesVersion, v1WildEnv } from '../client/src/render/world2/v1-countryside-env.ts';
import { cellMounds, moundCellsAround } from '../client/src/render/wildsigns-model.ts';

const stateOf = (seed: number) => {
  const g = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  return g.state;
};

describe('W122 v1 countryside envs', () => {
  it('the canopy is where the noted trees stand, and resets with a new forest', () => {
    const st = stateOf(42);
    resetV1Trees(st);
    const v0 = v1TreesVersion();
    expect(v1CanopyAt(300, 300)).toBe(0);
    for (const [dx, dz] of [[0, 0], [4, 1], [-3, 3], [1, -4]]) noteV1Tree(300 + dx!, 300 + dz!);
    expect(v1TreesVersion()).not.toBe(v0);
    expect(v1CanopyAt(300, 300)).toBeGreaterThan(V1_COUNTRY.forestFrom);
    expect(v1CanopyAt(340, 300)).toBe(0);
    const env = v1FloorEnv(st);
    expect(env.region(300, 300)).toBe('wild');
    expect(env.region(340, 300)).toBe('meadow');
    expect(env.density(300, 300)).toBeGreaterThan(0.3);
    resetV1Trees(st);
    expect(v1CanopyAt(300, 300)).toBe(0);
  });

  for (const seed of [1, 42, 777]) {
    it(`seed ${seed}: ground rules keep the camp, the lake and the play edge clear; molehills and anthills appear`, () => {
      const st = stateOf(seed);
      const g = v1Ground(st);
      expect(g.ok(V1_COUNTRY.half + 5, 0)).toBe(false);
      const w = v1WildEnv(st);
      expect(w.inLake!(g.lake.x, g.lake.z)).toBe(true);
      expect(w.rivers).toEqual([]);
      // a wood round a meadow spot near camp
      resetV1Trees(st);
      const c = st.camp;
      for (let i = 0; i < 400; i++) {
        const a = i * 2.39996, r = 60 + 140 * ((i * 0.618) % 1);
        noteV1Tree(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
      }
      const by: Record<string, number> = {};
      for (const [cx, cz] of moundCellsAround(c.x, c.z, 260)) for (const m of cellMounds(w, seed, cx, cz)) {
        by[m.kind] = (by[m.kind] ?? 0) + 1;
        expect(Math.hypot(m.x - c.x, m.z - c.z)).toBeGreaterThan(39);
        expect(g.ok(m.x, m.z)).toBe(true);
        expect(g.road(m.x, m.z)).toBe(false);
      }
      expect(by.mole ?? 0).toBeGreaterThan(0);
      expect(by.ant ?? 0).toBeGreaterThan(0);
      resetV1Trees(st);
    });
  }
});
