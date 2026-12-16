/**
 * WORLD W130 — map labels on a crowded map (shared/world/map-walk.ts placeLabel): a free spot still wins first; when
 * every try touches a box, the label takes the spot covered least, not the first one (below the mark), which on the
 * family map sat right on the «Camp» name (W34's e2e went red once villages and the brook crowded the camp).
 */
import { describe, expect, it } from 'vitest';
import { placeLabel } from '../shared/world/map-walk.ts';

describe('W130 placeLabel fallback', () => {
  it('a free spot is taken as before', () => {
    expect(placeLabel(100, 100, 20, 10, [])).toEqual({ x: 100, y: 116 });
    // below is taken: above
    expect(placeLabel(100, 100, 20, 10, [{ x0: 80, y0: 108, x1: 120, y1: 124 }])).toEqual({ x: 100, y: 84 });
  });

  it('all tries touched: the least covered, not the one right on the name below', () => {
    const camp = { x0: 70, y0: 105, x1: 130, y1: 127 }; // the «Camp» name under the mark
    const ring = [
      camp,
      { x0: 70, y0: 76, x1: 130, y1: 92 }, // above
      { x0: 112, y0: 90, x1: 160, y1: 110 }, // right
      { x0: 40, y0: 90, x1: 88, y1: 110 }, // left
      { x0: 70, y0: 126, x1: 130, y1: 140 }, // 2 below
      { x0: 95, y0: 64, x1: 105, y1: 70 }, // 2 above: a small mark only
    ];
    const at = placeLabel(100, 100, 20, 10, ring);
    expect(at).not.toEqual({ x: 100, y: 116 });
    expect(at).toEqual({ x: 100, y: 68 });
  });
});
