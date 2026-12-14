import { describe, expect, it } from 'vitest';
import { BED_Y, BOARD_TOP, cartLoadKey, cartLoadLayout, cartPiecesFor, cartSlots, MAX_CART_PIECES } from '../client/src/world/cart-load-model.ts';

describe('GFX-14 cart load model', () => {
  it('pieces follow the kg: none under 4 kg, ~10 for a full cart of wood, capped', () => {
    expect([0, 3.9, 4, 64, 1000].map(cartPiecesFor)).toEqual([0, 0, 1, 10, 18]);
    for (let kg = 4; kg < 300; kg++) expect(cartPiecesFor(kg + 1)).toBeGreaterThanOrEqual(cartPiecesFor(kg));
  });

  it('an empty or light cart shows nothing; tools and unknown items never show', () => {
    expect(cartLoadLayout(undefined)).toEqual([]);
    expect(cartLoadLayout({})).toEqual([]);
    expect(cartLoadLayout({ wood: 2 })).toEqual([]);
    expect(cartLoadLayout({ axe: 40 })).toEqual([]);
    expect(cartLoadKey({})).toBe('');
  });

  it('a full cart of wood: logs lie along the bed, inside the boards, above the bed floor', () => {
    const p = cartLoadLayout({ wood: 80 });
    expect(p.length).toBe(10);
    for (const q of p) {
      expect(q.shape).toBe('log');
      expect(Math.abs(q.ry)).toBeLessThan(0.1); // along the bed (local x)
      expect(Math.abs(q.x)).toBeLessThan(0.95);
      expect(Math.abs(q.z)).toBeLessThan(0.35);
      expect(q.y).toBeGreaterThan(BED_Y);
    }
    // the first 9 fill the bottom layer, the 10th starts the second
    expect(p.filter((q) => q.y < BED_Y + 0.17).length).toBe(9);
  });

  it('three kinds share the slots, heaviest first; only the heaped top row rises over the boards', () => {
    const p = cartLoadLayout({ stone: 60, wood: 50, fiber: 40, meat: 30 });
    expect(p.length).toBeLessThanOrEqual(MAX_CART_PIECES);
    const shapes = [...new Set(p.map((q) => q.shape))];
    expect(shapes.length).toBe(3);
    const slots = cartSlots();
    expect(slots.length).toBe(MAX_CART_PIECES);
    for (const s of slots.filter((x) => !x.top)) expect(s.y + 0.08).toBeLessThan(BOARD_TOP);
    expect(slots.filter((x) => x.top).every((x) => x.y > BOARD_TOP - 0.1)).toBe(true);
  });

  it('the key changes with the look only', () => {
    expect(cartLoadKey({ wood: 80 })).toBe(cartLoadKey({ wood: 79 }));
    expect(cartLoadKey({ wood: 80 })).not.toBe(cartLoadKey({ wood: 10 }));
  });
});

describe('GFX-14 several kinds keep their own section of the bed', () => {
  it('each kind lies in its own run along the bed, so every kind shows from above', () => {
    const p = cartLoadLayout({ stone: 60, wood: 50 });
    const xs = (shape: string) => p.filter((q) => q.shape === shape).map((q) => q.x);
    const stone = xs('stone'), log = xs('log');
    expect(stone.length).toBeGreaterThan(0);
    expect(log.length).toBeGreaterThan(0);
    // the heaviest kind (stone) fills the front sections, the logs the ones behind: their x ranges do not interleave
    expect(Math.max(...stone)).toBeLessThan(Math.min(...log) + 0.1);
    expect(cartSlots(true).length).toBe(MAX_CART_PIECES);
  });
});
