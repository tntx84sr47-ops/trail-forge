import { describe, expect, it } from 'vitest';
import { GearWeather } from '../client/src/actors/gear-weather-model.ts';
import { PLAIN_LOOK, ROOF_R, SEED_MAX_S, dropInput, underRoof, dropWeatherKey, lookWithWeather, seedSeconds, seededWeather } from '../client/src/world/drop-weather-model.ts';

const at = { x: 0, y: 10, z: 0 };
const run = (w: GearWeather, s: number, input: ReturnType<typeof dropInput>) => { for (let t = 0; t < s; t += 0.5) w.step(0.5, input); };

describe('GFX-54 items on the ground in the weather', () => {
  it('a lying item never walks or swims, and a nearby campfire counts', () => {
    const i = dropInput(at, { weather: 'rain', snowShare: 0, cold: 0, builds: [{ id: 'campfire', x: 2, z: 0 }] });
    expect(i).toMatchObject({ walked: 0, inWater: false, swimming: false, nearFire: true, groundSnow: 0 });
    expect(dropInput(at, { weather: 'rain', snowShare: 0, cold: 0, builds: [{ id: 'campfire', x: 9, z: 0 }] }).nearFire).toBe(false);
  });

  it('soaks in a storm in under a minute and dries slowly after; faster by a fire', () => {
    const w = new GearWeather();
    run(w, 60, dropInput(at, { weather: 'storm', snowShare: 0, cold: 0 }));
    expect(w.wet).toBeGreaterThan(0.9);
    const a = new GearWeather(); Object.assign(a, { wet: 1 });
    const b = new GearWeather(); Object.assign(b, { wet: 1 });
    run(a, 60, dropInput(at, { weather: 'clear', snowShare: 0, cold: 0 }));
    run(b, 60, dropInput(at, { weather: 'clear', snowShare: 0, cold: 0, builds: [{ id: 'furnace', x: 1, z: 1 }] }));
    expect(a.wet).toBeGreaterThan(0.7);
    expect(b.wet).toBeLessThan(0.1);
  });

  it('is snowed over in a snowfall above the line, and frost grows rime on it', () => {
    const w = new GearWeather();
    run(w, 70, dropInput(at, { weather: 'storm', snowShare: 1, cold: 0.3 }));
    expect(w.snow).toBeGreaterThan(0.9);
    expect(w.wet).toBeLessThan(0.1);
    expect(lookWithWeather(null, w).snow).toBe(w.snow); // the full snow on a lying item's top
    const f = new GearWeather();
    run(f, 120, dropInput(at, { weather: 'clear', snowShare: 0, cold: 1 }));
    expect(f.rime).toBeGreaterThan(0.9);
  });

  it('an item first seen is caught up to the weather it lay in (capped)', () => {
    expect(seedSeconds(5000)).toBe(SEED_MAX_S);
    expect(seedSeconds(Number.NaN)).toBe(0);
    const storm = dropInput(at, { weather: 'storm', snowShare: 0, cold: 0 });
    expect(seededWeather(0, storm).wet).toBe(0);
    expect(seededWeather(120, storm).wet).toBeGreaterThan(0.9);
  });

  it('the look keeps the wear look and adds the weather; the key is quantised', () => {
    const w = new GearWeather();
    expect(dropWeatherKey(w)).toBe('000');
    Object.assign(w, { wet: 0.5, snow: 1, rime: 0.26 });
    expect(dropWeatherKey(w)).toBe('241');
    const worn = { ...PLAIN_LOOK, rust: 0.4, grime: 0.3 };
    expect(lookWithWeather(worn, w)).toMatchObject({ rust: 0.4, grime: 0.3, wet: 0.5, snow: 1, rime: 0.26, mud: 0 });
    expect(lookWithWeather(undefined, w).metal).toEqual([1, 1, 1]);
  });

  it('GFX-55: a roof over the spot keeps rain and snow off; the frost is milder under it', () => {
    const roof = [{ id: 'roof', x: 1, y: at.y + 2.6, z: 1 }];
    expect(underRoof(roof, at)).toBe(true);
    expect(underRoof([{ id: 'roof', x: ROOF_R + 1, y: at.y + 2.6, z: 0 }], at)).toBe(false); // beside it
    expect(underRoof([{ id: 'roof', x: 0, y: at.y + 0.5, z: 0 }], at)).toBe(false); // a roof lying low is not over it
    expect(underRoof([{ id: 'wall', x: 0, y: at.y + 2, z: 0 }], at)).toBe(false);
    const i = dropInput(at, { weather: 'storm', snowShare: 1, cold: 1, builds: roof });
    expect(i).toMatchObject({ weather: 'clear', snowShare: 0, cold: 0.8 });
    const w = new GearWeather();
    run(w, 90, i);
    expect(w.wet).toBe(0);
    expect(w.snow).toBe(0);
    expect(dropInput(at, { weather: 'fog', snowShare: 0, cold: 0, builds: roof }).weather).toBe('fog'); // fog still creeps in
  });
});
