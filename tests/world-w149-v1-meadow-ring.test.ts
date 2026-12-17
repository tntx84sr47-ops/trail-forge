import { describe, expect, it } from 'vitest';
import { MeadowCells, V1_MEADOW_RING, cellBlades, ringFade, type RingBlade } from '../client/src/render/world2/v1-meadow-ring-core';

const R = V1_MEADOW_RING;

describe('W149 V1-MEADOW-RING core', () => {
  it('a cell always holds the same blades, inside the cell, with the right density', () => {
    const a = cellBlades(12, -7, 42, 9), b = cellBlades(12, -7, 42, 9);
    expect(a).toEqual(b);
    expect(a).toHaveLength(9);
    for (const x of a) {
      expect(x.x).toBeGreaterThanOrEqual(12); expect(x.x).toBeLessThan(13);
      expect(x.z).toBeGreaterThanOrEqual(-7); expect(x.z).toBeLessThan(-6);
      expect(x.s).toBeGreaterThanOrEqual(R.s[0]); expect(x.s).toBeLessThanOrEqual(R.s[1]);
    }
    expect(cellBlades(12, -7, 43, 9)).not.toEqual(a); // another world, another meadow
    let n = 0;
    for (let i = 0; i < 400; i++) n += cellBlades(i, 3, 1, 2.5).length;
    expect(n / 400).toBeGreaterThan(2.35); // fractional density on average
    expect(n / 400).toBeLessThan(2.65);
  });

  it('blades shrink to nothing at the ring edge', () => {
    expect(ringFade(0)).toBe(1);
    expect(ringFade(R.fadeFrom)).toBe(1);
    expect(ringFade((R.fadeFrom + R.r) / 2)).toBeCloseTo(0.5, 5);
    expect(ringFade(R.r)).toBe(0);
  });

  it('the ring holds the kept blades round the hero, nearest first, and re-lays without reshuffling', () => {
    const cells = new MeadowCells(7, 6, (b: RingBlade) => !(b.x > 0 && b.x < 2)); // a 2 m strip kept clear
    const got: RingBlade[] = [];
    const n = cells.ring(0.3, 0.3, R.max, (b) => got.push(b));
    expect(n).toBe(got.length);
    const area = Math.PI * R.r * R.r;
    expect(n).toBeGreaterThan(area * 6 * 0.8);
    expect(n).toBeLessThan(area * 6);
    expect(got.some((b) => b.x > 0 && b.x < 2)).toBe(false);
    for (const b of got) expect(Math.hypot(b.x - 0.3, b.z - 0.3)).toBeLessThan(R.r);
    expect(Math.hypot(got[0].x - 0.3, got[0].z - 0.3)).toBeLessThan(2); // nearest first
    const built = cells.built;
    const again: RingBlade[] = [];
    cells.ring(1.3, 0.3, R.max, (b) => again.push(b));
    expect(cells.built - built).toBeLessThan(60); // only the new edge cells are worked out
    const key = (b: RingBlade) => `${b.x.toFixed(5)},${b.z.toFixed(5)}`;
    const first = new Set(got.map(key));
    const shared = again.filter((b) => first.has(key(b))).length;
    expect(shared / again.length).toBeGreaterThan(0.9); // the same blades stay where they were
  });

  it('respects the blade cap and forgets cells far behind', () => {
    const cells = new MeadowCells(3, 12, () => true);
    expect(cells.ring(0, 0, 500, () => {})).toBe(500);
    cells.ring(0, 0, R.max, () => {});
    const near = cells.size;
    cells.ring(200, 0, R.max, () => {});
    expect(cells.size).toBeLessThanOrEqual(near + 10);
  });
});
