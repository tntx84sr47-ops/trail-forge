import { describe, expect, it } from 'vitest';
import { GearWeather } from '../client/src/actors/gear-weather-model';

/** GFX-48 «weather on what you wear»: soak fast, dry slowly; mud by walking on wet ground, washed off in water. */
const run = (g: GearWeather, s: number, i: Partial<Parameters<GearWeather['step']>[1]>, perSec = 0) => {
  for (let t = 0; t < s * 10; t++) g.step(0.1, { weather: 'clear', walked: perSec / 10, inWater: false, swimming: false, ...i });
};

describe('GFX-48 gear weather model', () => {
  it('dry and clean in clear weather; rain soaks in under a minute; drying takes minutes', () => {
    const g = new GearWeather();
    run(g, 60, {}, 1.4);
    expect(g.wet).toBe(0);
    expect(g.mud).toBe(0);
    run(g, 45, { weather: 'rain' });
    expect(g.wet).toBeGreaterThan(0.85);
    run(g, 60, { weather: 'clear' });
    expect(g.wet).toBeGreaterThan(0.6); // still wet a minute later
    run(g, 300, { weather: 'clear' });
    expect(g.wet).toBe(0);
  });

  it('fog only dampens', () => {
    const g = new GearWeather();
    run(g, 120, { weather: 'fog' });
    expect(g.wet).toBeGreaterThan(0.05);
    expect(g.wet).toBeLessThan(0.2);
  });

  it('walking on soaked ground muddies the boots (half on the trousers); standing does not', () => {
    const g = new GearWeather();
    run(g, 30, { weather: 'storm' }); // ground soaks first, nobody walks
    expect(g.mud).toBe(0);
    run(g, 60, { weather: 'storm' }, 1.4);
    expect(g.look('feet').mud).toBeGreaterThan(0.6);
    expect(g.look('legs').mud).toBeCloseTo(g.look('feet').mud * 0.5, 5);
    expect(g.look('head').mud).toBe(0);
  });

  it('water washes the mud off in seconds; wading soaks only boots and trousers; swimming soaks all', () => {
    const g = new GearWeather();
    g.mud = 1;
    run(g, 4, { inWater: true });
    expect(g.mud).toBe(0);
    expect(g.look('feet').wet).toBe(1);
    expect(g.look('chest').wet).toBe(0);
    run(g, 0.2, { swimming: true });
    expect(g.look('chest').wet).toBe(1);
  });

  it('mud dries off slowly on dry ground; keys change only in 5 steps', () => {
    const g = new GearWeather();
    g.mud = 1;
    run(g, 300, {});
    expect(g.mud).toBeGreaterThan(0.4);
    expect(g.mud).toBeLessThan(0.6);
    const k = g.key('feet');
    g.mud -= 0.01;
    expect(g.key('feet')).toBe(k);
  });
});
