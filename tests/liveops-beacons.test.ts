/**
 * GFX-BEACONS B1–B2 (client/src/render/beacons-model.ts, no three import): one beacon per village at most, on high
 * ground above it (a top or a brow the ground falls away from toward home), below the snow, on a gentle crown of good
 * ground clear of the camp, the keep circles, the villages, the circles to avoid and each other; deterministic per
 * world; a different set lit on different nights; ?beacons=0 turns it off.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BEACON, BEACON_PARTS, beaconLit, beacons, beaconsOn, isTop } from '../client/src/render/beacons-model.ts';
import { partAt } from '../client/src/render/woodcraft-model.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-BEACONS', () => {
  it('B1: beacons on the high ground above the villages, below the snow, on a gentle crown', () => {
    let total = 0;
    for (const seed of [1, 42, 777]) {
      const { e, seed: s2 } = env(seed);
      const bs = beacons(e, s2);
      total += bs.length;
      expect(bs.length).toBeGreaterThanOrEqual(2);
      for (const b of bs) {
        const v = e.villages.find((w) => w.id === b.village)!;
        const d = Math.hypot(b.x - v.x, b.z - v.z);
        expect(d).toBeGreaterThanOrEqual(v.r + BEACON.dMin - 0.01);
        expect(d).toBeLessThanOrEqual(v.r + BEACON.dMax + 0.01);
        expect(b.y).toBeLessThanOrEqual(BEACON.maxY);
        expect(b.y).toBeGreaterThanOrEqual(e.height(v.x, v.z) + BEACON.above);
        // +z of its frame looks home
        expect(Math.abs(Math.atan2(v.x - b.x, v.z - b.z) - b.yaw)).toBeLessThan(1e-9);
        expect(isTop(e, b.x, b.z, b.yaw)).toBe(true);
        let lo = Infinity, hi = -Infinity;
        for (const [lx, lz] of BEACON_PARTS) {
          const p = partAt(b, lx, lz);
          expect(e.ok(p.x, p.z)).toBe(true);
          lo = Math.min(lo, e.height(p.x, p.z));
          hi = Math.max(hi, e.height(p.x, p.z));
        }
        expect(hi - lo).toBeLessThanOrEqual(BEACON.crown + 0.01);
        expect(Math.hypot(b.x - e.camp.x, b.z - e.camp.z)).toBeGreaterThanOrEqual(BEACON.campClear);
        for (const o of bs) if (o !== b) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThanOrEqual(BEACON.gap);
        // the ground falls away toward home: 22 m out toward the village is lower by the rise
        const t = partAt(b, 0, BEACON.rings[BEACON.rings.length - 1]!);
        expect(e.height(t.x, t.z)).toBeLessThanOrEqual(b.y - BEACON.rise + 1e-6);
      }
      expect(beacons(e, s2)).toEqual(bs);
      expect(bs.filter((b) => bs.filter((o) => o.village === b.village).length > 1)).toEqual([]);
    }
    expect(total).toBeGreaterThanOrEqual(7);
  });

  it('B1: the circles to avoid are kept clear', () => {
    const { e, seed } = env(42);
    const bs = beacons(e, seed);
    const avoid = bs.map((b) => ({ x: b.x, z: b.z, r: 30 }));
    for (const b of beacons(e, seed, undefined, avoid)) for (const a of avoid) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(a.r + 8 - 0.01);
  });

  it('B2: about BEACON.lit of them lit on a night, a different set on different nights', () => {
    const { e, seed } = env(1);
    const bs = beacons(e, seed);
    let lit = 0, n = 0;
    const sets = new Set<string>();
    for (let night = 0; night < 60; night++) {
      const s = bs.map((b) => (beaconLit(b, night) ? 1 : 0));
      sets.add(s.join(''));
      lit += s.reduce((a, c) => a + c, 0 as number);
      n += bs.length;
    }
    expect(lit / n).toBeGreaterThan(BEACON.lit - 0.2);
    expect(lit / n).toBeLessThan(BEACON.lit + 0.2);
    expect(sets.size).toBeGreaterThan(2);
  });

  it('off with ?beacons=0', () => {
    expect(beaconsOn('')).toBe(true);
    expect(beaconsOn('?beacons=0')).toBe(false);
  });
});
