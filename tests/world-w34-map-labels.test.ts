import { describe, expect, it } from 'vitest';
import { placeLabel, type MapBox } from '../shared/world/map-walk.ts';

/** W34 (S-f7f82dc): the map's "You" keeps off the camp / village names. */
const overlaps = (x: number, y: number, w: number, h: number, b: MapBox) => x - w / 2 < b.x1 && x + w / 2 > b.x0 && y - h / 2 < b.y1 && y + h / 2 > b.y0;

describe('W34 placeLabel', () => {
  it('nothing near: below the marker, as before', () => {
    expect(placeLabel(100, 100, 30, 14, [])).toEqual({ x: 100, y: 116 });
  });
  it('the camp name under the marker: goes above', () => {
    const camp: MapBox = { x0: 80, y0: 108, x1: 120, y1: 124 }; // "Camp" right below the player at camp
    const at = placeLabel(100, 100, 30, 14, [camp]);
    expect(at).toEqual({ x: 100, y: 84 });
    expect(overlaps(at.x, at.y, 30, 14, camp)).toBe(false);
  });
  it('names above and below: goes to the side; boxed in everywhere: falls back to below', () => {
    const below: MapBox = { x0: 80, y0: 108, x1: 120, y1: 124 };
    const above: MapBox = { x0: 80, y0: 76, x1: 120, y1: 92 };
    const at = placeLabel(100, 100, 30, 14, [below, above]);
    expect(at).toEqual({ x: 131, y: 100 });
    const all: MapBox = { x0: 0, y0: 0, x1: 300, y1: 300 };
    expect(placeLabel(100, 100, 30, 14, [all])).toEqual({ x: 100, y: 116 });
  });
});
