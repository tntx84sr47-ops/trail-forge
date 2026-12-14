import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { goodsLayout, layoutKey, lookOf, MAX_PIECES, piecesFor, YARD_SIDE, yardLayout, yardSlots, yardTurn } from '../client/src/world/store-goods-model.ts';

describe('GFX-7 goods on crates (model)', () => {
  it('piece count grows with the log of the stock and is capped', () => {
    expect([0, 1, 5, 20, 999].map(piecesFor)).toEqual([0, 1, 4, 7, 7]);
    for (let q = 1; q < 200; q++) expect(piecesFor(q + 1)).toBeGreaterThanOrEqual(piecesFor(q));
  });

  it('shows the three largest plain stocks; tools, gear and unknown items stay hidden', () => {
    const p = goodsLayout([
      { id: 'wood', qty: 40 },
      { id: 'stone', qty: 3 },
      { id: 'ingot', qty: 8 },
      { id: 'flour', qty: 1 },
      { id: 'axe', qty: 1, g: 2, dur: 50 },
      { id: 'no_such_item', qty: 50 },
    ]);
    expect(p).toHaveLength(MAX_PIECES);
    expect(new Set(p.map((x) => x.shape))).toEqual(new Set(['log', 'block', 'stone']));
    expect(p.filter((x) => x.shape === 'log').length).toBeGreaterThan(p.filter((x) => x.shape === 'stone').length);
    expect(p.filter((x) => x.shape === 'stone').length).toBeGreaterThanOrEqual(1);
    expect(goodsLayout([{ id: 'axe', qty: 1, g: 1 }])).toEqual([]);
  });

  it('every piece sits on the crate top, inside its footprint, and the layout is deterministic', () => {
    const slots = [{ id: 'wood', qty: 99 }, { id: 'brick', qty: 99 }, { id: 'hay', qty: 99 }];
    const a = goodsLayout(slots);
    expect(a).toHaveLength(MAX_PIECES);
    for (const x of a) {
      expect(Math.abs(x.x)).toBeLessThan(0.45);
      expect(Math.abs(x.z)).toBeLessThan(0.45);
      expect(x.y).toBeGreaterThan(0);
      expect(x.y).toBeLessThan(0.25);
    }
    expect(goodsLayout(slots)).toEqual(a);
  });

  it('key changes only when the drawn pieces change', () => {
    expect(layoutKey([{ id: 'wood', qty: 30 }])).toBe(layoutKey([{ id: 'wood', qty: 40 }]));
    expect(layoutKey([{ id: 'wood', qty: 1 }])).not.toBe(layoutKey([{ id: 'wood', qty: 5 }]));
    expect(lookOf('wood')?.[0]).toBe('log');
  });

  it('GFX-8: a village stock becomes yard rows (tools and coins hidden)', () => {
    expect(yardSlots({ wood: 24, stone: 12, fiber: 0, food: 40, hide: 4, tools: 2, goods: 3, coins: 20 })).toEqual([
      { id: 'wood', qty: 24 }, { id: 'stone', qty: 12 }, { id: 'vegetables', qty: 40 }, { id: 'hide', qty: 4 }, { id: 'cloth', qty: 3 },
    ]);
    expect(yardSlots(undefined)).toEqual([]);
  });

  it('GFX-8: the yard pile stands beside the barn on two pallets, six stocks at most', () => {
    const side = YARD_SIDE.warehouse!;
    const p = yardLayout(yardSlots({ wood: 24, stone: 12, fiber: 10, food: 40, hide: 4, goods: 3 }), side);
    expect(new Set(p.map((x) => x.color)).size).toBe(6);
    expect(p.length).toBeGreaterThan(12);
    expect(p.length).toBeLessThanOrEqual(2 * MAX_PIECES);
    for (const x of p) {
      expect(x.x).toBeGreaterThan(side - 1);
      expect(x.x).toBeLessThan(side + 1);
      expect(x.x - 0.3).toBeGreaterThan(2.4); // clear of the 4.8 m barn wall
      expect(Math.abs(x.z)).toBeLessThan(2);
      expect(x.s).toBe(2);
    }
    expect(p.some((x) => x.z < 0) && p.some((x) => x.z > 0)).toBe(true);
    expect(yardLayout([{ id: 'wood', qty: 5 }], side).every((x) => x.z < 0)).toBe(true);
  });

  it('GFX-8: the render never creates a store (no nativeStoreOf in the view)', () => {
    const src = readFileSync('client/src/world/store-goods.ts', 'utf8');
    expect(src).not.toMatch(/nativeStoreOf|storeOf\(/);
  });

  it('GFX-8: the yard pile takes the driest side (lake at +x → not +x); a flat village keeps +x', () => {
    expect(yardTurn(0, 0, 0, 2.9, () => 1)).toBe(0);
    const lakeEast = (x: number) => (x > 1.5 ? -0.5 : 1); // water east of the hearth
    const t = yardTurn(0, 0, 0, 2.9, lakeEast);
    expect(t).not.toBe(0);
    const a = t; // the pile centre for that turn lies on dry land
    expect(lakeEast(2.9 * Math.cos(a))).toBe(1);
  });

  it('GFX-8: a side another building stands on is skipped while a free one exists', () => {
    const house = (x: number, z: number) => Math.hypot(x - 2.9, z) < 2; // a house on the +x side
    expect(yardTurn(0, 0, 0, 2.9, () => 1, house)).not.toBe(0);
    expect(yardTurn(0, 0, 0, 2.9, () => 1, () => true)).toBe(0); // all taken: fall back to the terrain rule
  });
});
