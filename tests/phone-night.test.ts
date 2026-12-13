import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  NIGHT_EXTRA,
  fireflyAmount,
  moonPath,
  moonPhase,
  nightAmount,
  nightChirp,
  nightCool,
  nightEnabled,
  nightMilk,
  nightOwl,
  nightStars,
  twilightAmount,
} from '../client/src/render/phone-night-model.ts';

describe('GX-NIGHT curves', () => {
  it('stays off on Low, software, and ?night=0', () => {
    expect(nightEnabled('low', false, '')).toBe(false);
    expect(nightEnabled('high', true, '')).toBe(false);
    expect(nightEnabled('high', false, '?night=0')).toBe(false);
    expect(nightEnabled('high', false, '')).toBe(true);
    expect(nightStars(0.05, 'clear', false)).toBe(0);
  });

  it('stars and milky way peak on clear deep night', () => {
    expect(nightAmount(0.05)).toBeGreaterThan(0.8);
    expect(nightStars(0.05, 'clear', true)).toBeGreaterThan(0.6);
    expect(nightStars(0.05, 'storm', true)).toBe(0);
    expect(nightMilk(0.05, 'clear', true)).toBeGreaterThan(0.4);
    expect(nightMilk(0.05, 'rain', true)).toBe(0);
  });

  it('moon path and cool fill, fireflies on warm evenings', () => {
    const phase = moonPhase(0);
    expect(phase).toBeGreaterThan(0.4);
    expect(moonPath(0.05, 'clear', phase, true)).toBeGreaterThan(0.3);
    expect(nightCool(0.05, true)).toBeGreaterThan(0.5);
    expect(fireflyAmount(0.8, 'clear', true)).toBeGreaterThan(0.3);
    expect(fireflyAmount(0.5, 'clear', true)).toBe(0);
    expect(NIGHT_EXTRA.draws).toBe(1);
  });

  it('dusk/dawn twilight and night audio gates', () => {
    expect(twilightAmount(0.26)).toBeGreaterThan(0.4);
    expect(nightChirp(0.05, 'clear', true)).toBe(true);
    expect(nightOwl(0.05, 'clear', true)).toBe(true);
    expect(nightOwl(0.05, 'storm', true)).toBe(false);
  });
});

describe('GX-NIGHT wiring', () => {
  const night = readFileSync('client/src/render/phone-night.ts', 'utf8');
  const model = readFileSync('client/src/render/phone-night-model.ts', 'utf8');
  const sky = readFileSync('client/src/render/sky.ts', 'utf8');
  const clima = readFileSync('client/src/render/phone-climate.ts', 'utf8');
  const skyfit = readFileSync('client/src/render/phone-skyfit.ts', 'utf8');
  const main = readFileSync('client/src/main.ts', 'utf8');
  const bank = readFileSync('client/src/audio/bank.ts', 'utf8');
  const forest = readFileSync('client/src/render/gfx/forest-air.ts', 'utf8');

  it('hooks from climate + sky.update, zero new main.ts lines', () => {
    expect(clima).toContain('bindPhoneNight');
    expect(sky).toContain('syncPhoneNight');
    expect(sky).toContain('tfNightStar');
    expect(main).not.toContain('GROK:night');
    expect(main).not.toContain('syncPhoneNight');
    expect(main).not.toContain('installPhoneNight');
    expect(model).toContain('night=0');
  });

  it('appends after SKYFIT and does not touch forest-air', () => {
    expect(sky).toContain('GX-NIGHT');
    const skyfitIdx = sky.indexOf('tfSkyShaft');
    const nightIdx = sky.indexOf('tfNightStar');
    expect(nightIdx).toBeGreaterThan(skyfitIdx);
    expect(skyfit).not.toContain('tfNightStar');
    expect(forest).not.toContain('tf-night-fireflies');
    expect(night).toContain('tf-night-fireflies');
    expect(bank).toContain('animal-cricket');
    expect(bank).toContain('animal-owl');
  });
});
