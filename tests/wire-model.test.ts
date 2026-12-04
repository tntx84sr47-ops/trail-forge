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
