import { describe, expect, it } from 'vitest';
import { placeLabel, placeLabelAt } from '../shared/world/map-walk.ts';

/** W65 (S-895ddee): a label that prefers its own spot and moves only when it would cover another label. */
describe('W65 placeLabelAt', () => {
  it('keeps the spot when free, else uses placeLabel tries', () => {
    expect(placeLabelAt(100, 100, 40, 12, [])).toEqual({ x: 100, y: 100 });
    const box = { x0: 80, y0: 94, x1: 120, y1: 106 };
    expect(placeLabelAt(100, 100, 40, 12, [box], 16)).toEqual(placeLabel(100, 100, 40, 12, [box], 16));
    const at = placeLabelAt(100, 100, 40, 12, [box], 16);
    expect(at.y - 6 >= box.y1 || at.y + 6 <= box.y0 || at.x - 20 >= box.x1 || at.x + 20 <= box.x0).toBe(true);
  });
});
