/**
 * WORLD W144 V1-SIGN-TEXT — the family world's sign atlas rows (client/src/render/world2/v1-sign-rows.ts, pure): each row
 * in its board's own shape, stacked without gaps; very many rows shrink evenly within a phone's texture size.
 */
import { describe, expect, it } from 'vitest';
import { SIGN_ROWS, rowStretch, signRows } from '../client/src/render/world2/v1-sign-rows.ts';

describe('W144 v1 sign text', () => {
  it('rows take their board shapes, stacked from the top', () => {
    const areas = [{ w: 1.3, h: 0.31 }, { w: 1.3, h: 0.25 }, { w: 0.87, h: 0.19 }, { w: 0.87, h: 0.19 }];
    const L = signRows(areas);
    expect(L.W).toBe(SIGN_ROWS.width);
    expect(L.rows.map((r) => r.h)).toEqual([122, 98, 112, 112]);
    let y = 0;
    for (const r of L.rows) { expect(r.y).toBe(y); y += r.h; }
    expect(L.H).toBe(y);
    for (const [i, r] of L.rows.entries()) expect(rowStretch(r, L.W, areas[i]!)).toBeLessThan(0.01);
    // the old 8:1 rows drew these letters ~1.7x too tall
    expect(rowStretch({ h: 64 }, 512, areas[0]!)).toBeGreaterThan(0.8);
  });

  it('many rows shrink evenly under the cap; odd boards are clamped', () => {
    const areas = Array.from({ length: 60 }, () => ({ w: 1.3, h: 0.31 }));
    const L = signRows(areas);
    expect(L.H).toBeLessThanOrEqual(SIGN_ROWS.maxH);
    expect(L.W).toBeLessThan(SIGN_ROWS.width);
    for (const [i, r] of L.rows.entries()) expect(rowStretch(r, L.W, areas[i]!)).toBeLessThan(0.03);
    expect(signRows([{ w: 2, h: 0.01 }]).rows[0]!.h).toBe(SIGN_ROWS.minRow);
    expect(signRows([{ w: 0.1, h: 2 }]).rows[0]!.h).toBe(SIGN_ROWS.maxRow);
    expect(signRows([])).toEqual({ W: SIGN_ROWS.width, H: 1, rows: [] });
  });
});
