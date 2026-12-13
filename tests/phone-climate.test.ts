import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  climateEnabled,
  humidity,
  phoneCloud,
  phoneCloudShadow,
  phoneHaze,
  phoneWaterRain,
  sunDay,
} from '../client/src/render/phone-climate-model.ts';

describe('GX-CLIMATE curves', () => {
  it('stays off on Low, software, and ?climate=0', () => {
    expect(phoneCloud('low', false, 0.45, 'clear')).toBe(0);
    expect(phoneHaze('high', true, 0.72, 'clear', 0)).toBe(0);
    expect(phoneCloudShadow('ultra', false, 0.45, 'clear', false)).toBe(0);
    expect(phoneWaterRain('high', false, 1, false)).toBe(0);
    expect(climateEnabled('high', false, '?climate=0')).toBe(false);
    expect(climateEnabled('high', false, '')).toBe(true);
    expect(climateEnabled('low', false, '')).toBe(false);
  });

  it('humidity follows weather and leftover wet', () => {
    expect(humidity('clear', 0)).toBeCloseTo(0.12, 5);
    expect(humidity('rain', 0)).toBeGreaterThan(humidity('clear', 0));
    expect(humidity('fog', 0)).toBe(1);
    expect(humidity('clear', 1)).toBeGreaterThan(humidity('clear', 0));
  });

  it('dome clouds are visible by day, thinner at night, thicker in rain', () => {
    const noon = phoneCloud('high', false, 0.5, 'clear');
    const night = phoneCloud('high', false, 0.02, 'clear');
    const rain = phoneCloud('high', false, 0.5, 'rain');
    expect(noon).toBeGreaterThan(0.4);
    expect(night).toBeGreaterThan(0.15);
    expect(night).toBeLessThan(noon);
    expect(rain).toBeGreaterThan(noon);
    expect(phoneCloud('medium', false, 0.5, 'clear')).toBeLessThan(noon);
  });

  it('ground shadows need daylight and fade in rain', () => {
    expect(phoneCloudShadow('high', false, 0.02, 'clear')).toBe(0);
    const day = phoneCloudShadow('high', false, 0.5, 'clear');
    expect(day).toBeGreaterThan(0.8);
    expect(phoneCloudShadow('high', false, 0.5, 'rain')).toBeLessThan(day);
  });

  it('3D haze is humidity-led and a little stronger at dusk than noon', () => {
    const noon = phoneHaze('high', false, 0.5, 'clear', 0);
    const dusk = phoneHaze('high', false, 0.72, 'clear', 0);
    const wet = phoneHaze('high', false, 0.5, 'rain', 1);
    expect(dusk).toBeGreaterThan(noon);
    expect(wet).toBeGreaterThan(dusk);
    expect(phoneHaze('high', false, 0.72, 'fog', 1)).toBeLessThanOrEqual(0.55);
    expect(sunDay(0.5)).toBeGreaterThan(0.9);
    expect(sunDay(0.02)).toBeLessThan(0.05);
  });

  it('rain darkens water only while raining', () => {
    expect(phoneWaterRain('high', false, 0)).toBe(0);
    expect(phoneWaterRain('high', false, 1)).toBeGreaterThan(0.8);
  });
});

describe('GX-CLIMATE wiring', () => {
  const sky = readFileSync('client/src/render/sky.ts', 'utf8');
  const clima = readFileSync('client/src/render/phone-climate.ts', 'utf8');
  const ground = readFileSync('client/src/render/phone-ground.ts', 'utf8');
  const water = readFileSync('client/src/render/phone-water.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');

  it('patches the existing sky dome and fog, not a new pass or mesh', () => {
    expect(sky).toContain('tfSkyCloud');
    expect(sky).toContain('bindPhoneClimate');
    expect(sky).toContain('syncPhoneClimate');
    expect(clima).not.toContain('WebGLRenderTarget');
    expect(clima).not.toContain('new THREE.Mesh');
    expect(clima).not.toContain('PointLight');
    expect(ground).toContain('tfCloudDrift');
    expect(water).toContain('tfClimaRain');
  });

  it('does not add main.ts hooks and has an off switch', () => {
    expect(main).not.toContain('GROK:climate');
    expect(main).not.toContain('syncPhoneClimate');
    expect(clima).toContain('climate=0');
  });

  it('does not retouch GFX-2 CSS grade blend', () => {
    expect(clima).not.toContain('mix-blend-mode');
    expect(clima).not.toContain('updateGrade');
  });
});
