/**
 * WORLD T-33 T33c — decorative trees by region in v2 Moontrail (shared/world/region-trees.ts): every tree name of the
 * packs maps to one of the five templates; the forest is the most wooded and the meadow the most open; the forest is
 * mostly pine, the meadow mostly broadleaf, the ridge has pines and rock but no broadleaf; nothing on a trail, in a
 * river or in a village; the v2 forest and ridge (above the old 5.5–22 m band) now get trees; deterministic.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { regionAt } from '../shared/world2-spawn.ts';
import { PACK_TREE_TEMPLATE, REGION_TREES, regionTreeAt, treeCtx, type TreeTemplate } from '../shared/world/region-trees.ts';
import { REGION_PACKS } from '../shared/world/region-packs.ts';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function plant(seed: number, n = 12000) {
  const c = createHeightContext(seed, 'moontrail', 2);
  const g = createGame({ seed, worldV: 2 } as never);
  const ctx = treeCtx(seed, c, g.state.villages.map((v) => ({ center: v.center, radius: v.radius })));
  const r = rng(seed * 7 + 1);
  const tried: Record<string, number> = {};
  const got: Record<string, Partial<Record<TreeTemplate, number>>> = {};
  const trees: { x: number; z: number; t: TreeTemplate; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x = (r() * 2 - 1) * 1060, z = (r() * 2 - 1) * 1060;
    const reg = regionAt(x, z);
    tried[reg] = (tried[reg] ?? 0) + 1;
    const t = regionTreeAt(ctx, x, z, r(), r());
    if (!t) continue;
    (got[reg] ??= {})[t] = (got[reg]![t] ?? 0) + 1;
    trees.push({ x, z, t, y: c.heightAt(x, z) });
  }
  return { c, g, tried, got, trees };
}

describe('T-33 T33c region trees', () => {
  it('every pack tree name maps to a template; every region table has trees', () => {
    for (const p of REGION_PACKS) for (const t of (p as unknown as { trees: string[] }).trees) expect(PACK_TREE_TEMPLATE[t], `${p.id}:${t}`).toBeDefined();
    for (const [id, r] of Object.entries(REGION_TREES)) {
      expect(Object.values(r.mix).some((w) => w > 0), id).toBe(true);
      expect(r.density).toBeGreaterThan(0);
      expect(r.density).toBeLessThanOrEqual(1);
    }
  });

  for (const seed of [7, 20260412]) {
    it(`seed ${seed}: the forest is wooded and pine, the meadow open and broadleaf, the ridge pine + rock; never on a trail, river or village`, () => {
      const { c, g, tried, got, trees } = plant(seed);
      const share = (reg: string) => Object.values(got[reg] ?? {}).reduce((a, b) => a + b, 0) / Math.max(1, tried[reg] ?? 0);
      const top = (reg: string) => Object.entries(got[reg] ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
      expect(share('forest')).toBeGreaterThan(share('meadow') * 1.8);
      expect(top('forest')).toBe('pine');
      expect(top('meadow')).toBe('broadleaf');
      expect(got.ridge?.broadleaf ?? 0).toBe(0);
      expect((got.ridge?.pine ?? 0) + (got.ridge?.rock ?? 0)).toBeGreaterThan(0);
      // the v2 highlands get trees now (the old band stopped at 22 m)
      expect(trees.filter((t) => t.y > 22).length).toBeGreaterThan(30);
      const w = c.world2!;
      for (const t of trees) {
        const rd = w.roadAt(t.x, t.z);
        expect(!rd || rd.d >= rd.road.halfWidth + 1.5).toBe(true);
        const rv = w.riverAt(t.x, t.z);
        expect(!rv || rv.d >= rv.river.width / 2 + 2).toBe(true);
        for (const v of g.state.villages) expect(Math.hypot(t.x - v.center.x, t.z - v.center.z)).toBeGreaterThan(v.radius + 9.9);
      }
    });
  }

  it('deterministic for the same seed and random numbers', () => {
    expect(JSON.stringify(plant(7, 3000).trees)).toBe(JSON.stringify(plant(7, 3000).trees));
  });
});
