import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FB, FOGBOW_GLSL, bowAt, fogbowK, fogbowOff, sunK } from '../client/src/render/fogbow-model';
import { MESH_IN, MESH_OUT, PRIMARY_IN, sunElevation } from '../client/src/render/rainbow-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
/** the game clock at which the sun stands `deg` high in the morning */
const todAtElev = (deg: number) => {
  let lo = 0.25, hi = 0.5;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (sunElevation(m) < deg) lo = m; else hi = m; }
  return lo;
};

describe('LIVEOPS GFX-FOGBOW', () => {
  it('F1 the band: a broad white arc inside the rainbow, orange outside, bluish inside, a pale supernumerary within', () => {
    expect(FB.centre).toBeLessThan(PRIMARY_IN); // tiny droplets: a little inside the rainbow
    expect(FB.half * 2).toBeGreaterThan(5); // far broader than the rainbow's ~2° band
    expect(bowAt(FB.centre).w).toBeCloseTo(1, 2);
    expect(bowAt(FB.centre + FB.half).t).toBeGreaterThan(0.05); // warm outer rim
    expect(bowAt(FB.centre - FB.half).t).toBeLessThan(-0.05); // cool inner rim
    const sup = bowAt(FB.superCentre).w, gap = bowAt((FB.superCentre + FB.centre - FB.half) / 2).w;
    expect(sup).toBeGreaterThan(gap); // a dimmer band, then the supernumerary
    expect(sup).toBeLessThan(0.5);
    expect(bowAt(FB.meshOut).w).toBeLessThan(0.05);
    expect(FB.meshIn).toBeGreaterThanOrEqual(MESH_IN); // it fits GFX-RAINBOW's band geometry
    expect(FB.meshOut).toBeLessThanOrEqual(MESH_OUT);
  });

  it('F2 the sun: up and low; none at night, gone as the bow sinks below the horizon', () => {
    expect(sunK(-5)).toBe(0);
    expect(sunK(10)).toBe(1);
    expect(sunK(FB.sunFull)).toBe(1);
    expect(sunK(FB.sunMax)).toBe(0);
    expect(fogbowK(0, 'fog')).toBe(0); // midnight
    expect(fogbowK(0.5, 'fog')).toBe(0); // noon: the sun is far too high
    expect(fogbowK(todAtElev(12), 'fog')).toBeCloseTo(1, 6);
    expect(fogbowK(todAtElev(30), 'fog')).toBeGreaterThan(0);
    expect(fogbowK(todAtElev(30), 'fog')).toBeLessThan(fogbowK(todAtElev(12), 'fog'));
  });

  it('F3 the weather: fog gives the full bow, the calm dawn mist a gentle one that a breeze or the climbing sun clears; none in rain or storm', () => {
    const early = 0.25 + 0.6 / 24; // 36 min after sunrise
    expect(fogbowK(early, 'rain')).toBe(0);
    expect(fogbowK(early, 'storm')).toBe(0);
    const mist = fogbowK(early, 'clear', 0.1);
    expect(mist).toBeGreaterThan(0.3);
    expect(mist).toBeLessThan(fogbowK(early, 'fog'));
    expect(fogbowK(early, 'clear', 0.9)).toBe(0); // a breeze clears the mist
    expect(fogbowK(0.25 + 3 / 24, 'clear', 0)).toBe(0); // the mist has lifted
    expect(fogbowK(0.75 + 0.5 / 24, 'clear', 0)).toBe(0); // no dawn mist at sunset
  });

  it('F4 one hooked draw: 3 marked lines, ?fogbow=0, additive, the rainbow geometry reused, GLSL safe', () => {
    expect(fogbowOff('?fogbow=0')).toBe(true);
    expect(fogbowOff('?fogbow=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-FOGBOW/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    const src = read('render/fogbow.ts');
    expect(src).toMatch(/bandGeometry\(\)/);
    expect(src).toMatch(/AdditiveBlending/);
    expect(src).toMatch(/depthWrite: false/);
    for (const g of [FOGBOW_GLSL, src]) expect(g).not.toMatch(/\b(half|input|output|filter|sample|main)\b\s*=/);
  });
});
