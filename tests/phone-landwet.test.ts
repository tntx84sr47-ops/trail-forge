import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  LANDWET_EXTRA,
  RAPID_AUDIO_M,
  landEdgeWet,
  landRainWet,
  landwetEnabled,
  surfFoam,
} from '../client/src/render/phone-landwet-model.ts';

describe('GX-WET2 curves', () => {
  it('stays off on Low, software, and ?wet=0', () => {
    expect(landwetEnabled('low', false, '')).toBe(false);
    expect(landwetEnabled('high', true, '')).toBe(false);
    expect(landwetEnabled('high', false, '?wet=0')).toBe(false);
    expect(landwetEnabled('high', false, '')).toBe(true);
    expect(landwetEnabled('medium', false, '')).toBe(true);
    expect(landRainWet('high', false, 1, false)).toBe(0);
    expect(landRainWet('high', false, 1, true)).toBeGreaterThan(0.9);
    expect(landRainWet('medium', false, 1, true)).toBeLessThan(landRainWet('high', false, 1, true));
  });

  it('edges wet near water and breakers scale with wind', () => {
    expect(landEdgeWet(false, true)).toBe(0);
    expect(landEdgeWet(true, true)).toBe(1);
    expect(landEdgeWet(true, false)).toBeGreaterThan(0.5);
    expect(surfFoam(0, 0, true)).toBe(0);
    expect(surfFoam(0.8, 0.4, true)).toBeGreaterThan(0.5);
    expect(surfFoam(1, 1, false)).toBe(0);
    expect(RAPID_AUDIO_M).toBeGreaterThan(10);
    expect(LANDWET_EXTRA.draws).toBe(1);
  });
});

describe('GX-WET2 wiring', () => {
  const land = readFileSync('client/src/render/phone-landwet.ts', 'utf8');
  const model = readFileSync('client/src/render/phone-landwet-model.ts', 'utf8');
  const weather = readFileSync('client/src/render/weather.ts', 'utf8');
  const flow = readFileSync('client/src/render/phone-flow.ts', 'utf8');
  const ground = readFileSync('client/src/render/phone-ground.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const terrain = readFileSync('client/src/render/terrain.ts', 'utf8');
  const rivers = readFileSync('client/src/render/world2/rivers-mesh.ts', 'utf8');

  it('hooks from weather + flow + ground, zero new main.ts lines', () => {
    expect(weather).toContain('syncPhoneLandwet');
    expect(weather).toContain('uReflect');
    expect(flow).toContain('syncPhoneLandwet');
    expect(ground).toContain('installPhoneLandwet');
    expect(main).not.toContain('GROK:landwet');
    expect(main).not.toContain('syncPhoneLandwet');
    expect(main).not.toContain('installPhoneLandwet');
    expect(model).toContain('wet=0');
  });

  it('does not edit WORLD terrain or rivers-mesh', () => {
    expect(terrain).not.toContain('tfLandWet');
    expect(rivers).not.toContain('tfLandWet');
    expect(land).toContain('tfLandWet');
    expect(land).toContain('tf-landwet-mist');
    expect(land).toContain('tfLandSurf');
  });

  it('reuses FLOW3 mirror for puddles and existing splash audio', () => {
    expect(weather).toContain('flowShare');
    expect(weather).toContain('uReflOn');
    expect(land).toContain("play('splash'");
    expect(land).not.toContain('WebGLRenderTarget');
    expect(land).not.toContain('new THREE.Scene');
  });
});
