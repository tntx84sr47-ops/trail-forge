/**
 * GFX-WOODCRAFT W1–W5 (client/src/render/woodcraft-model.ts + woodcraft-env.ts, no three import): charcoal hearths stand a
 * short walk out of the villages, all their parts on good flat ground, clear of the camp, the keep circles and each
 * other, in a clearing of the standing trees with the wood round it; W2 woodcutters' clearings nearer the villages,
 * clear of the hearths and of any circle to avoid (the fire scars); W3 bee yards on open ground by the villages;
 * W4 washing places on the village's bank of the nearest river, clear of bridges and roads; W5 the fishers' shore on
 * dry ground just above the lake by a lakeside village; deterministic per world.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BEES, CUT, FISH, LAYOUT, WASH, WOOD, beeYards, cuttings, fishShores, hearths, partAt, siteOk, washPlaces, woodcraftOn } from '../client/src/render/woodcraft-model.ts';
import { washEnv, woodEnv } from '../client/src/render/woodcraft-env.ts';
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

  it('W3: a bee yard by each village, on open good ground, clear of the other sites', () => {
    for (const seed of [1, 42]) {
      const { e, seed: s2 } = env(seed);
      const hs = hearths(e, s2), cs = cuttings(e, s2, undefined, hs);
      const ys = beeYards(e, s2, undefined, [...hs, ...cs]);
      expect(ys.length).toBeGreaterThanOrEqual(e.villages.length - 1);
      let bad = 0;
      for (const y of ys) {
        const v = e.villages.find((w) => w.id === y.village)!;
        const d = Math.hypot(y.x - v.x, y.z - v.z);
        if (d < v.r + BEES.dMin - 0.01 || d > v.r + BEES.dMax + 0.01) bad++;
        if ([...hs, ...cs].some((o) => Math.hypot(o.x - y.x, o.z - y.z) < WOOD.siteR * 3)) bad++;
        for (const [lx, lz] of BEES.logHives) {
          const p = partAt(y, lx, lz);
          if (!e.ok(p.x, p.z)) bad++;
        }
        // the hives face away from the village: the windbreak (−z) is on the village side
        const back = partAt(y, 0, -BEES.fenceR);
        if (Math.hypot(back.x - v.x, back.z - v.z) >= d) bad++;
      }
      expect(bad).toBe(0);
      expect(new Set(ys.map((y) => y.village)).size).toBe(ys.length);
    }
  });

  it('W4: a washing place on the village\'s bank of a river near it, clear of bridges and roads', () => {
    const g = createGame({ seed: 1, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.25);
    const e = washEnv(g.state)!;
    const ws = washPlaces(e, g.state.seed);
    expect(ws.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ws.map((w) => w.village)).size).toBe(ws.length);
    let bad = 0;
    for (const w of ws) {
      const v = e.villages.find((x) => x.id === w.village)!;
      if (Math.hypot(w.x - v.x, w.z - v.z) > WASH.maxFromVillage + 20) bad++;
      if (w.bank - w.surface < WASH.bankMin || w.bank - w.surface > WASH.bankMax) bad++;
      if (e.bridges.some((b) => Math.hypot(b.x - w.x, b.z - w.z) < WASH.bridgeClear)) bad++;
      // the landing points away from the village (out over the water), the line stands on dry ground behind
      const out = partAt(w, 0, WASH.reach), line = partAt(w, 0, -WASH.lineBack);
      if (Math.hypot(out.x - v.x, out.z - v.z) <= Math.hypot(line.x - v.x, line.z - v.z)) bad++;
      if (e.road(line.x, line.z) || e.height(line.x, line.z) < w.surface + 0.1) bad++;
    }
    expect(bad).toBe(0);
    expect(JSON.stringify(washPlaces(e, g.state.seed))).toBe(JSON.stringify(ws));
  });

  it('W5: the fishers\' shore just above the lake by a lakeside village, clear of the washing places', () => {
    const g = createGame({ seed: 1, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.25);
    const e = washEnv(g.state)!;
    const ws = washPlaces(e, g.state.seed);
    const fs = fishShores(e, g.state.seed, ws);
    expect(fs.length).toBeGreaterThanOrEqual(1);
    let bad = 0;
    for (const f of fs) {
      for (const part of [FISH.boat, FISH.nets, FISH.fish]) {
        const p = partAt(f, part.x, part.z);
        if (e.height(p.x, p.z) < f.level + 0.25 || e.road(p.x, p.z)) bad++;
      }
      // +z points inland: a step toward the water (−z) is nearer the lake centre
      const toWater = partAt(f, 0, -FISH.inland);
      if (Math.hypot(toWater.x - e.lake!.x, toWater.z - e.lake!.z) >= Math.hypot(f.x - e.lake!.x, f.z - e.lake!.z)) bad++;
      if (ws.some((w) => Math.hypot(w.x - f.x, w.z - f.z) < 14)) bad++;
    }
    expect(bad).toBe(0);
  });

  it('?woodcraft=0 turns it off', () => {
    expect(woodcraftOn('')).toBe(true);
    expect(woodcraftOn('?woodcraft=0')).toBe(false);
  });
});
