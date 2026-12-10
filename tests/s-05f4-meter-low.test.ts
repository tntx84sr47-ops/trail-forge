// S-05f4d6a: the boss meter ring is drawn ×1.3 on Low graphics (Profile.soft), found by its shape in the art lane's view.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { findMeter, meterScale, METER_LOW_SCALE } from '../client/src/combat/meter-boost.ts';

describe('S-05f4d6a thicker boss meter on Low', () => {
  it('×1.3 only on soft profiles', () => {
    expect(meterScale({ soft: true })).toBe(METER_LOW_SCALE);
    expect(meterScale({ soft: false })).toBe(1);
    expect(meterScale(null)).toBe(1);
  });

  it('the scaled ring still clears the head: its band starts above the top of the body', () => {
    const half = 1.3 / 2; // the plane (boss-view.ts PlaneGeometry(1.3,1.3)), centre at height + 0.65
    const bandInner = 0.72; // the shader discards r < .72
    expect(0.65 - bandInner * half * METER_LOW_SCALE).toBeGreaterThan(0);
  });

  it('finds the meter plane among the view children by its shader uniforms', () => {
    const body = { geometry: { type: 'BufferGeometry' }, material: { uniforms: { t: {}, mode: {} } } };
    const meter = { geometry: { type: 'PlaneGeometry' }, material: { uniforms: { value: {}, mode: {} } } };
    const socket = {};
    expect(findMeter([socket, body, meter])).toBe(meter);
    expect(findMeter([socket, body])).toBeNull();
  });

  it('matches the art lane view as it is (plane 1.3, centre height + .65, band from .72, uniforms value + mode)', () => {
    const src = readFileSync('client/src/mobs/boss-view.ts', 'utf8');
    expect(src).toMatch(/new THREE\.PlaneGeometry\(1\.3,1\.3\)/);
    expect(src).toMatch(/this\.meter\.position\.y=r\.height\+\.65/);
    expect(src).toMatch(/if\(r<\.72\|\|r>\.97\)discard/);
    expect(src).toMatch(/uniforms:\{value:\{value:0\},mode:\{value:1\}\}/);
  });
});
