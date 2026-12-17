import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FOGSKY_GLSL, FS2, ease, fogTargets, fogskyOff, halo, veilAlpha } from '../client/src/render/fogsky-model';
import { atlasK } from '../client/src/render/starfinder-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-FOGSKY', () => {
  it('K1 when: fog weather gives the fog sky; a calm clear dawn a mist band that a breeze or the climbing sun clears', () => {
    expect(fogTargets('fog', 0.5)).toEqual({ fog: 1, mist: 0 });
    expect(fogTargets('rain', 0.27)).toEqual({ fog: 0, mist: 0 });
    expect(fogTargets('storm', 0.27)).toEqual({ fog: 0, mist: 0 });
    const dawn = 0.25 + 0.5 / 24;
    expect(fogTargets('clear', dawn, 0.1).mist).toBeGreaterThan(0.9);
    expect(fogTargets('clear', dawn, 0.9).mist).toBe(0);
    expect(fogTargets('clear', 0.25 + 3 / 24, 0).mist).toBe(0);
    expect(fogTargets('clear', 0.5, 0).mist).toBe(0);
    expect(fogTargets('clear', 0.0, 0).mist).toBe(0); // midnight
  });

  it('K2 the veil: opaque fog at the horizon, nearly so overhead; the mist only a low band; nothing in clear weather', () => {
    expect(veilAlpha(0, 1, 0)).toBe(1);
    expect(veilAlpha(-5, 1, 0)).toBe(1);
    expect(veilAlpha(90, 1, 0)).toBeCloseTo(FS2.fogHigh, 6);
    expect(veilAlpha(60, 0.85, 0)).toBeGreaterThan(0.95); // eased fog is already thick
    for (let d = 0; d < 89; d += 5) expect(veilAlpha(d + 5, 1, 0)).toBeLessThanOrEqual(veilAlpha(d, 1, 0));
    expect(veilAlpha(0, 0, 1)).toBeCloseTo(FS2.mistLow, 6);
    expect(veilAlpha(FS2.mistDeg, 0, 1)).toBe(0);
    expect(veilAlpha(10, 0, 0)).toBe(0);
  });

  it('K3 the sun in fog: a bright halo round it fading out, none without fog; the fog comes and goes smoothly', () => {
    expect(halo(0, 1)).toBeCloseTo(FS2.haloGain, 6);
    expect(halo(FS2.haloDeg, 1)).toBeLessThan(halo(0, 1) * 0.5);
    expect(halo(60, 1)).toBeLessThan(0.05);
    expect(halo(0, 0)).toBe(0);
    let f = 0;
    for (let i = 0; i < 10; i++) f = ease(f, 1, 0.1);
    expect(f).toBeGreaterThan(0.2);
    expect(f).toBeLessThan(0.4);
    for (let i = 0; i < 300; i++) f = ease(f, 1, 0.1);
    expect(f).toBeGreaterThan(0.99);
  });

  it('K4 fog hides the star atlas too', () => {
    expect(atlasK(0, 'fog', 0.5)).toBe(0);
    expect(atlasK(0, 'clear', 0.5)).toBeGreaterThan(0.5);
  });

  it('K5 one hooked draw after sky and moon: 3 marked lines, ?fogsky=0, sky.ts untouched, GLSL safe', () => {
    expect(fogskyOff('?fogsky=0')).toBe(true);
    expect(fogskyOff('?fogsky=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-FOGSKY/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    const iMoon = main.indexOf('moon.update(game.state)'), iFog = main.indexOf('fogSky.update(');
    expect(iMoon).toBeGreaterThan(0);
    expect(iFog).toBeGreaterThan(iMoon); // it overrides what sky / moon set fresh each frame
    expect(read('render/sky.ts')).not.toMatch(/fogsky|FOGSKY/i);
    const src = read('render/fogsky.ts');
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/#include <colorspace_fragment>/);
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    for (const g of [FOGSKY_GLSL, src]) expect(g).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    const frag = src.slice(f0, src.indexOf('}`;', f0));
    expect(frag).not.toMatch(/`/); // no backtick inside the GLSL template
  });
});
