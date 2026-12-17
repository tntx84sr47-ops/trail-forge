import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ZL, ZODIACAL_GLSL, coneAt, pathDir, zodiK, zodiacalOff } from '../client/src/render/zodiacal-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-ZODIACAL', () => {
  it('Z1 only on a dark, clear, moonless night: never by day or twilight, never in cloud, rain or fog, drowned by the moon', () => {
    expect(zodiK(0.5, 'clear', 0)).toBe(0); // noon
    expect(zodiK(0.76, 'clear', 0)).toBe(0); // just after sunset: still twilight
    expect(zodiK(0.0, 'clear', 0)).toBeGreaterThan(0.9); // midnight, new moon
    for (const w of ['fog', 'rain', 'storm', 'cloudy']) expect(zodiK(0.0, w, 0)).toBe(0);
    expect(zodiK(0.0, 'clear', 1)).toBe(0); // full moon
    expect(zodiK(0.0, 'clear', ZL.moonKill)).toBe(0);
    expect(zodiK(0.0, 'clear', 0.15)).toBeLessThan(zodiK(0.0, 'clear', 0.02));
  });

  it('Z2 a cone: brightest near the sun, falling along the path, gone inside the glare and past maxDeg', () => {
    expect(coneAt(0, 0)).toBe(0);
    expect(coneAt(ZL.minDeg * 0.4, 0)).toBe(0);
    expect(coneAt(ZL.maxDeg + 1, 0)).toBe(0);
    expect(coneAt(20, 0)).toBeGreaterThan(coneAt(40, 0));
    expect(coneAt(40, 0)).toBeGreaterThan(coneAt(80, 0));
    expect(coneAt(-30, 0)).toBeCloseTo(coneAt(30, 0), 9); // evening (west) and dawn (east) alike
    expect(coneAt(ZL.refDeg, 0)).toBeCloseTo(1, 1);
  });

  it('Z3 it widens upward and fades across the path', () => {
    const halfAt = (el: number) => { let b = 0; while (coneAt(el, b) > coneAt(el, 0) / Math.E) b += 0.1; return b; };
    expect(halfAt(60)).toBeGreaterThan(halfAt(15));
    expect(halfAt(15)).toBeGreaterThan(ZL.wBase * 0.9);
    expect(coneAt(25, 40)).toBeLessThan(coneAt(25, 0) * 0.01);
  });

  it('Z4 the path is the sun\'s own (sky.ts): unit, below the horizon at night, up at noon', () => {
    const a = (tod: number) => (tod - 0.25) * Math.PI * 2;
    for (const t of [0, 0.3, 0.5, 0.9]) expect(Math.hypot(...pathDir(a(t)))).toBeCloseTo(1, 9);
    expect(pathDir(a(0.5))[1]).toBeGreaterThan(0.9);
    expect(pathDir(a(0.0))[1]).toBeLessThan(-0.9);
  });

  it('Z5 one hooked draw: 3 marked lines before GFX-FOGSKY, ?zodiacal=0, none on Low; GLSL is safe', () => {
    expect(zodiacalOff('?zodiacal=0')).toBe(true);
    expect(zodiacalOff('?x=1&zodiacal=0')).toBe(true);
    expect(zodiacalOff('?zodiacal=1')).toBe(false);
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-ZODIACAL/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('zodiacal.update(')).toBeLessThan(main.indexOf('fogSky.update('));
    expect(main.indexOf('zodiacal.update(')).toBeGreaterThan(main.indexOf('nightclouds.update('));
    const src = read('render/zodiacal.ts');
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/AdditiveBlending/);
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(ZODIACAL_GLSL).not.toMatch(/`/);
    expect(ZODIACAL_GLSL).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(ZODIACAL_GLSL).not.toMatch(/NaN|Infinity|undefined/);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    expect(src.slice(f0, src.indexOf('}`;', f0))).not.toMatch(/`/);
  });
});
