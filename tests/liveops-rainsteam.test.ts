import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { RS2, groundSpots, hs, rainsteamOff, steamK, wispAt } from '../client/src/render/rainsteam-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-RAINSTEAM', () => {
  it('S1 steam needs a soaked world, no rain, daylight and the sun out', () => {
    expect(steamK(1, 0, 1, 0.8, 'clear')).toBeCloseTo(1, 9);
    expect(steamK(0, 0, 1, 0.8, 'clear')).toBe(0); // dry
    expect(steamK(1, 1, 1, 0.8, 'clear')).toBe(0); // still raining
    expect(steamK(1, 0, 0, 0.8, 'clear')).toBe(0); // night
    expect(steamK(1, 0, 1, -0.2, 'clear')).toBe(0); // sun down
    expect(steamK(1, 0, 1, 0.8, 'fog')).toBe(0);
    expect(steamK(1, 0, 1, 0.8, 'rain')).toBe(0);
    expect(steamK(0.6, 0, 1, 0.8, 'clear')).toBeLessThan(steamK(0.9, 0, 1, 0.8, 'clear')); // fades as things dry
    expect(rainsteamOff('?rainsteam=0')).toBe(true);
    expect(rainsteamOff('?rainsteam=1')).toBe(false);
  });

  it('S2 a wisp rises fast off the surface then slows, grows, and fades in and out', () => {
    const a = wispAt(0.1 * RS2.life, 0, false), b = wispAt(0.5 * RS2.life, 0, false), c = wispAt(0.9 * RS2.life, 0, false);
    expect(a.rise).toBeLessThan(b.rise);
    expect(b.rise - a.rise).toBeGreaterThan(c.rise - b.rise);
    expect(c.size).toBeGreaterThan(a.size);
    expect(wispAt(0, 0, false).a).toBe(0);
    expect(b.a).toBeGreaterThan(c.a);
    expect(wispAt(0.5 * RS2.life, 0, true).rise).toBeLessThan(b.rise); // ground wisps stay low
  });

  it('S3 ground spots ring the camera and stay put while you walk inside a cell', () => {
    const s = groundSpots(104, -48); // a cell centre (8 m grid)
    expect(s).toHaveLength(RS2.ground);
    for (const p of s) {
      const r = Math.hypot(p.x - 104, p.z + 48);
      expect(r).toBeGreaterThanOrEqual(RS2.groundLo - 1e-9);
      expect(r).toBeLessThanOrEqual(RS2.groundHi + 1e-9);
    }
    expect(groundSpots(106.5, -46)).toEqual(s);
    expect(groundSpots(130, -50)).not.toEqual(s);
    for (const n of [0, 3.3, -8]) expect(hs(n)).toBeLessThan(1);
  });

  it('S4 sources come from the shared roof and crown scans (no new scene walk of its own kinds)', () => {
    const src = read('render/rainsteam.ts');
    expect(src).toMatch(/forNearBuildings/);
    expect(src).toMatch(/roofOf\(/);
    expect(src).toMatch(/forNearCrowns/);
    expect(read('render/canopydrip.ts')).toMatch(/export function forNearCrowns/);
  });

  it('S5 wired: 3 marked lines after GFX-CANOPYDRIP; 1 instanced draw; off on Low / battery saver; GLSL safe', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-RAINSTEAM\b/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('rainSteam.update(')).toBeGreaterThan(main.indexOf('canopyDrip.update('));
    const src = read('render/rainsteam.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/InstancedBufferGeometry/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/fx\.wet\.value/);
    expect(src).not.toMatch(/smoothstep\(1\., \.|\bdFdx\b|\bhalf\s*=|\binput\b|\boutput\b/);
  });
});
