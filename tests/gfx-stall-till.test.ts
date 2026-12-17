import { describe, expect, it } from 'vitest';
import type { PlacedBuild } from '../shared/types.ts';
import { COINS_MAX, coinAt, coinsFor, TILL_BOX, TILLS_MAX, tillKey, tillsNear } from '../client/src/world/stall-till-model.ts';

const stall = (uid: string, x: number, till: number | undefined, extra: Record<string, unknown> = {}) =>
  ({ uid, id: 'crate', x, y: 0, z: 0, rot: 0, ...(till === undefined ? {} : { shop: { name: 'S', prices: {}, till, sold: 0, acc: {}, t: 0 } }), ...extra }) as unknown as PlacedBuild;

describe('GFX-41 the stall till shows its takings', () => {
  it('coins grow with the log of the till; none when empty; capped', () => {
    expect(coinsFor(0)).toBe(0);
    expect(coinsFor(-5)).toBe(0);
    expect(coinsFor(1)).toBe(1);
    expect(coinsFor(50)).toBeGreaterThan(coinsFor(10));
    expect(coinsFor(10)).toBeGreaterThan(coinsFor(2));
    expect(coinsFor(1e6)).toBe(COINS_MAX);
  });

  it('only open player stalls near the focus, nearest first, at most TILLS_MAX; the key follows the coins', () => {
    const list = [stall('a', 3, 10), stall('b', 1, 0), stall('c', 2, undefined), stall('d', 4, 5, { native: true }), stall('e', 5, 5, { id: 'wall' })];
    expect(tillsNear(list, { x: 0, z: 0 }, 20).map((t) => t.b.uid)).toEqual(['b', 'a']);
    const many = Array.from({ length: 10 }, (_, i) => stall(`s${i}`, i, 1));
    expect(tillsNear(many, { x: 0, z: 0 }, 50)).toHaveLength(TILLS_MAX);
    expect(tillKey(tillsNear([stall('a', 0, 0)], { x: 0, z: 0 }, 5))).not.toBe(tillKey(tillsNear([stall('a', 0, 40)], { x: 0, z: 0 }, 5)));
  });

  it('coins lie inside the box, the heap rises over the floor', () => {
    for (let n = 1; n <= COINS_MAX; n++)
      for (let i = 0; i < n; i++) {
        const p = coinAt(i, n);
        expect(Math.abs(p.x)).toBeLessThan(TILL_BOX.w / 2);
        expect(Math.abs(p.z)).toBeLessThan(TILL_BOX.d / 2);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(TILL_BOX.h + 0.06);
      }
    expect(coinAt(COINS_MAX - 1, COINS_MAX).y).toBeGreaterThan(coinAt(0, COINS_MAX).y);
  });
});
