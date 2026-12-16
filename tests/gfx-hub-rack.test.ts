import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { itemMax } from '../shared/repair.ts';
import { hookX, NO_RACK, RACK, RACK_MAX, rackItems, rackKey } from '../client/src/world/hub-rack-model.ts';

const lot = (id: string, v: string, row: Record<string, unknown>, t: number) => ({ id, v, pid: 'p1', price: 50, t, exp: 9e9, row });
const world = (lots: unknown[]) => ({ market: { book: { lots } } }) as unknown as GameState;
const SHAPED = new Set(['axe', 'pick', 'bow', 'dart_rifle']);
const has = (id: string) => SHAPED.has(id);

describe('GFX-27 the hub rack: gear for sale', () => {
  it('the lots at this hub with a shaped mesh, newest first, with their grade and condition', () => {
    const max = itemMax('axe' as never, 3 as never, undefined as never);
    const st = world([
      lot('L1', 'meadow', { id: 'axe', uid: 'u1', qty: 1, g: 3, dur: max / 2 }, 10),
      lot('L2', 'meadow', { id: 'pick', uid: 'u2', qty: 1, g: 0 }, 20),
      lot('L3', 'ridge', { id: 'bow', uid: 'u3', qty: 1, g: 1 }, 30),
      lot('L4', 'meadow', { id: 'vest', uid: 'u4', qty: 1, g: 2 }, 40), // no shaped mesh
      lot('L5', 'meadow', { id: 'dart_rifle', uid: 'u5', qty: 1 }, 50), // never on a rack
    ]);
    const r = rackItems(st, 'meadow', has);
    expect(r.map((x) => x.lot)).toEqual(['L2', 'L1']);
    expect(r[1]).toEqual({ lot: 'L1', id: 'axe', g: 3, cond: 0.5 });
    expect(r[0].cond).toBe(1); // no dur recorded: full
    expect(NO_RACK.has('net_gun')).toBe(true);
    expect(rackItems(world([]), 'meadow', has)).toEqual([]);
    expect(rackItems({} as GameState, 'meadow', has)).toEqual([]);
  });

  it('at most RACK_MAX tools, hooks evenly along the bar inside it', () => {
    const many = world(Array.from({ length: 10 }, (_, i) => lot(`L${i}`, 'meadow', { id: 'axe', uid: `u${i}`, qty: 1 }, i)));
    const r = rackItems(many, 'meadow', has);
    expect(r.length).toBe(RACK_MAX);
    expect(r[0].lot).toBe('L9');
    const xs = r.map((_, i) => hookX(i, r.length));
    for (const x of xs) expect(Math.abs(x)).toBeLessThan(RACK.w / 2);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    expect(hookX(0, 1)).toBe(0);
  });

  it('the key changes when a lot comes or goes or its look changes, not otherwise', () => {
    const k = (lots: unknown[]) => rackKey('meadow', rackItems(world(lots), 'meadow', has));
    const a = lot('L1', 'meadow', { id: 'axe', uid: 'u1', qty: 1, g: 2 }, 1);
    const b = lot('L2', 'meadow', { id: 'pick', uid: 'u2', qty: 1 }, 2);
    expect(k([a, b])).toBe(k([b, a]));
    expect(k([a, b])).not.toBe(k([a]));
    expect(k([a])).not.toBe(k([{ ...a, row: { ...a.row, g: 4 } }]));
  });
});
