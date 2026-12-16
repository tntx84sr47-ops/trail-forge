/**
 * GFX-HAYMAKING H1–H2 (client/src/render/haymaking-model.ts, no three import): hay meadows a short walk out of the
 * villages on level good ground clear of the crop fields, the camp, the keep circles, the villages, the circles to
 * avoid and each other; part mown, the cut hay in windrows and haycocks on the mown swaths only; one rick per village
 * by its nearest meadow; deterministic per world; ?haymaking=0 turns it off.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { HAY, RACK, hayRacks, hayRows, haymakingOn, inMeadow, meadowPoints, meadows, mowersRest, ricks, swaths } from '../client/src/render/haymaking-model.ts';
import { insideField } from '../client/src/render/fields-model.ts';
import { partAt } from '../client/src/render/woodcraft-model.ts';
import { woodEnv } from '../client/src/render/woodcraft-env.ts';
import { wallEnv } from '../client/src/render/quarry-env.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: woodEnv(g.state)!, fields: wallEnv(g.state)?.fields ?? [], seed: g.state.seed };
}

describe('GFX-HAYMAKING', () => {
  it('H1: meadows by the villages on level good ground, clear of the fields and each other', () => {
    for (const seed of [1, 42, 777]) {
      const { e, fields, seed: s2 } = env(seed);
      const ms = meadows(e, s2, fields);
      expect(ms.length).toBeGreaterThanOrEqual(3);
      for (const m of ms) {
        const v = e.villages.find((w) => w.id === m.village)!;
        const d = Math.hypot(m.x - v.x, m.z - v.z);
        expect(d).toBeGreaterThanOrEqual(v.r + HAY.dMin - 0.01);
        expect(d).toBeLessThanOrEqual(v.r + HAY.dMax + 0.01);
        expect(ms.filter((o) => o.village === m.village).length).toBeLessThanOrEqual(HAY.perVillage);
        let lo = Infinity, hi = -Infinity;
        for (const [lx, lz] of meadowPoints(m.len, m.wid)) {
          const p = partAt(m, lx, lz);
          expect(e.ok(p.x, p.z)).toBe(true);
          for (const f of fields) expect(insideField(f, p.x, p.z, HAY.fieldMargin)).toBe(false);
          lo = Math.min(lo, e.height(p.x, p.z));
          hi = Math.max(hi, e.height(p.x, p.z));
        }
        expect(hi - lo).toBeLessThanOrEqual(HAY.relief + 0.01);
        expect(Math.hypot(m.x - e.camp.x, m.z - e.camp.z)).toBeGreaterThan(HAY.campClear);
        // no two meadows overlap
        for (const o of ms) if (o !== m) for (const [lx, lz] of meadowPoints(o.len, o.wid)) {
          const p = partAt(o, lx, lz);
          expect(inMeadow(m, p.x, p.z)).toBe(false);
        }
      }
      expect(meadows(e, s2, fields)).toEqual(ms);
    }
  });

  it('H1: the cut hay lies on the mown swaths only; the oldest rows are cocked', () => {
    const { e, fields, seed } = env(42);
    for (const m of meadows(e, seed, fields)) {
      const { n, mown } = swaths(m);
      expect(mown).toBeLessThanOrEqual(n);
      const edge = -m.wid / 2 + mown * HAY.swath;
      const { windrows, cocks } = hayRows(m);
      for (const r of windrows) {
        expect(r.x).toBeLessThan(edge);
        expect(r.z0).toBeGreaterThanOrEqual(-m.len / 2);
        expect(r.z1).toBeLessThanOrEqual(m.len / 2);
      }
      for (const c of cocks) {
        expect(c.x).toBeLessThan(edge + 0.3);
        expect(Math.abs(c.z)).toBeLessThanOrEqual(m.len / 2);
        // cocks are on the older (lower x) rows than any windrow
        for (const r of windrows) expect(c.x).toBeLessThan(r.x);
      }
    }
  });

  it('H2: one rick per village with a meadow, just outside its nearest meadow', () => {
    for (const seed of [1, 42]) {
      const { e, fields, seed: s2 } = env(seed);
      const ms = meadows(e, s2, fields);
      const rs = ricks(e, ms);
      const vs = new Set(ms.map((m) => m.village));
      expect(rs.length).toBe(vs.size);
      for (const r of rs) {
        expect(e.ok(r.x, r.z)).toBe(true);
        const near = ms.filter((m) => m.village === r.village).sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z))[0]!;
        expect(inMeadow(near, r.x, r.z)).toBe(false);
        expect(inMeadow(near, r.x, r.z, HAY.rick.out + 0.5)).toBe(true);
      }
    }
  });

  it('H3: racks outside each meadow\'s unmown side on good ground; the tools on the mown edge', () => {
    let n = 0;
    for (const seed of [1, 42, 777]) {
      const { e, fields, seed: s2 } = env(seed);
      for (const m of meadows(e, s2, fields)) {
        const rs = hayRacks(e, m);
        expect(rs.length).toBeLessThanOrEqual(m.len >= RACK.longMeadow ? 2 : 1);
        n += rs.length;
        for (const r of rs) {
          expect(e.ok(r.x, r.z)).toBe(true);
          expect(inMeadow(m, r.x, r.z)).toBe(false);
          expect(inMeadow(m, r.x, r.z, RACK.out + 0.1)).toBe(true);
          // on the unmown side (+x of the meadow's frame)
          expect((r.x - m.x) * Math.cos(m.yaw) - (r.z - m.z) * Math.sin(m.yaw)).toBeGreaterThan(m.wid / 2);
        }
        const t = mowersRest(m);
        expect(inMeadow(m, t.x, t.z)).toBe(true);
      }
    }
    expect(n).toBeGreaterThanOrEqual(4);
  });

  it('off with ?haymaking=0', () => {
    expect(haymakingOn('')).toBe(true);
    expect(haymakingOn('?haymaking=0')).toBe(false);
  });
});
