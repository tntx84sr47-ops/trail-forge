import { describe, expect, it } from 'vitest';
import { CARRY_SLOT, carriedKey, carriedLook, carriedWeather } from '../client/src/actors/carried-weather.ts';
import { GearWeather, heroWeather } from '../client/src/actors/gear-weather-model.ts';
import { MemberWeather, memberWeathers } from '../client/src/net/remote-held-model.ts';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../client/src/${f}`, import.meta.url), 'utf8');

describe('GFX-61 everything you carry is in the same weather', () => {
  it('the hero reads their own outfit weather, other members their GFX-59 weather, unknown / off = null', () => {
    const hero = new GearWeather();
    const b = new MemberWeather();
    try {
      heroWeather.w = hero;
      memberWeathers.set('B', b);
      expect(carriedWeather({ activeId: 'A' }, 'A')).toBe(hero);
      expect(carriedWeather({ activeId: 'A' }, 'B')).toBe(b.w);
      expect(carriedWeather({ activeId: 'A' }, 'C')).toBeNull();
      heroWeather.w = null; // ?gearweather=0
      expect(carriedWeather({ activeId: 'A' }, 'A')).toBeNull();
    } finally {
      heroWeather.w = null;
      memberWeathers.delete('B');
    }
  });

  it('hip tools look like the held tool, back items like the pack; no mud on carried things; dry = plain', () => {
    const w = new GearWeather();
    Object.assign(w, { wet: 1, low: 1, mud: 1, snow: 1, rime: 1 });
    expect(CARRY_SLOT).toEqual({ hip: 'tool', coil: 'tool', back: 'bag', quiver: 'bag' });
    expect(carriedLook(w, 'hip')).toEqual({ wet: 1, snow: 0.5, rime: 1, mud: 0 });
    expect(carriedLook(w, 'back')).toEqual({ wet: 1, snow: 0.6, rime: 1, mud: 0 });
    expect(carriedKey(w, 'quiver')).toBe(w.key('bag'));
    expect(carriedLook(null, 'back')).toBeNull();
    expect(carriedKey(null, 'hip')).toBe('');
  });

  it('stowed kit, quiver and load re-tint in place from the carried weather; RemoteHeld shares memberWeathers', () => {
    const sk = src('actors/stowed-kit.ts');
    expect(sk).toContain('carriedKey(w, place)');
    expect(sk).toMatch(/this\.wsigs\.get\(id\) === wsig/);
    const ql = src('actors/quiver-look.ts');
    expect(ql).toContain("carriedLook(w, 'quiver')");
    expect(src('actors/carry-load.ts')).toContain("carriedKey(w, 'back')");
    expect(src('net/remote-held.ts')).toContain('readonly weathers = memberWeathers;');
  });
});
