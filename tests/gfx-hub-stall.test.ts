import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { exchangeHubs } from '../shared/orderbook.ts';
import { hubStalls, offeredAt, stallKey, stallPieces, TABLE } from '../client/src/world/hub-stall-model.ts';

const vb = (id: string, type: string, x: number) => ({ id, type, x, z: 0, rot: 0 });
const world = (orders: unknown[]) =>
  ({
    villages: [
      { id: 'meadow', center: { x: 0, z: 0 }, radius: 20, buildings: [vb('m-h', 'hearth', 0), vb('m-w', 'warehouse', 6), vb('m-m', 'market', 12)] },
      { id: 'ridge', center: { x: 2000, z: 2000 }, radius: 20, buildings: [vb('r-h', 'hearth', 2000), vb('r-w', 'warehouse', 2006)] },
      { id: 'lake', center: { x: -2000, z: 2000 }, radius: 20, buildings: [vb('l-h', 'hearth', -2000)] },
    ],
    market: { book: { orders } },
  }) as unknown as GameState;
const sell = (v: string, item: string, qty: number, pid = 'p1') => ({ v, item, qty, side: 'sell', pid });

describe('GFX-26 the exchange hub shows what is for sale', () => {
  it('sums the unfilled resting sells by hub and item (buys, empty and malformed orders left out)', () => {
    const st = world([sell('meadow', 'wood', 30), sell('meadow', 'wood', 5, 'npc:meadow'), sell('meadow', 'stone', 8, 'car:meadow'), { ...sell('meadow', 'ingot', 4), side: 'buy' }, sell('meadow', 'plank', 0), { side: 'sell' }]);
    expect(offeredAt(st).get('meadow')).toEqual([{ id: 'wood', qty: 35 }, { id: 'stone', qty: 8 }]);
  });

  it('one stall per hub, by its market (else hall / warehouse / hearth); an empty table when nothing is offered', () => {
    const st = world([sell('meadow', 'wood', 3)]);
    const hubs = exchangeHubs(st);
    const stalls = hubStalls(st);
    expect(stalls.map((s) => s.v)).toEqual(hubs);
    expect(hubs).toEqual(['meadow', 'ridge']);
    const m = stalls.find((s) => s.v === 'meadow')!;
    expect([m.id, m.type, m.goods]).toEqual(['m-m', 'market', [{ id: 'wood', qty: 3 }]]);
    // Ridge has no market or hall: its warehouse.
    expect(stalls.find((s) => s.v === 'ridge')!.id).toBe('r-w');
    for (const s of stalls.filter((x) => x.v !== 'meadow')) expect(s.goods).toEqual([]);
    expect(hubStalls(st, { x: 0, z: 0, r: 50 }).every((s) => s.v === 'meadow')).toBe(true);
  });

  it('goods lie on the table top, within it, more pieces for more stock', () => {
    const few = stallPieces([{ id: 'wood', qty: 2 }, { id: 'stone', qty: 2 }]);
    const many = stallPieces([{ id: 'wood', qty: 80 }, { id: 'stone', qty: 40 }]);
    expect(many.length).toBeGreaterThan(few.length);
    for (const p of many) {
      expect(Math.abs(p.x)).toBeLessThan(TABLE.w / 2);
      expect(Math.abs(p.z)).toBeLessThan(TABLE.d / 2);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
    expect(stallPieces([])).toEqual([]);
  });

  it('the key changes with the look of the goods, not with every unit', () => {
    const k = (q: number) => stallKey(hubStalls(world([sell('meadow', 'wood', q)])));
    expect(k(40)).toBe(k(41));
    expect(k(40)).not.toBe(k(2));
  });
});
