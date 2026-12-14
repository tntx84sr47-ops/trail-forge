/* WORLD W94 BOAT-MOORING (S-722b7c9): pure rules (client/src/render/world2/boat-mooring-model.ts imports no three). */
import { describe, expect, it } from 'vitest';
import { MOOR, cleatAt, leftEmpty, mooringLine, type MoorBoat } from '../client/src/render/world2/boat-mooring-model.ts';

const boat = (o: Partial<MoorBoat> = {}): MoorBoat => ({ x: 0, z: 0, yaw: 0, owner: 'p1', rower: null, passenger: null, ...o });
// a pier edge along +z at x = 1.9 with posts every 2.5 m
const posts = [-5, -2.5, 0, 2.5, 5].map((z) => ({ x: 1.9, y: 0.6, z }));

describe('W94 boat mooring', () => {
  it('an empty player boat beside a pier is tied from its nearer cleat to the nearest post', () => {
    const ml = mooringLine(boat({ z: 1.2 }), posts)!; // bow cleat at z 2.75 → post at z 2.5
    expect(ml).not.toBeNull();
    expect(ml.tie.z).toBe(2.5);
    expect(ml.cleat.z).toBeCloseTo(1.2 + MOOR.bow);
    expect(ml.len).toBeLessThanOrEqual(MOOR.reach);
  });

  it('the stern ties when it is the closer end', () => {
    const ml = mooringLine(boat({ z: 6.6 }), posts)!; // stern cleat at z 5.0 → post at z 5
    expect(ml.cleat.z).toBeCloseTo(6.6 + MOOR.stern);
    expect(ml.tie.z).toBe(5);
  });

  it('nobody ties a boat that is being rowed, carries a passenger, is the village ferry or lies out on the lake', () => {
    expect(mooringLine(boat({ rower: 'p1' }), posts)).toBeNull();
    expect(mooringLine(boat({ passenger: 'p2' }), posts)).toBeNull();
    expect(mooringLine(boat({ owner: 'village:lakeside' }), posts)).toBeNull();
    expect(mooringLine(boat({ x: -6 }), posts)).toBeNull();
    expect(leftEmpty(boat())).toBe(true);
  });

  it('cleats follow the boat heading (bow along +z at yaw 0, along +x at yaw π/2)', () => {
    expect(cleatAt({ x: 0, z: 0, yaw: 0 }, MOOR.bow).z).toBeCloseTo(MOOR.bow);
    const c = cleatAt({ x: 0, z: 0, yaw: Math.PI / 2 }, MOOR.bow);
    expect(c.x).toBeCloseTo(MOOR.bow);
    expect(c.z).toBeCloseTo(0);
  });
});
