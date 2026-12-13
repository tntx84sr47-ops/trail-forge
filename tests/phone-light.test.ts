import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phoneLight } from '../client/src/render/phone-light-model.ts';

const noon = { night: 0, gold: 0, gloom: 0 };
const gold = { night: 0.04, gold: 1, gloom: 0 };
const night = { night: 1, gold: 0, gloom: 0 };
const storm = { night: 0, gold: 0, gloom: 1 };

describe('GX-LIGHT phone light curve', () => {
  it('stays off on Low, software, battery saver, and ?light=0', () => {
    expect(phoneLight('low', false, noon)).toEqual({ wrap: 0, rim: 0, warm: 0 });
    expect(phoneLight('high', true, noon)).toEqual({ wrap: 0, rim: 0, warm: 0 });
    expect(phoneLight('ultra', false, gold, false)).toEqual({ wrap: 0, rim: 0, warm: 0 });
  });

  it('grows with the tier, warms at golden hour, and quiets in a storm or at night', () => {
    const med = phoneLight('medium', false, noon);
    const high = phoneLight('high', false, noon);
    const ultra = phoneLight('ultra', false, noon);
    expect(med.rim).toBeGreaterThan(0);
    expect(high.rim).toBeGreaterThan(med.rim);
    expect(ultra.rim).toBeGreaterThan(high.rim);
    expect(high.wrap).toBeGreaterThan(0);
    expect(high.rim).toBeLessThanOrEqual(0.55);
    expect(high.wrap).toBeLessThanOrEqual(0.4);

    const g = phoneLight('high', false, gold);
    expect(g.rim).toBeGreaterThan(high.rim);
    expect(g.warm).toBeGreaterThan(0.9);

    const n = phoneLight('high', false, night);
    expect(n.rim).toBeLessThan(high.rim);
    expect(n.wrap).toBeLessThan(high.wrap);

    const s = phoneLight('high', false, storm);
    expect(s.rim).toBeLessThan(high.rim);
    expect(s.wrap).toBeGreaterThan(high.wrap);
  });

  it('locks the high-noon numbers', () => {
    expect(phoneLight('high', false, noon)).toEqual({ wrap: 0.22, rim: 0.36, warm: 0 });
  });
});

describe('GX-LIGHT wiring', () => {
  const glsl = readFileSync('client/src/render/phone-light.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');

  it('patches the existing lighting chunk and does not add a pass or a target', () => {
    expect(glsl).toContain('lights_fragment_end');
    expect(glsl).toContain('geometryNormal');
    expect(glsl).toContain('geometryViewDir');
    expect(glsl).toContain('#ifdef TF_PHONE_LIGHT');
    expect(glsl).not.toContain('WebGLRenderTarget');
    expect(glsl).not.toContain('EffectComposer');
    expect(glsl).not.toContain('InstancedMesh');
  });

  it('is hooked from main in the GROK block, with the off switch', () => {
    expect(main).toContain('installPhoneLight()');
    expect(main).toContain('syncPhoneLight(');
    expect(main).toContain('GROK:light');
    expect(glsl).toContain('light=0');
  });
});
