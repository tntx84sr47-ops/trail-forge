import { describe, expect, it } from 'vitest';
import { goodsLayout, layoutKey, lookOf, MAX_PIECES, piecesFor } from '../client/src/world/store-goods-model.ts';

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
});
