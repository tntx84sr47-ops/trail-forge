/**
 * GFX-MARSH M1 (client/src/render/marsh-model.ts + marsh-env.ts, no three import): marsh lies only on flat low ground
 * near the water (≤ MARSH.above over it, slope ≤ MARSH.slope, within MARSH.near of its edge), on ground a tree could
 * stand on, off worked ground, roads, the camp and keep circles; pools in the wettest cells, spaced apart; tussocks
 * thicker the wetter and never in a pool; everything deterministic per seed.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BLOOM, MARSH, cellTussocks, marshBlooms, marshOn, marshPools, wetCells } from '../client/src/render/marsh-model.ts';
import { marshEnv } from '../client/src/render/marsh-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: marshEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-MARSH M1: wet ground', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: marsh only on flat low ground by the water, clear of roads, fields, the camp and keep circles`, () => {
      const { e, seed: s } = env(seed);
      const cells = wetCells(e);
      expect(cells.length).toBeGreaterThan(150);
      for (const c of cells) {
        expect(c.wet).toBeGreaterThanOrEqual(MARSH.minWet);
        expect(c.wet).toBeLessThanOrEqual(1);
        expect(e.height(c.x, c.z) - c.level).toBeLessThanOrEqual(MARSH.above);
        const sl = Math.hypot(e.height(c.x + 3, c.z) - e.height(c.x - 3, c.z), e.height(c.x, c.z + 3) - e.height(c.x, c.z - 3)) / 6;
        expect(sl).toBeLessThanOrEqual(MARSH.slope);
        expect(e.ok(c.x, c.z)).toBe(true);
        expect(e.blocked(c.x, c.z)).toBe(false);
        expect(e.road(c.x, c.z)).toBe(false);
        expect(Math.hypot(c.x - e.camp.x, c.z - e.camp.z)).toBeGreaterThanOrEqual(MARSH.campClear);
        for (const k of e.keep) expect(Math.hypot(k.x - c.x, k.z - c.z)).toBeGreaterThanOrEqual(k.r);
      }
      const pools = marshPools(cells, s);
      expect(pools.length).toBeGreaterThan(5);
      for (const p of pools) for (const q of pools) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(MARSH.poolGap);
      expect(wetCells(env(seed).e)).toEqual(cells);
      expect(marshPools(cells, s)).toEqual(pools);
    });
  }

  it('tussocks: thicker in wetter cells, never in a pool, deterministic', () => {
    const { e, seed } = env(1);
    const cells = wetCells(e);
    const pools = marshPools(cells, seed);
    const wet = cells.filter((c) => c.wet > 0.7), dry = cells.filter((c) => c.wet < 0.35);
    const per = (cs: typeof cells) => cs.reduce((a, c) => a + cellTussocks(c, seed, pools).length, 0) / Math.max(1, cs.length);
    expect(per(wet)).toBeGreaterThan(per(dry));
    for (const c of cells) for (const t of cellTussocks(c, seed, pools)) {
      for (const p of pools) expect(Math.hypot(p.x - t.x, p.z - t.z)).toBeGreaterThan(p.r * Math.max(1, p.stretch));
      expect(t.x).toBeGreaterThanOrEqual(c.cx * MARSH.cell);
      expect(t.x).toBeLessThan((c.cx + 1) * MARSH.cell);
    }
    expect(cellTussocks(cells[0]!, seed, pools)).toEqual(cellTussocks(cells[0]!, seed, pools));
  });

  it('?marsh=0 turns it off; none on Low', () => {
    expect(marshOn('')).toBe(true);
    expect(marshOn('?marsh=0')).toBe(false);
    expect(MARSH.reach.low).toBe(0);
  });

  it('M2: cotton grass in the wet cells, marigolds on the pool rims, dead trunks spaced apart in the wettest ground', () => {
    for (const seed0 of [1, 42]) {
      const { e, seed } = env(seed0);
      const cells = wetCells(e);
      const pools = marshPools(cells, seed);
      const b = marshBlooms(cells, pools, seed);
      const by = (k: string) => b.filter((q) => q.kind === k);
      expect(by('cotton').length).toBeGreaterThan(50);
      expect(by('marigold').length).toBeGreaterThan(pools.length);
      expect(by('deadwood').length).toBeGreaterThanOrEqual(1);
      const cellAt = (x: number, z: number) => cells.find((c) => c.cx === Math.floor(x / MARSH.cell) && c.cz === Math.floor(z / MARSH.cell));
      for (const q of by('cotton')) expect(cellAt(q.x, q.z)!.wet).toBeGreaterThanOrEqual(BLOOM.cottonWet);
      for (const q of [...by('cotton'), ...by('deadwood')]) for (const p of pools) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(p.r * Math.max(1, p.stretch));
      // marigolds sit on a rim: just outside one pool, close to it
      for (const q of by('marigold')) {
        const d = Math.min(...pools.map((p) => Math.hypot(p.x - q.x, p.z - q.z) / (p.r * p.stretch)));
        expect(d).toBeLessThan(1.15);
      }
      const dead = by('deadwood');
      for (const a of dead) {
        expect(a.h).toBeGreaterThanOrEqual(2.5);
        for (const c of dead) if (a !== c) expect(Math.hypot(a.x - c.x, a.z - c.z)).toBeGreaterThanOrEqual(BLOOM.deadGap);
      }
      expect(marshBlooms(cells, pools, seed)).toEqual(b);
    }
  });
});
