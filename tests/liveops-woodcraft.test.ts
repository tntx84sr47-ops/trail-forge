/**
 * GFX-WOODCRAFT W1–W2 (client/src/render/woodcraft-model.ts + woodcraft-env.ts, no three import): charcoal hearths stand a
 * short walk out of the villages, all their parts on good flat ground, clear of the camp, the keep circles and each
 * other, in a clearing of the standing trees with the wood round it; W2 woodcutters' clearings nearer the villages,
 * clear of the hearths and of any circle to avoid (the fire scars); deterministic per world.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { CUT, LAYOUT, WOOD, cuttings, hearths, partAt, siteOk, woodcraftOn } from '../client/src/render/woodcraft-model.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';
import { TreeIndex } from '../client/src/render/windthrow-model.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-WOODCRAFT W1: charcoal hearths', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: hearths out of the villages, on good ground, clear of everything`, () => {
      const { e, seed: s } = env(seed);
      expect(e.villages.length).toBeGreaterThan(0);
      const list = hearths(e, s);
      expect(list.length).toBeGreaterThanOrEqual(e.villages.length * 0.6);
      expect(list.length).toBeLessThanOrEqual(e.villages.length * WOOD.perVillage);
      let bad = 0;
      for (const q of list) {
        const v = e.villages.find((w) => w.id === q.village)!;
        const d = Math.hypot(q.x - v.x, q.z - v.z);
        if (d < v.r + WOOD.dMin - 0.01 || d > v.r + WOOD.dMax + 0.01) bad++;
        if (!siteOk(e, q.x, q.z, q.yaw)) bad++;
        if (Math.hypot(q.x - e.camp.x, q.z - e.camp.z) < WOOD.campClear) bad++;
        if (list.some((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < WOOD.siteR * 4)) bad++;
        const hut = partAt(q, LAYOUT.hut.x, LAYOUT.hut.z);
        if (Math.abs(Math.hypot(hut.x - q.x, hut.z - q.z) - Math.hypot(LAYOUT.hut.x, LAYOUT.hut.z)) > 1e-6) bad++;
      }
      expect(bad).toBe(0);
      expect(list.some((q) => q.burning)).toBe(true);
    });
  }

  it('deterministic per world', () => {
    const a = env(7), b = env(7);
    expect(JSON.stringify(hearths(a.e, a.seed))).toBe(JSON.stringify(hearths(b.e, b.seed)));
  });

  it('only in a clearing of a wood', () => {
    const { e, seed } = env(1);
    const free = hearths(e, seed);
    const q = free[0]!;
    // no trees anywhere: no hearths; a wood round each but two trees in the first one's middle: not there
    const ring = (x: number, z: number) => Array.from({ length: 6 }, (_, i) => ({ x: x + Math.sin(i) * 20, z: z + Math.cos(i) * 20 }));
    // two trees in its middle (one alone is allowed: WOOD.clearTrees)
    expect(hearths(e, seed, new TreeIndex([]))).toEqual([]);
    const withTree = hearths(e, seed, new TreeIndex([...free.flatMap((h) => ring(h.x, h.z)), { x: q.x + 1, z: q.z }, { x: q.x - 1, z: q.z + 1 }]));
    expect(withTree.some((h) => Math.hypot(h.x - q.x, h.z - q.z) < 1)).toBe(false);
  });

  it('W2: woodcutters\' clearings nearer the villages, clear of the hearths and the scars to avoid', () => {
    for (const seed of [1, 42]) {
      const { e, seed: s2 } = env(seed);
      const hs = hearths(e, s2);
      const scar = { x: hs[0]?.x ?? 0, z: hs[0]?.z ?? 0, r: 30 };
      const cs = cuttings(e, s2, undefined, [...hs, scar]);
      expect(cs.length).toBeGreaterThanOrEqual(Math.ceil(e.villages.length * 0.5));
      let bad = 0, stumps = 0;
      for (const c of cs) {
        const v = e.villages.find((w) => w.id === c.village)!;
        const d = Math.hypot(c.x - v.x, c.z - v.z);
        if (d < v.r + CUT.dMin - 0.01 || d > v.r + CUT.dMax + 0.01) bad++;
        if (hs.some((h) => Math.hypot(h.x - c.x, h.z - c.z) < WOOD.siteR * 4)) bad++;
        if (Math.hypot(scar.x - c.x, scar.z - c.z) < scar.r + WOOD.siteR * 2) bad++;
        for (const st of c.stumps) {
          const sd = Math.hypot(st.x - c.x, st.z - c.z);
          if (sd < CUT.stumpR[0] - 0.01 || sd > CUT.stumpR[1] + 0.01 || !e.ok(st.x, st.z)) bad++;
        }
        stumps += c.stumps.length;
      }
      expect(bad).toBe(0);
      expect(stumps).toBeGreaterThan(cs.length * 2);
      // hearths keep clear of a scar circle too
      expect(hearths(e, s2, undefined, [scar]).some((h) => Math.hypot(h.x - scar.x, h.z - scar.z) < scar.r + WOOD.siteR * 2)).toBe(false);
    }
  });

  it('?woodcraft=0 turns it off', () => {
    expect(woodcraftOn('')).toBe(true);
    expect(woodcraftOn('?woodcraft=0')).toBe(false);
  });
});
