import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ATMO_EXTRA,
  atmoBlendApproach,
  atmoBlendTarget,
  atmoCamDrops,
  atmoCloudBoost,
  atmoEnabled,
  atmoGroundSplash,
  atmoMorningMist,
  atmoRainDensity,
  atmoRainLean,
  atmoRainTarget,
  atmoStormGlow,
  atmoThunderDelay,
  atmoThunderGain,
} from '../client/src/render/phone-atmo-model.ts';

describe('GX-ATMO curves', () => {
  it('stays off on Low, software, and ?atmo=0', () => {
    expect(atmoEnabled('low', false, '')).toBe(false);
    expect(atmoEnabled('high', true, '')).toBe(false);
    expect(atmoEnabled('high', false, '?atmo=0')).toBe(false);
    expect(atmoEnabled('high', false, '')).toBe(true);
    expect(atmoMorningMist(0.28, 'clear', false)).toBe(0);
    expect(atmoCamDrops(1, 1, false)).toBe(0);
  });

  it('morning mist peaks at dawn and fades by noon', () => {
    const dawn = atmoMorningMist(0.26, 'clear', true);
    const noon = atmoMorningMist(0.5, 'clear', true);
    expect(dawn).toBeGreaterThan(0.55);
    expect(noon).toBeLessThan(0.2);
    expect(atmoMorningMist(0.5, 'fog', true)).toBeGreaterThan(noon);
  });

  it('rain lean/density and drops scale with wind and rain', () => {
    expect(atmoRainLean(0.8, 'storm', true)).toBeGreaterThan(atmoRainLean(0.2, 'rain', true));
    expect(atmoRainDensity(1, 'storm', true)).toBeGreaterThan(atmoRainDensity(0.4, 'rain', true));
    expect(atmoCamDrops(0.8, 0.6, true)).toBeGreaterThan(0.5);
    expect(atmoGroundSplash(0.7, 0.5, true)).toBeGreaterThan(0.4);
    expect(ATMO_EXTRA.draws).toBe(1);
  });

  it('blends clear → cloudy → rain → after, with delayed thunder by distance', () => {
    const wetClear = atmoBlendTarget('clear', 0.6);
    expect(wetClear.after).toBeGreaterThan(0.4);
    expect(wetClear.rain).toBe(0);
    const raining = atmoBlendTarget('rain', 0.5);
    expect(raining.rain).toBeGreaterThan(0.5);
    const stepped = atmoBlendApproach({ clear: 1, cloudy: 0, rain: 0, after: 0 }, raining, 1, true);
    expect(stepped.rain).toBeGreaterThan(0);
    expect(stepped.rain).toBeLessThan(raining.rain);
    expect(atmoRainTarget(raining, 'rain')).toBeGreaterThan(0.3);
    expect(atmoCloudBoost(raining, true)).toBeGreaterThan(0.2);
    expect(atmoStormGlow(1, 'storm', true)).toBe(1);
    expect(atmoThunderDelay(160)).toBeCloseTo(2, 0);
    expect(atmoThunderGain(160)).toBeLessThan(atmoThunderGain(40));
  });
});

describe('GX-ATMO wiring', () => {
  const atmo = readFileSync('client/src/render/phone-atmo.ts', 'utf8');
  const model = readFileSync('client/src/render/phone-atmo-model.ts', 'utf8');
  const clima = readFileSync('client/src/render/phone-climate.ts', 'utf8');
  const weather = readFileSync('client/src/render/weather.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const ambience = readFileSync('client/src/audio/ambience.ts', 'utf8');
  const wind = readFileSync('client/src/render/wind.ts', 'utf8');

  it('hooks from climate + WeatherFx, zero new main.ts lines', () => {
    expect(clima).toContain('installPhoneAtmo');
    expect(clima).toContain('syncPhoneAtmo');
    expect(weather).toContain('syncPhoneAtmo');
    expect(weather).toContain('atmo.lean');
    expect(main).not.toContain('GROK:atmo');
    expect(main).not.toContain('syncPhoneAtmo');
    expect(main).not.toContain('installPhoneAtmo');
    expect(model).toContain('atmo=0');
  });

  it('reuses height fog + delayed thunder, does not touch vegetation wind keys', () => {
    expect(atmo).toContain('tfAtmoMist');
    expect(atmo).toContain('tf-atmo-drops');
    expect(atmo).toContain('tf-atmo-splash');
    expect(ambience).toContain('thunder(distance');
    expect(atmo).not.toContain('tfwind');
    expect(atmo).not.toContain('tree-impostors');
    expect(wind).not.toContain('tfAtmoMist');
  });
});
