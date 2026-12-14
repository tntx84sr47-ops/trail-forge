/* WORLD W95 MINIMAP-TRAIL (S-0606372): the pure projection of the family's prints onto the heading-up minimap. */
import { describe, expect, it } from 'vitest';
import { TRAIL, minimapDots } from '../client/src/render/world2/tracks-store.ts';

const W = 120, RANGE = 180;

describe('W95 minimap trail', () => {
  it('a trail walked straight ahead (+z at yaw 0) runs up from the centre, behind the hero down from it', () => {
    const ahead = minimapDots([{ x: 0, z: 30, a: 1 }], 0, 0, 0, RANGE, W)[0];
    expect(ahead.x).toBeCloseTo(W / 2);
    expect(ahead.y).toBeLessThan(W / 2);
    const behind = minimapDots([{ x: 0, z: -30, a: 1 }], 0, 0, 0, RANGE, W)[0];
    expect(behind.y).toBeGreaterThan(W / 2);
  });

  it('turns with the hero (heading-up): facing +x, a point at +x is straight up', () => {
    const d = minimapDots([{ x: 30, z: 0, a: 1 }], 0, 0, Math.PI / 2, RANGE, W)[0];
    expect(d.x).toBeCloseTo(W / 2);
    expect(d.y).toBeLessThan(W / 2);
  });

  it('drops dots past the rim and faded ones; merges dots closer than a pixel', () => {
    expect(minimapDots([{ x: 0, z: RANGE, a: 1 }], 0, 0, 0, RANGE, W)).toHaveLength(0);
    expect(minimapDots([{ x: 0, z: 10, a: TRAIL.minA / 2 }], 0, 0, 0, RANGE, W)).toHaveLength(0);
    // prints 0.72 m apart are ~0.22 px apart at this scale: a 20 m walk is a short dotted line, not 28 stacked dots
    const walk = Array.from({ length: 28 }, (_, k) => ({ x: 0, z: 5 + k * 0.72, a: 1 }));
    const pts = minimapDots(walk, 0, 0, 0, RANGE, W);
    expect(pts.length).toBeGreaterThan(3);
    expect(pts.length).toBeLessThan(10);
  });

  it('keeps each dot\'s visibility for the fade', () => {
    expect(minimapDots([{ x: 0, z: 10, a: 0.5 }], 0, 0, 0, RANGE, W)[0].a).toBe(0.5);
  });
});
