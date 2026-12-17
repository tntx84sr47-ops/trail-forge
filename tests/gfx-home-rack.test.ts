import { describe, expect, it } from 'vitest';
import { itemMax } from '../shared/repair.ts';
import { HOME_RACK, HOME_RACK_MAX, HOME_RACK_OUT, homeHookX, homeRackItems, homeRackKey, homeRackSpot } from '../client/src/world/home-rack-model.ts';

const SHAPED = new Set(['axe', 'pick', 'bow', 'dart_rifle', 'wood', 'rope']);
const has = (id: string) => SHAPED.has(id);

describe('GFX-37 your tools on the rack at home', () => {
  it('shaped tools in the crate hang, broken first, then by grade; goods and firearms never', () => {
    const max = itemMax('axe' as never, 2 as never, undefined as never);
    const r = homeRackItems(
      [
        { id: 'wood', qty: 40 }, // has a hand mesh, but is goods
        { id: 'rope', uid: 'r1', qty: 3 },
        { id: 'pick', uid: 'p1', qty: 1, g: 0 },
        { id: 'axe', uid: 'a1', qty: 1, g: 2, dur: max / 2 },
        { id: 'axe', uid: 'a2', qty: 1, g: 1, dur: 0 },
        { id: 'dart_rifle', uid: 'd1', qty: 1 },
        { id: 'vest', uid: 'v1', qty: 1, g: 3 },
      ],
      has,
    );
    expect(r.map((x) => x.key)).toEqual(['a2:0', 'a1:0', 'p1:0']);
    expect(r[0]).toMatchObject({ id: 'axe', broken: true, cond: 0 });
    expect(r[1]).toMatchObject({ id: 'axe', g: 2, cond: 0.5, broken: false });
    expect(r[2]).toMatchObject({ cond: 1, broken: false });
    expect(homeRackItems([{ id: 'wood', qty: 5 }], has)).toEqual([]);
  });

  it('at most HOME_RACK_MAX, hooks inside the bar, key changes with the look', () => {
    const rows = Array.from({ length: 9 }, (_, i) => ({ id: 'pick', uid: `p${i}`, qty: 1 }));
    const r = homeRackItems(rows, has);
    expect(r).toHaveLength(HOME_RACK_MAX);
    for (let i = 0; i < r.length; i++) expect(Math.abs(homeHookX(i, r.length))).toBeLessThan(HOME_RACK.w / 2);
    expect(homeHookX(0, 1)).toBe(0);
    const k1 = homeRackKey('c1', r);
    const broken = homeRackItems([...rows.slice(1), { id: 'pick', uid: 'p0', qty: 1, dur: 0 }], has);
    expect(homeRackKey('c1', broken)).not.toBe(k1);
  });

  it('the rack stands beside the crate on a clear side', () => {
    const crate = { uid: 'c', x: 10, z: 20, rot: 0 };
    const s0 = homeRackSpot(crate, [crate]);
    expect(Math.hypot(s0.x - 10, s0.z - 20)).toBeCloseTo(HOME_RACK_OUT);
    expect(s0.x).toBeGreaterThan(10);
    // A wall piece right on the +x side: the rack moves to the −x side.
    const s1 = homeRackSpot(crate, [crate, { uid: 'w', x: 10 + HOME_RACK_OUT, z: 20 }]);
    expect(s1.x).toBeLessThan(10);
    // A village house next to it blocks a wider ring.
    const s2 = homeRackSpot(crate, [crate, { uid: 'h', x: 13.5, z: 20, native: true }]);
    expect(s2.x).toBeLessThan(10.01);
  });
});
