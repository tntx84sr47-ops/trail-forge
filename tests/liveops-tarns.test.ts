import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BOG, bogOf, floorOf, hollowTarn, TARN, tarnDucksOf, tarns, tarnShoreR, type TarnEnv } from '../client/src/render/tarns-model.ts';
import { tarnEnv } from '../client/src/render/tarns-env.ts';

const v2 = (seed: number) => {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return g.state;
};

/** A crater: the floor at (0, 0) (y 60), a crest at 14 m (y 62) with the ground falling away behind it, a notch toward +z (the outlet). */
const bowl = (): TarnEnv => ({
  height: (x, z) => {
    const d = Math.hypot(x, z);
    const h = d < 14 ? 60 + 2 * (d / 14) ** 2 : 62 - (d - 14) * 0.15;
    return h - (z > 0 && Math.abs(x) < 3 ? 0.6 * Math.max(0, 1 - Math.abs(d - 14) / 6) : 0);
  },
  ok: () => true,
  region: () => 'ridge',
  camp: { x: 900, z: 900 },
  keep: [],
  villages: [],
});

describe('GFX-TARNS T1: tarns in the high hollows', () => {
  it('a bowl holds a tarn up to its spill level, its frame toward the outlet', () => {
    const e = bowl();
    expect(floorOf(e, 6, -5)).toEqual(expect.objectContaining({}));
    const f = floorOf(e, 6, -5)!;
    expect(Math.hypot(f.x, f.z)).toBeLessThan(1.5);
    const t = hollowTarn(e, f.x, f.z)!;
    expect(t).not.toBeNull();
    expect(t.depth).toBeGreaterThanOrEqual(TARN.depth);
    expect(Math.abs(Math.sin(t.yaw))).toBeLessThan(0.3); // the outlet lies toward +z
    expect(Math.cos(t.yaw)).toBeGreaterThan(0);
    // the shore is where the ground meets the level, all round
    for (let i = 0; i < TARN.rays; i += 4) {
      const a = (i / TARN.rays) * Math.PI * 2, r = tarnShoreR(t, a), w = a + t.yaw;
      expect(e.height(t.x + Math.sin(w) * (r + 0.6), t.z + Math.cos(w) * (r + 0.6))).toBeGreaterThanOrEqual(t.level - 0.05);
      expect(e.height(t.x + Math.sin(w) * (r - 0.6), t.z + Math.cos(w) * (r - 0.6))).toBeLessThan(t.level);
    }
  });

  it('flat or sloping ground holds none', () => {
    const flat: TarnEnv = { ...bowl(), height: () => 70 };
    expect(hollowTarn(flat, 0, 0)).toBeNull();
    const slope: TarnEnv = { ...bowl(), height: (x) => 70 + x * 0.1 };
    expect(hollowTarn(slope, 0, 0)).toBeNull();
  });

  it('null on v1; on v2 Moontrail a few tarns, high, on good ground, apart, the same every time', () => {
    const g1 = createGame({ seed: 42, worldV: 1 } as never);
    g1.tick(0.25);
    expect(tarnEnv(g1.state)).toBeNull();
    let total = 0;
    for (const seed of [1, 42, 777]) {
      const st = v2(seed), e = tarnEnv(st)!;
      const ts = tarns(e, seed);
      expect(ts.length).toBeLessThanOrEqual(TARN.cap);
      total += ts.length;
      for (const t of ts) {
        expect(t.level).toBeGreaterThan(TARN.minY);
        expect(t.r).toBeGreaterThanOrEqual(TARN.r[0]);
        expect(e.ok(t.x, t.z)).toBe(true);
        expect(Math.hypot(t.x - e.camp.x, t.z - e.camp.z)).toBeGreaterThan(TARN.campClear);
        for (const q of ts) if (q !== t) expect(Math.hypot(q.x - t.x, q.z - t.z)).toBeGreaterThan(q.r + t.r);
      }
      expect(tarns(e, seed)).toEqual(ts);
    }
    expect(total).toBeGreaterThanOrEqual(3);
  });
});

describe('GFX-TARNS T2: the boggy margin and the ducks', () => {
  it('tussocks and cotton grass on the flat shore, in the margin band, none at the outlet; two ducks out on the water', () => {
    const e = bowl();
    const t = hollowTarn(e, 0, 0)!;
    const bog = bogOf(e, t, 7);
    expect(bog.length).toBeGreaterThan(20);
    expect(bog.length).toBeLessThanOrEqual(BOG.cap);
    expect(bog.some((p) => p.kind === 'cotton')).toBe(true);
    expect(bog.some((p) => p.kind === 'tussock')).toBe(true);
    for (const p of bog) {
      const lx = (p.x - t.x) * Math.cos(t.yaw) - (p.z - t.z) * Math.sin(t.yaw), lz = (p.x - t.x) * Math.sin(t.yaw) + (p.z - t.z) * Math.cos(t.yaw);
      const a = Math.atan2(lx, lz), d = Math.hypot(lx, lz), r = tarnShoreR(t, a);
      expect(d).toBeGreaterThanOrEqual(r + BOG.band[0] - 0.01);
      expect(d).toBeLessThanOrEqual(r + BOG.band[1] + 0.01);
      expect(Math.abs(a)).toBeGreaterThan(0.3);
    }
    expect(bogOf(e, t, 7)).toEqual(bog);
    // steep banks hold no bog
    const steep: TarnEnv = { ...e, height: (x, z) => { const d = Math.hypot(x, z); return d < 14 ? 60 + 2 * (d / 14) ** 2 : 62 + (d - 14) * 1.5 - (z > 0 && Math.abs(x) < 3 && d < 16 ? 0.6 : 0); } };
    const ts = hollowTarn(steep, 0, 0);
    if (ts) expect(bogOf(steep, ts, 7).length).toBe(0);
    const ducks = tarnDucksOf(t, 7);
    expect(ducks.length).toBe(t.r >= BOG.duckR ? 2 : 0);
    for (const d of ducks) expect(Math.hypot(d.x, d.z)).toBeLessThan(t.r * 0.6 + 1.5);
  });
});

