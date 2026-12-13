import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phoneWet, wetDarken, wetEnabled, wetRough } from '../client/src/render/phone-wet-model.ts';
import { wetApproach, rainWetTarget } from '../client/src/render/wetness-model.ts';

describe('GX-WET curves', () => {
  it('stays off on Low, software, and ?wet=0', () => {
    expect(phoneWet('low', false, 1)).toBe(0);
    expect(phoneWet('high', true, 1)).toBe(0);
    expect(phoneWet('high', false, 1, false)).toBe(0);
    expect(wetEnabled('high', false, '?wet=0')).toBe(false);
    expect(wetEnabled('high', false, '')).toBe(true);
    expect(wetEnabled('medium', false, '')).toBe(true);
    expect(wetEnabled('low', false, '')).toBe(false);
  });

  it('darkens canvas more than wood more than coat, and glosses roughness', () => {
    expect(wetDarken(1, 1)).toBeCloseTo(0.5, 5);
    expect(wetDarken(2, 1)).toBeCloseTo(0.64, 5);
    expect(wetDarken(3, 1)).toBeCloseTo(0.72, 5);
    expect(wetDarken(1, 0)).toBe(1);
    expect(wetDarken(0, 1)).toBe(1);
    expect(wetRough(1, 1)).toBeCloseTo(0.22, 5);
    expect(wetRough(2, 1)).toBeLessThan(wetRough(2, 0));
    expect(phoneWet('high', false, 1)).toBeGreaterThan(phoneWet('medium', false, 1));
  });

  it('reuses G167 soak-fast / dry-slow, not a second clock', () => {
    const soaked = wetApproach(0, rainWetTarget('rain'), 20);
    expect(soaked).toBeGreaterThan(0.85);
    const minute = wetApproach(1, rainWetTarget('clear'), 60);
    expect(minute).toBeGreaterThan(0.5);
    const threeMin = wetApproach(1, 0, 180);
    expect(threeMin).toBeLessThan(0.3);
  });
});

describe('GX-WET wiring', () => {
  const wet = readFileSync('client/src/render/phone-wet.ts', 'utf8');
  const clima = readFileSync('client/src/render/phone-climate.ts', 'utf8');
  const weather = readFileSync('client/src/render/weather.ts', 'utf8');
  const shelter = readFileSync('client/src/render/starter-shelter.ts', 'utf8');
  const models = readFileSync('client/src/render/models.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const horse = readFileSync('client/src/render/world2/horse-coat.ts', 'utf8');
  const terrain = readFileSync('client/src/render/terrain.ts', 'utf8');

  it('hooks from climate bind + weather.update, zero new main.ts lines', () => {
    expect(clima).toContain('installPhoneWet');
    expect(weather).toContain('syncPhoneWet');
    expect(weather).toContain('uNear');
    expect(main).not.toContain('GROK:wet');
    expect(main).not.toContain('syncPhoneWet');
    expect(main).not.toContain('installPhoneWet');
    expect(wet).toContain('wet=0');
  });

  it('tags tent canvas / bedroll and painted wood, not WORLD terrain or horse-coat.ts', () => {
    expect(shelter).toContain('tfWetKind');
    expect(models).toContain('tfWetKind');
    expect(horse).not.toContain('tfWetKind');
    expect(terrain).not.toContain('tfWetKind');
    expect(wet).toContain('tfwind');
    expect(wet).toContain('gx-ground');
  });

  it('keeps rain streaks/splashes/puddles on the existing WeatherFx group', () => {
    expect(weather).toContain('SPLASH_VERT');
    expect(weather).toContain('PUDDLE_VERT');
    expect(weather).toContain('this.group.add(this.rain, this.rainbow, this.splash, this.puddles)');
    expect(weather).not.toContain('new THREE.Scene');
    expect(wet).not.toContain('PointLight');
    expect(wet).not.toContain('WebGLRenderTarget');
  });
});
