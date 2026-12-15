/**
 * GFX-STEPPE S1 (client/src/render/steppe-model.ts + steppe-env.ts, no three import): feather grass grows only on open,
 * flat, low «wild» ground, clear of the camp and every keep circle, in stands (a noise field), deterministically per
 * world and cell; the wind waves roll downwind and the plumes lean further on a crest.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { EXTRA, FAR, STEPPE, farBuilder, farCover, farGrid, WAVE, cellClumps, cellExtras, colonyAt, cellsAround, plumeLean, slopeDeg, standAt, steppeGround, steppeOn, waveAt } from '../client/src/render/steppe-model.ts';
import type { Extra } from '../client/src/render/steppe-model.ts';
import { steppeEnv } from '../client/src/render/steppe-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: steppeEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-STEPPE S1: feather grass on the dry plain', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: clumps only on open flat low wild ground, in stands, clear of camp and keeps`, () => {
      const { e, seed: s } = env(seed);
      let n = 0, cellsWith = 0, cells = 0;
      for (let cx = -60; cx < 60; cx += 3) for (let cz = -60; cz < 60; cz += 3) {
        const cl = cellClumps(e, s, cx, cz);
        if (steppeGround(e, (cx + 0.5) * STEPPE.cell, (cz + 0.5) * STEPPE.cell)) {
          cells++;
          if (cl.length) cellsWith++;
        }
        for (const c of cl) {
          n++;
          expect(e.region(c.x, c.z)).toBe('wild');
          expect(e.density(c.x, c.z)).toBeLessThan(STEPPE.maxDensity);
          expect(e.height(c.x, c.z)).toBeLessThanOrEqual(STEPPE.maxHeight);
          expect(slopeDeg(e, c.x, c.z)).toBeLessThan(STEPPE.maxSlope);
          expect(Math.hypot(c.x - e.camp.x, c.z - e.camp.z)).toBeGreaterThanOrEqual(STEPPE.campClear);
          expect(e.ok(c.x, c.z)).toBe(true);
          expect(standAt(s, c.x, c.z)).toBeGreaterThan(0);
          expect(c.x).toBeGreaterThanOrEqual(cx * STEPPE.cell);
          expect(c.x).toBeLessThan((cx + 1) * STEPPE.cell);
        }
        expect((e.keep ?? []).some((k) => cl.some((c) => Math.hypot(k.x - c.x, k.z - c.z) < k.r))).toBe(false);
      }
      // a real share of the plain, but in stands: many cells empty
      expect(n).toBeGreaterThan(300);
      expect(cellsWith / cells).toBeGreaterThan(0.2);
      expect(cellsWith / cells).toBeLessThan(0.92);
      expect(cellClumps(e, s, 17, -9)).toEqual(cellClumps(e, s, 17, -9));
    });
  }

  it('the stand field has bare gaps and thick drifts; nothing in woods, on slopes or near the camp', () => {
    let zero = 0, thick = 0;
    for (let x = -900; x < 900; x += 13) for (let z = -900; z < 900; z += 17) {
      const v = standAt(5, x, z);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      if (v === 0) zero++;
      if (v > 0.6) thick++;
    }
    expect(zero).toBeGreaterThan(500);
    expect(thick).toBeGreaterThan(200);
    const base = { height: () => 2, ok: () => true, density: () => 0, region: () => 'wild', camp: { x: 1e6, z: 0 } };
    expect(steppeGround(base, 100, 100)).toBe(true);
    expect(steppeGround({ ...base, density: () => 0.6 }, 100, 100)).toBe(false);
    expect(steppeGround({ ...base, region: () => 'forest' }, 100, 100)).toBe(false);
    expect(steppeGround({ ...base, height: (x: number) => x * 0.4 }, 100, 100)).toBe(false); // ~22°
    expect(steppeGround({ ...base, camp: { x: 100, z: 100 } }, 100, 100)).toBe(false);
    expect(steppeOn('')).toBe(true);
    expect(steppeOn('?steppe=0')).toBe(false);
    expect(STEPPE.reach.low).toBe(0);
    expect(cellsAround(0, 0, 20).length).toBeGreaterThan(12);
  });

  it('the waves roll downwind at about their speed, and a crest leans the plumes further', () => {
    // follow a crest: where the wave peaks along the wind at t = 0, then 2 s later
    const peak = (t: number) => {
      let best = -1, at = 0;
      for (let x = 0; x < 16; x += 0.05) {
        const w = waveAt(x, 0, t, 1, 0, 0.5);
        if (w > best) { best = w; at = x; }
      }
      return at;
    };
    const p0 = peak(0), p1 = peak(1);
    const v = WAVE.speed + WAVE.speedPerStr * 0.5;
    const moved = ((p1 - p0) % 16.11 + 16.11) % 16.11;
    expect(Math.abs(moved - v)).toBeLessThan(0.3);
    for (let i = 0; i < 50; i++) {
      const w = waveAt(i * 3.7, i * -2.1, i * 0.31, 0.6, 0.8, 0.4);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1);
    }
    expect(plumeLean(0.5, 0, 1)).toBeGreaterThan(plumeLean(0.5, 0, 0) + 0.3);
    expect(plumeLean(1, 0, 0)).toBeGreaterThan(plumeLean(0.2, 0, 0));
  });
});

describe('GFX-STEPPE S2: wormwood, ground-squirrel mounds, thorn scrub', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: all three on steppe ground; wormwood in the gaps, mounds in colonies, bushes in islands`, () => {
      const { e, seed: s } = env(seed);
      const all: Extra[] = [];
      for (let cx = -40; cx < 40; cx++) for (let cz = -40; cz < 40; cz++) all.push(...cellExtras(e, s, cx, cz));
      const by = (k: string) => all.filter((x) => x.kind === k);
      expect(by('wormwood').length).toBeGreaterThan(100);
      expect(by('mound').length).toBeGreaterThan(20);
      expect(by('bush').length).toBeGreaterThan(30);
      for (const x of all) {
        expect(steppeGround(e, x.x, x.z)).toBe(true);
        expect((e.keep ?? []).some((k) => Math.hypot(k.x - x.x, k.z - x.z) < k.r)).toBe(false);
      }
      for (const w of by('wormwood')) expect(standAt(s, w.x, w.z)).toBeLessThan(EXTRA.gapBelow);
      for (const m of by('mound')) expect(colonyAt(s, m.x, m.z)).toBeGreaterThanOrEqual(EXTRA.colonyMin);
      // islands: most bushes have another bush close by
      const bushes = by('bush');
      const paired = bushes.filter((b) => bushes.some((o) => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < EXTRA.scrubRadius * 2)).length;
      expect(paired / bushes.length).toBeGreaterThan(0.8);
      expect(cellExtras(e, s, 7, -3)).toEqual(cellExtras(e, s, 7, -3));
    });
  }
});

describe('GFX-STEPPE S3: the far grass sea', () => {
  it('covers only steppe ground with the stand field; built in slices equals built at once', () => {
    const wild = { height: () => 2, ok: () => true, density: () => 0, region: () => 'wild', camp: { x: 1e6, z: 0 } };
    const g = farGrid(wild, 9);
    expect(g.n).toBe(Math.floor((FAR.half * 2) / FAR.step) + 1);
    expect(g.quads.length).toBeGreaterThan(1000);
    expect(g.quads.length).toBeLessThan((g.n - 1) ** 2);
    for (let i = 0; i < g.cover.length; i += 97) {
      const x = -FAR.half + (i % g.n) * FAR.step, z = -FAR.half + Math.floor(i / g.n) * FAR.step;
      expect(g.cover[i]).toBeCloseTo(standAt(9, x, z), 5);
    }
    const b = farBuilder(wild, 9);
    let steps = 0;
    while (!b.step(16)) steps++;
    expect(steps).toBeGreaterThan(10);
    expect(b.result().quads).toEqual(g.quads);
    expect(farGrid({ ...wild, region: () => 'forest' }, 9).quads.length).toBe(0);
    expect(farCover({ ...wild, density: () => 0.9 }, 9, 10, 10)).toBe(0);
  });
});
