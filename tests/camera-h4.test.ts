import { describe, it, expect } from 'vitest';
import { pushOutOfBodies, distToBody, MIN_CHARACTER_DIST } from '../client/src/camera/bodies';

class V {
  constructor(public x: number, public y: number, public z: number) {}
  set(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  clone() {
    return new V(this.x, this.y, this.z);
  }
}

describe('H4 camera keeps >= 1.2 m from characters', () => {
  it('pushes a camera inside a head back out', () => {
    const body = { x: 0, y: 0, z: 0, h: 1.85 };
    const cam = new V(0.1, 1.7, 0.05);
    expect(distToBody(cam, body)).toBeLessThan(0.5);
    pushOutOfBodies(cam, [body]);
    expect(distToBody(cam, body)).toBeGreaterThanOrEqual(MIN_CHARACTER_DIST - 1e-3);
  });
  it('handles several overlapping characters', () => {
    const bodies = [
      { x: 0, y: 0, z: 0, h: 1.85 },
      { x: 0.8, y: 0, z: 0.3, h: 1.85 },
      { x: -0.7, y: 0, z: 0.5, h: 1.2 },
    ];
    const cam = new V(0.1, 1.4, 0.2);
    pushOutOfBodies(cam, bodies, MIN_CHARACTER_DIST, 12);
    for (const b of bodies) expect(distToBody(cam, b)).toBeGreaterThanOrEqual(MIN_CHARACTER_DIST - 0.05);
  });
  it('leaves a distant camera untouched', () => {
    const cam = new V(5, 2, 5);
    const before = cam.clone();
    expect(pushOutOfBodies(cam, [{ x: 0, y: 0, z: 0, h: 1.85 }])).toBe(false);
    expect([cam.x, cam.y, cam.z]).toEqual([before.x, before.y, before.z]);
  });
});
