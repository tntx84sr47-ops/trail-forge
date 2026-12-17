import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TWI, beltK, glowK, shadowTop, sunAz, sunSin, twilightDusk, twilightOff, washK } from '../client/src/render/twilight-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-TWILIGHT', () => {
  it('T1 palette: unchanged by day, carried below the horizon, night by endSin; never lowers sky.ts weight', () => {
    for (const tod of [0.3, 0.5, 0.7, 0.735]) expect(twilightDusk(0.4, tod)).toBe(0.4);
    expect(twilightDusk(0, 0.7501)).toBeCloseTo(TWI.duskAtSet, 2);
    expect(twilightDusk(0, 0.2499)).toBeCloseTo(TWI.duskAtSet, 2); // dawn mirrors dusk
    expect(twilightDusk(0, 0.76)).toBeGreaterThan(twilightDusk(0, 0.775));
    expect(twilightDusk(0, 0.775)).toBeGreaterThan(0.1); // a real blue hour, not a snap
    expect(twilightDusk(0, 0.85)).toBe(0);
    expect(twilightDusk(0, 0)).toBe(0);
    expect(twilightDusk(0.9, 0.76)).toBe(0.9);
    // smooth: no step bigger than a few % between neighbouring clock ticks
    for (let t = 0.7; t < 0.85; t += 0.0005) expect(Math.abs(twilightDusk(0, t + 0.0005) - twilightDusk(0, t))).toBeLessThan(0.06);
  });

  it('T1 wash: none while the sun is up, eases in at sunset, gone in the night', () => {
    expect(washK(0.5)).toBe(0);
    expect(washK(0.745)).toBe(0);
    expect(washK(0.755)).toBeGreaterThan(0.8);
    expect(washK(0.245)).toBeGreaterThan(0.8);
    expect(washK(0.9)).toBe(0);
    for (let t = 0.74; t < 0.85; t += 0.0005) expect(Math.abs(washK(t + 0.0005) - washK(t))).toBeLessThan(0.08);
  });

  it('T2 Earth shadow rises as the sun sinks; Belt of Venus and T3 afterglow live only around sunset', () => {
    expect(shadowTop(0.755)).toBeLessThan(shadowTop(0.765));
    expect(shadowTop(0.765)).toBeLessThan(shadowTop(0.78));
    expect(shadowTop(0)).toBeLessThanOrEqual(0.3);
    expect(beltK(0.5)).toBe(0);
    expect(beltK(0.76)).toBeGreaterThan(0.9);
    expect(beltK(0.0)).toBe(0);
    expect(glowK(0.5)).toBe(0);
    expect(glowK(0.76)).toBeGreaterThan(0.9);
    expect(glowK(0.24)).toBeGreaterThan(0.9);
    expect(glowK(0.0)).toBe(0);
  });

  it('sun azimuth follows sky.ts placement: east at dawn, west at dusk', () => {
    expect(Math.cos(sunAz(0.25))).toBeGreaterThan(0.9);
    expect(Math.cos(sunAz(0.75))).toBeLessThan(-0.9);
    expect(sunSin(0.5)).toBeCloseTo(1);
  });

  it('?twilight=0, budget and wiring: 1 draw, 0 lights, marked hooks in main.ts and sky.ts', () => {
    expect(twilightOff('?twilight=0')).toBe(true);
    expect(twilightOff('?a=1&twilight=0')).toBe(true);
    expect(twilightOff('?twilight=1')).toBe(false);
    const src = read('render/twilight.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/); // GLSL reserved words
    const main = read('main.ts').split('\n').filter((l) => /GFX-TWILIGHT/.test(l));
    expect(main.length).toBe(3);
    for (const l of main) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-TWILIGHT/);
    const sky = read('render/sky.ts').split('\n').filter((l) => /GFX-TWILIGHT/.test(l));
    expect(sky.length).toBe(3);
    for (const l of sky) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-TWILIGHT/);
  });
});
