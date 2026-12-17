import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { basketAt, wantedAt, wantedKey, BASKETS_MAX, BASKET_STEP } from '../client/src/world/hub-wanted-model.ts';
import { TABLE } from '../client/src/world/hub-stall-model.ts';

const world = (orders: unknown[]) => ({ market: { book: { orders } } }) as unknown as GameState;
const buy = (v: string, item: string, qty: number, pid = 'p1') => ({ v, item, qty, side: 'buy', price: 5, pid });

describe('GFX-30 what the hub buys', () => {
  it('resting buys at this hub by item, most wanted first; sells, other hubs and filled bids left out', () => {
    const st = world([
      buy('meadow', 'wood', 10),
      buy('meadow', 'wood', 5, 'npc:meadow'),
      buy('meadow', 'stone', 20, 'car:meadow'),
      buy('meadow', 'plank', 0),
      buy('ridge', 'ingot', 4),
      { v: 'meadow', item: 'cloth', qty: 9, side: 'sell', price: 5, pid: 'p2' },
    ]);
    expect(wantedAt(st, 'meadow')).toEqual([{ id: 'stone', qty: 20 }, { id: 'wood', qty: 15 }]);
    expect(wantedAt(st, 'ridge')).toEqual([{ id: 'ingot', qty: 4 }]);
  });

  it('no book, no bids, or goods without a look (gear ids) → no basket', () => {
    expect(wantedAt(world([]), 'meadow')).toEqual([]);
    expect(wantedAt({} as GameState, 'meadow')).toEqual([]);
    expect(wantedAt(world([buy('meadow', 'axe', 3)]), 'meadow')).toEqual([]);
  });

  it('at most BASKETS_MAX baskets, centred in front of the table and inside its width; key follows which goods', () => {
    const many = ['wood', 'stone', 'plank', 'ingot', 'rope', 'cloth'].map((id, i) => buy('meadow', id, 10 + i));
    const w = wantedAt(world(many), 'meadow');
    expect(w.length).toBe(BASKETS_MAX);
    const xs = w.map((_, i) => basketAt(i, w.length).x);
    expect(xs[0] + xs[xs.length - 1]).toBeCloseTo(0);
    expect(Math.max(...xs.map(Math.abs))).toBeLessThanOrEqual(TABLE.w / 2);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(BASKET_STEP);
    expect(basketAt(0, 1)).toEqual({ x: 0, z: expect.any(Number) });
    expect(basketAt(0, 1).z).toBeGreaterThan(TABLE.d / 2);
    expect(wantedKey('meadow', w)).toBe(wantedKey('meadow', w.map((x) => ({ ...x, qty: x.qty + 1 }))));
    expect(wantedKey('meadow', w)).not.toBe(wantedKey('meadow', w.slice(1)));
  });
});
