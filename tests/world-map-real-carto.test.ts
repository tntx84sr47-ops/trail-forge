import { describe, expect, it } from 'vitest';
import { CARTO_BRIDGE, CARTO_NONE, CARTO_RIVER, CARTO_ROAD, cartoMarkAt } from '../shared/world/map-relief.ts';
import { createHeightContext } from '../shared/terrain.ts';

/** WORLD MAP-REAL-4: trails / rivers / bridges marked per minimap pixel. */
const road = (d: number, halfWidth = 1.5, surface = 'gravel') => () => ({ d, road: { halfWidth, surface } });
const river = (d: number, depth = -1, width = 6) => () => ({ d, depth, river: { width } });
const none = () => null;

describe('WORLD MAP-REAL-4 cartography marks', () => {
  it('a 3 m trail still marks a 4 m pixel its centre line crosses (no dashed trails)', () => {
    expect(cartoMarkAt(road(2.1), none, 0, 0, 4)).toBe(CARTO_ROAD); // 2.1 < 0.55·4
    expect(cartoMarkAt(road(2.4), none, 0, 0, 4)).toBe(CARTO_NONE);
  });
  it('water or the river ribbon marks a river; a trail over it is a bridge; a ferry surface is a bridge', () => {
    expect(cartoMarkAt(none, river(10, 0.4), 0, 0, 4)).toBe(CARTO_RIVER);
    expect(cartoMarkAt(none, river(2.9), 0, 0, 4)).toBe(CARTO_RIVER); // inside half the width
    expect(cartoMarkAt(none, river(4), 0, 0, 4)).toBe(CARTO_NONE);
    expect(cartoMarkAt(road(0.5), river(1, 0.5), 0, 0, 4)).toBe(CARTO_BRIDGE);
    expect(cartoMarkAt(road(0.5, 1.5, 'bridge_or_ferry'), none, 0, 0, 4)).toBe(CARTO_BRIDGE);
  });
  it('the real v2 world: a 4 m grid round the camp finds trails and a river, and the pixels form lines, not dots', () => {
    const c = createHeightContext(42, 'moontrail', 2);
    const w = c.world2!;
    const n = 160;
    const cell = 4;
    let roads = 0;
    let rivers = 0;
    let joined = 0;
    const m = new Uint8Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) m[j * n + i] = cartoMarkAt((x, z) => w.roadAt(x, z), (x, z) => w.riverAt(x, z), -320 + (i + 0.5) * cell, -320 + (j + 0.5) * cell, cell);
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        const v = m[j * n + i]!;
        if (v === CARTO_ROAD || v === CARTO_BRIDGE) roads++;
        if (v === CARTO_RIVER) rivers++;
        if (v === CARTO_ROAD) {
          let nb = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && m[(j + dj) * n + i + di] === CARTO_ROAD) nb++;
          if (nb >= 1) joined++;
        }
      }
    expect(roads).toBeGreaterThan(100);
    expect(rivers).toBeGreaterThan(50);
    expect(joined / roads).toBeGreaterThan(0.95); // continuous lines
  });
});
