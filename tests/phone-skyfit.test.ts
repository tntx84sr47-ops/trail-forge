import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sunDay } from '../client/src/render/phone-climate-model.ts';
import {
  aluCloudDensity,
  panoCloudWeight,
  phoneShaft,
  skyfitEnabled,
} from '../client/src/render/phone-skyfit-model.ts';

describe('GX-SKYFIT curves', () => {
  it('stays off on Low, software, and ?skyfit=0', () => {
    expect(phoneShaft('low', false, 0.72, 'clear')).toBe(0);
    expect(phoneShaft('high', true, 0.72, 'clear')).toBe(0);
    expect(phoneShaft('high', false, 0.72, 'clear', false)).toBe(0);
    expect(skyfitEnabled('high', false, '?skyfit=0')).toBe(false);
    expect(skyfitEnabled('high', false, '')).toBe(true);
    expect(skyfitEnabled('medium', false, '')).toBe(true);
    expect(skyfitEnabled('low', false, '')).toBe(false);
  });

  it('ALU cover steps back when the painted pano already has clouds', () => {
    expect(panoCloudWeight(0, 0, 1, 0, 0)).toBe(0);
    expect(panoCloudWeight(1, 0, 1, 0, 0)).toBeGreaterThan(0.8);
    expect(panoCloudWeight(1, 0, 0, 1, 0)).toBeLessThan(panoCloudWeight(1, 0, 1, 0, 0));
    const raw = aluCloudDensity(0.8, 0, 1);
    const dusk = aluCloudDensity(0.8, 0.9, 1);
    expect(dusk).toBeLessThan(raw);
    expect(aluCloudDensity(0.8, 0.9, 0)).toBeCloseTo(0.8, 5);
  });

  it('shafts peak at dawn/dusk, not noon, night, or rain', () => {
    const dusk = phoneShaft('high', false, 0.72, 'clear');
    const dawn = phoneShaft('high', false, 0.28, 'clear');
    const noon = phoneShaft('high', false, 0.5, 'clear');
    const night = phoneShaft('high', false, 0.02, 'clear');
    expect(dusk).toBeGreaterThan(0.5);
    expect(dawn).toBeGreaterThan(0.5);
    expect(noon).toBe(0);
    expect(night).toBe(0);
    expect(phoneShaft('high', false, 0.72, 'rain')).toBe(0);
    expect(phoneShaft('medium', false, 0.72, 'clear')).toBeLessThan(dusk);
    expect(sunDay(0.72)).toBeGreaterThan(0.05);
    expect(sunDay(0.72)).toBeLessThan(0.4);
  });
});

describe('GX-SKYFIT wiring', () => {
  const sky = readFileSync('client/src/render/sky.ts', 'utf8');
  const fit = readFileSync('client/src/render/phone-skyfit.ts', 'utf8');
  const clima = readFileSync('client/src/render/phone-climate.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const terrain = readFileSync('client/src/render/terrain.ts', 'utf8');

  it('patches SKY_GLSL and billboards, zero new main.ts, no WORLD terrain edits', () => {
    expect(sky).toContain('tfSkyFit');
    expect(sky).toContain('tfSkyShaft');
    expect(sky).toContain('syncPhoneSkyfit');
    expect(clima).toContain('bindPhoneSkyfit');
    expect(fit).toContain('skyfit=0');
    expect(main).not.toContain('GROK:skyfit');
    expect(main).not.toContain('syncPhoneSkyfit');
    expect(terrain).not.toContain('tfSkyFit');
    expect(fit).not.toContain('new THREE.Mesh');
    expect(fit).not.toContain('WebGLRenderTarget');
  });
});
