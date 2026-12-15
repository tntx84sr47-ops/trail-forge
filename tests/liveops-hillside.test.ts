/**
 * GFX-HILLSIDE H1 (client/src/render/hillside-model.ts + hillside-env.ts, no three import): terracette bands lie on
 * open grassy slopes (HILL.slopeMin..slopeMax degrees, little wood), each track holds its height along the contour, the
 * tracks of a band are stacked up the slope; slips only on the steeper grass; all clear of the camp and keep circles;
 * deterministic per seed.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { GULLY, HILL, cellGully, cellHill, gullies, hillGround, hillMarks, hillsideOn } from '../client/src/render/hillside-model.ts';
import { hillEnv } from '../client/src/render/hillside-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: hillEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-HILLSIDE H1: terracettes and slips', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: bands on open grassy slopes, tracks along the contour, stacked up the slope`, () => {
      const { e, seed: s } = env(seed);
      const m = hillMarks(e, s);
      expect(m.bands.length).toBeGreaterThan(20);
      expect(m.slips.length).toBeGreaterThan(3);
      for (const b of m.bands) {
        expect(b.slope).toBeGreaterThanOrEqual(HILL.slopeMin);
        expect(b.slope).toBeLessThanOrEqual(HILL.slopeMax);
        expect(b.tracks.length).toBeGreaterThanOrEqual(2);
        expect(Math.hypot(b.x - e.camp.x, b.z - e.camp.z)).toBeGreaterThanOrEqual(HILL.campClear);
        const heights: number[] = [];
        for (const t of b.tracks) {
          const y0 = e.height(t.pts[0]!.x, t.pts[0]!.z);
          for (const p of t.pts) {
            // along the contour: the height holds within a few centimetres
            expect(Math.abs(e.height(p.x, p.z) - y0)).toBeLessThan(0.25);
            expect(hillGround(e, p.x, p.z).ok).toBe(true);
            for (const k of e.keep) expect(Math.hypot(k.x - p.x, k.z - p.z)).toBeGreaterThanOrEqual(k.r);
          }
          heights.push(y0);
        }
        // stacked: the tracks of a band sit at different heights, up the slope
        heights.sort((a, c) => a - c);
        expect(heights[heights.length - 1]! - heights[0]!).toBeGreaterThan(0.12); // ≥ ~1 m up a slope of ≥ 10°
      }
      for (const sl of m.slips) expect(hillGround(e, sl.x, sl.z).deg).toBeGreaterThanOrEqual(HILL.slipMin);
      expect(cellHill(env(seed).e, s, 3, -7)).toEqual(cellHill(e, s, 3, -7));
      expect(hillMarks(e, s).bands.length).toBe(m.bands.length);
    });
  }

  it('none on flat ground or in the woods; ?hillside=0 turns it off; none on Low', () => {
    const flat = { height: () => 0, ok: () => true, density: () => 0, camp: { x: 1e6, z: 0 }, keep: [] };
    expect(hillMarks(flat, 1, 200).bands.length).toBe(0);
    const wooded = { height: (x: number) => x * 0.3, ok: () => true, density: () => 0.8, camp: { x: 1e6, z: 0 }, keep: [] };
    expect(hillMarks(wooded, 1, 200).bands.length).toBe(0);
    const slope = { height: (x: number) => x * 0.3, ok: () => true, density: () => 0, camp: { x: 1e6, z: 0 }, keep: [] };
    expect(hillMarks(slope, 1, 200).bands.length).toBeGreaterThan(0);
    expect(hillsideOn('')).toBe(true);
    expect(hillsideOn('?hillside=0')).toBe(false);
    expect(HILL.reach.low).toBe(0);
  });
});

describe('GFX-HILLSIDE H2: dry gullies', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: gullies start on steep open slopes, run downhill, widen, stones in the bed`, () => {
      const { e, seed: s } = env(seed);
      const gs = gullies(e, s);
      expect(gs.length).toBeGreaterThan(6);
      for (const g of gs) {
        const p0 = g.pts[0]!, pn = g.pts[g.pts.length - 1]!;
        expect(hillGround(e, p0.x, p0.z).deg).toBeGreaterThanOrEqual(GULLY.startMin);
        expect(e.height(pn.x, pn.z)).toBeLessThan(e.height(p0.x, p0.z) - 1);
        expect(pn.w).toBeGreaterThan(p0.w);
        expect(g.pts.length * GULLY.step).toBeGreaterThanOrEqual(GULLY.minLen);
        for (const p of g.pts) for (const k of e.keep) expect(Math.hypot(k.x - p.x, k.z - p.z)).toBeGreaterThanOrEqual(k.r);
        expect(g.stones.length).toBeGreaterThan(0);
        for (const st of g.stones) {
          const d = Math.min(...g.pts.map((p) => Math.hypot(p.x - st.x, p.z - st.z)));
          expect(d).toBeLessThan(GULLY.w1 + GULLY.step);
        }
      }
      expect(cellGully(env(seed).e, s, 2, -3)).toEqual(cellGully(e, s, 2, -3));
    });
  }
});
