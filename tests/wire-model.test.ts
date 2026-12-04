import { describe, it, expect } from 'vitest';
import { kindForState, parseWeatherOverride } from '../client/src/wire-model';
import { weatherTarget, baseWeather } from '../client/src/g6/weather-model';

describe('T-5 wire model (weather)', () => {
  it('maps every sim weather to a G6 kind whose legacy base matches', () => {
    for (const w of ['clear', 'rain', 'storm', 'fog'] as const) {
      const k = kindForState(w);
      expect(baseWeather(weatherTarget(k.kind, k.intensity))).toBe(w);
    }
  });
  it('unknown sim weather falls back to clear', () => {
    expect(kindForState('???')).toEqual({ kind: 'clear', intensity: 0 });
  });
  it('parses the ?wx override and clamps intensity', () => {
    expect(parseWeatherOverride('?wx=snow&wi=2')).toEqual({ kind: 'snow', intensity: 1 });
    expect(parseWeatherOverride('?wx=autumn')).toEqual({ kind: 'autumn', intensity: 1 });
    expect(parseWeatherOverride('?wx=lava')).toBeNull();
    expect(parseWeatherOverride('')).toBeNull();
  });
});

import { musicFor, dayPart } from '../client/src/wire-model';
describe('T-5 wire model (music)', () => {
  it('picks the theme by place and the part by time', () => {
    expect(musicFor({ mapId: 'moontrail', timeOfDay: 0.45, weather: 'clear', nearWater: false, nearCamp: true }).theme).toBe('home');
    expect(musicFor({ mapId: 'moontrail', timeOfDay: 0.45, weather: 'clear', nearWater: true, nearCamp: false }).theme).toBe('lakeside');
    expect(musicFor({ mapId: 'florida', timeOfDay: 0.45, weather: 'clear', nearWater: true, nearCamp: false }).theme).toBe('florida-coast');
    expect(musicFor({ mapId: 'florida', timeOfDay: 0.45, weather: 'clear', nearWater: false, nearCamp: false }).theme).toBe('florida');
    expect(musicFor({ mapId: 'moontrail', timeOfDay: 0.45, weather: 'clear', nearWater: false, nearCamp: false }).theme).toBe('moontrail');
  });
  it('day parts and intensity', () => {
    expect([0.03, 0.25, 0.45, 0.72, 0.9].map(dayPart)).toEqual(['night', 'evening', 'day', 'evening', 'night']);
    expect(musicFor({ mapId: 'moontrail', timeOfDay: 0.45, weather: 'storm', nearWater: false, nearCamp: false }).intensity).toBeGreaterThan(0.7);
    for (const t of [0, 0.3, 0.6, 1]) {
      const i = musicFor({ mapId: 'x', timeOfDay: t, weather: 'clear', nearWater: false, nearCamp: false }).intensity;
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThanOrEqual(1);
    }
  });
});
