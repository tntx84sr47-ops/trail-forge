import { describe, expect, it } from 'vitest';
import { FIRE_R, GearWeather, fireNear, steamRate, underCover } from '../client/src/actors/gear-weather-model';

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

  it('GFX-49: by a fire the outfit dries ~6x faster, mud flakes faster, rain soaks half', () => {
    const a = new GearWeather();
    const b = new GearWeather();
    a.wet = b.wet = 1;
    a.mud = b.mud = 1;
    run(a, 50, {});
    run(b, 50, { nearFire: true });
    expect(a.wet).toBeGreaterThan(0.8);
    expect(b.wet).toBe(0);
    expect(b.mud).toBeLessThan(a.mud);
    const c = new GearWeather();
    run(c, 120, { weather: 'storm', nearFire: true });
    expect(c.wet).toBeGreaterThan(0.3);
    expect(c.wet).toBeLessThan(0.7);
  });

  it('GFX-49: fireNear finds the closest campfire / furnace only; steam only while wet by a fire', () => {
    const builds = [
      { id: 'wall', x: 0, z: 0 },
      { id: 'campfire', x: 2, z: 0 },
      { id: 'furnace', x: 1, z: 0 },
      { id: 'campfire', x: FIRE_R + 5, z: 0 },
    ];
    expect(fireNear(builds, 0, 0)).toEqual({ id: 'furnace', x: 1, z: 0 });
    expect(fireNear(builds, -FIRE_R - 1, 0)).toBeNull();
    expect(fireNear(undefined, 0, 0)).toBeNull();
    expect(steamRate(1, 1, false)).toBe(0);
    expect(steamRate(0.02, 0.02, true)).toBe(0);
    expect(steamRate(1, 0, true)).toBeGreaterThan(steamRate(0.3, 0, true));
    expect(steamRate(0, 1, true)).toBeGreaterThan(0);
  });

  it('GFX-51: snowfall whitens the top instead of soaking; it melts into wetness out of the snow', () => {
    const g = new GearWeather();
    run(g, 70, { weather: 'storm', snowShare: 1 });
    expect(g.snow).toBeGreaterThan(0.95);
    expect(g.wet).toBeLessThan(0.05); // snow, not rain: the outfit is not soaked
    expect(g.look('head').snow).toBeGreaterThan(g.look('hands').snow);
    expect(g.key('head')).toBe('00s4');
    run(g, 60, { weather: 'clear' });
    expect(g.snow).toBeLessThan(0.55);
    expect(g.wet).toBeGreaterThan(0.15); // melted snow wets the cloth (it dries meanwhile too)
    const f = new GearWeather();
    f.snow = 1;
    run(f, 20, { weather: 'storm', snowShare: 1, nearFire: true });
    expect(f.snow).toBe(0); // by a fire it melts even while it snows
    const sleet = new GearWeather();
    run(sleet, 60, { weather: 'rain', snowShare: 0.2 });
    expect(sleet.snow).toBe(0); // mostly rain: no snow settles
    expect(sleet.wet).toBeGreaterThan(0.5);
  });

  it('GFX-51: walking on snow cover packs the boots; standing still does not; wading washes it', () => {
    const g = new GearWeather();
    run(g, 20, { groundSnow: 1 });
    expect(g.bootSnow).toBe(0);
    run(g, 20, { groundSnow: 1 }, 1.5);
    expect(g.bootSnow).toBe(1);
    expect(g.mud).toBe(0);
    expect(g.look('feet').snow).toBe(1);
    expect(g.look('legs').snow).toBeCloseTo(0.5);
    run(g, 4, { inWater: true });
    expect(g.bootSnow).toBe(0);
    g.bootSnow = 1;
    run(g, 200, { groundSnow: 0 });
    expect(g.bootSnow).toBe(0);
    expect(g.low).toBeGreaterThan(0.3); // melted on the boots: wet boots
  });

  it('GFX-53: hard frost grows rime on metal, a fire melts it fast; the tool gets wet and some snow', () => {
    const g = new GearWeather();
    run(g, 120, { cold: 0.5 });
    expect(g.rime).toBe(0); // a cool evening: no rime
    run(g, 120, { cold: 1 });
    expect(g.rime).toBe(1);
    expect(g.look('tool').rime).toBe(1);
    expect(g.look('feet').rime).toBe(1);
    expect(g.key('tool')).toBe('00r4');
    run(g, 10, { cold: 1, nearFire: true });
    expect(g.rime).toBe(0);
    g.rime = 1;
    run(g, 30, { cold: 0.3 });
    expect(g.rime).toBeCloseTo(0.5, 1); // milder air: ~1 min
    const s = new GearWeather();
    s.wet = 0.8; s.snow = 1;
    expect(s.look('tool')).toEqual({ wet: 0.8, mud: 0, snow: 0.5, rime: 0 });
    expect(s.key('tool')).toBe('30s2');
  });

  it('GFX-56: under cover rain and snow stop, wet gear dries, fog still creeps in, frost is milder', () => {
    const base = { weather: 'storm', walked: 0, inWater: false, swimming: false, snowShare: 1, cold: 1 };
    expect(underCover(base)).toMatchObject({ weather: 'clear', snowShare: 0, cold: 0.8 });
    expect(underCover({ ...base, weather: 'fog' }).weather).toBe('fog');
    const g = new GearWeather();
    g.wet = 1;
    const sn = new GearWeather();
    sn.snow = 0.5;
    for (let t = 0; t < 60; t += 0.5) { g.step(0.5, underCover(base)); sn.step(0.5, underCover(base)); }
    expect(g.wet).toBeLessThan(1); // drying, not soaking
    expect(sn.snow).toBeLessThan(0.5); // melting, not building up (melt water wets it)
    expect(sn.wet).toBeGreaterThan(0);
  });
});
