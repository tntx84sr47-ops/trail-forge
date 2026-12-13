import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phoneFire } from '../client/src/render/phone-fire-model.ts';

describe('GX-FIRE campfire fill curve', () => {
  it('stays off on Low, software, the kill switch, day, and far away', () => {
    expect(phoneFire('low', false, 1, 4)).toBe(0);
    expect(phoneFire('high', true, 1, 4)).toBe(0);
    expect(phoneFire('ultra', false, 1, 4, false)).toBe(0);
    expect(phoneFire('high', false, 0, 4)).toBe(0);
    expect(phoneFire('high', false, 1, 20)).toBe(0);
  });

  it('peaks at night next to the hearth and grows with the tier', () => {
    const med = phoneFire('medium', false, 1, 4);
    const high = phoneFire('high', false, 1, 4);
    const ultra = phoneFire('ultra', false, 1, 4);
    expect(med).toBeGreaterThan(0.7);
    expect(high).toBeGreaterThan(med);
    expect(ultra).toBeGreaterThan(high);
    expect(ultra).toBeLessThanOrEqual(1.35);
    expect(phoneFire('high', false, 1, 12)).toBeLessThan(high);
    expect(phoneFire('high', false, 0.5, 4)).toBeLessThan(high);
  });
});

describe('GX-FIRE wiring', () => {
  const glsl = readFileSync('client/src/render/phone-fire.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');

  it('patches the existing lighting chunk and does not add a pass, a target, or a light', () => {
    expect(glsl).toContain('lights_fragment_end');
    expect(glsl).toContain('TF_PHONE_FIRE');
    expect(glsl).toContain('tfFirePos');
    expect(glsl).not.toContain('WebGLRenderTarget');
    expect(glsl).not.toContain('EffectComposer');
    expect(glsl).not.toContain('new THREE.PointLight');
  });

  it('is hooked from main and has the off switch', () => {
    expect(main).toContain('installPhoneFire()');
    expect(main).toContain('syncPhoneFire(');
    expect(main).toContain('GROK:fire');
    expect(glsl).toContain('fire=0');
  });
});
