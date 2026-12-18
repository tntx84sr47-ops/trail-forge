import { describe, expect, it } from 'vitest';
import { loadSnow } from '../client/src/actors/carried-weather.ts';
import { GearWeather } from '../client/src/actors/gear-weather-model.ts';
import { dropInput, seededWeather, SEED_MAX_S } from '../client/src/world/drop-weather-model.ts';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../client/src/${f}`, import.meta.url), 'utf8');
const air = (weather: string, extra: Record<string, unknown> = {}) => ({ weather, snowShare: 0, cold: 0, builds: [], ...extra });

describe('GFX-63 the horse load in the weather', () => {
  it('a load first seen in a storm is already soaked; under clear sky it is dry; a swimming rider soaks it', () => {
    expect(seededWeather(SEED_MAX_S, dropInput({ x: 0, y: 0, z: 0 }, air('storm') as never)).wet).toBeGreaterThan(0.8);
    expect(seededWeather(SEED_MAX_S, dropInput({ x: 0, y: 0, z: 0 }, air('clear') as never)).wet).toBe(0);
    expect(seededWeather(SEED_MAX_S, dropInput({ x: 0, y: 0, z: 0 }, air('clear') as never, true)).wet).toBe(1);
  });

  it('loads take the full snow (their faces decide where it lies), not the pack slot share', () => {
    const w = new GearWeather();
    w.snow = 1;
    expect(loadSnow(w)).toBe(1);
    expect(w.look('bag').snow).toBeCloseTo(0.6);
    expect(loadSnow(null)).toBe(0);
  });

  it('horse-load steps its own weather from drop-weather air, gated by ?gearweather=0, no edits in callers', () => {
    const hl = src('actors/horse-load.ts');
    expect(hl).toContain('if (!WEATHER_ON) return;');
    expect(hl).toContain('snowLoad(mesh.geometry, loadSnow(lw.w))');
    expect(hl).toContain('seededWeather(SEED_MAX_S, input)');
    expect(src('world/drop-weather.ts')).toContain('worldAir.state = state;');
  });
});
