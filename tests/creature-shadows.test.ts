import { describe, expect, it } from 'vitest';
import { CSHADOW, creatureShadow, creatureShadowsOff, footprintOf, rangeFade, sunK } from '../shared/combat/creature-shadow-model';

const wolf = { length: 1.2, width: 0.5, height: 0.9, yaw: 0, air: 0 };
const noon = { x: 0.2, y: 0.97, z: 0.1, weather: 'clear' };
const dawn = { x: 0.95, y: 0.12, z: 0.1, weather: 'clear' };
const night = { x: -0.5, y: -0.8, z: 0, weather: 'clear' };

describe('CREATURE-SHADOWS model', () => {
  it('a standing wolf always has a contact shadow under it, at night too', () => {
    const n = creatureShadow(wolf, night)!;
    expect(n.alpha).toBeCloseTo(CSHADOW.contact);
    expect(Math.hypot(n.dx, n.dz)).toBe(0);
    expect(n.along).toBeGreaterThan(n.across); // longer than wide, along the body
  });
  it('a low sun throws a longer shadow, away from the sun', () => {
    const hi = creatureShadow(wolf, noon)!, lo = creatureShadow(wolf, dawn)!;
    expect(lo.along).toBeGreaterThan(hi.along);
    expect(lo.dx).toBeLessThan(0); // the sun is at +x: the shadow slides to -x
    expect(Math.hypot(lo.dx, lo.dz)).toBeLessThanOrEqual(CSHADOW.maxStretchH * wolf.height * 0.5 + 1e-6 + 0.01);
  });
  it('clouds take the sun shadow away, storm fully; the contact stays', () => {
    expect(sunK(noon)).toBe(1);
    expect(sunK({ ...noon, weather: 'rain' })).toBeCloseTo(0.25);
    expect(sunK({ ...noon, weather: 'storm' })).toBe(0);
    const s = creatureShadow(wolf, { ...dawn, weather: 'storm' })!;
    expect(Math.hypot(s.dx, s.dz)).toBe(0);
    expect(s.alpha).toBeCloseTo(CSHADOW.contact);
  });
  it('in the air the shadow fades and widens, and is gone high up', () => {
    const g = creatureShadow({ ...wolf, air: 0 }, night)!, a = creatureShadow({ ...wolf, air: 3 }, night)!;
    expect(a.alpha).toBeLessThan(g.alpha * 0.5);
    expect(a.across).toBeGreaterThan(g.across);
    expect(creatureShadow({ ...wolf, air: CSHADOW.airMaxM + 1 }, night)).toBeNull();
  });
  it('fades out toward the edge of its range', () => {
    expect(rangeFade(10)).toBe(1);
    expect(rangeFade(CSHADOW.rangeM)).toBe(0);
    expect(rangeFade(CSHADOW.rangeM - CSHADOW.fadeM / 2)).toBeCloseTo(0.5);
  });
  it('footprint from sockets: a long four-legged body vs an upright one', () => {
    const q = footprintOf({ mouth: [0, 0.6, 0.7], tail: [0, 0.4, -0.6], eyes: [0, 0.75, 0.6] });
    expect(q.length).toBeGreaterThan(1.3);
    expect(q.width).toBeLessThan(q.length);
    const up = footprintOf({ mouth: [0, 1.6, 0.15], tail: [0, 1, 0.05], eyes: [0, 1.7, 0.15] });
    expect(up.length).toBeLessThan(1.3);
    expect(footprintOf({}, 6).height).toBe(6);
  });
  it('?cshadow=0 switches it off', () => {
    expect(creatureShadowsOff('?world=2&cshadow=0')).toBe(true);
    expect(creatureShadowsOff('?cshadow=1')).toBe(false);
  });
});
