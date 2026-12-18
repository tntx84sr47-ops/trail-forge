import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { WETSHORE_GLSL, WS, exposure, period, runUp, wetness, wetshoreOff } from '../client/src/render/wetshore-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-WETSHORE', () => {
  it('W1 at and under the waterline the sand is wet; high up the bank it is dry (no wind, no rain)', () => {
    expect(wetness(0, 3, 0.05, 6, 0).wet).toBe(1);
    expect(wetness(-0.2, 3, 0.05, 6, 0).wet).toBe(1);
    expect(wetness(1, 3, 0.05, 6, 0).wet).toBeLessThan(1e-6);
    expect(wetness(0.03, 3, 0.02, 6, 0.6).wet).toBeGreaterThan(0.5); // the capillary damp band
  });

  it('W2 the swash: a sheet covers a mid height for part of each cycle, then the sand dries over seconds', () => {
    const R = 0.12, P = 6, h = 0.06;
    let under = 0, n = 0, lastOff = -1;
    for (let t = 0; t < P; t += 0.01) {
      const w = wetness(h, t, R, P, 0);
      n++; if (w.sheet) under++;
      if (!w.sheet && lastOff < 0 && t > 0.5 && wetness(h, t - 0.01, R, P, 0).sheet) lastOff = t;
    }
    expect(under / n).toBeGreaterThan(0.1);
    expect(under / n).toBeLessThan(0.5);
    expect(lastOff).toBeGreaterThan(0);
    expect(wetness(h, lastOff + 0.02, R, P, 0).wet).toBeGreaterThan(0.95);
    // a long, slow swell: the drying is seen whole before the next sheet arrives
    const P2 = 30;
    let off2 = -1;
    for (let t = 0.5; t < P2 && off2 < 0; t += 0.01) if (!wetness(h, t, R, P2, 0).sheet && wetness(h, t - 0.01, R, P2, 0).sheet) off2 = t;
    expect(wetness(h, off2 + WS.dryS, R, P2, 0).wet).toBeCloseTo(Math.exp(-1), 1);
    expect(wetness(R * 1.5, 1.2, R, P, 0).sheet).toBe(0); // never above the run-up
    // the foam front rides only while the water climbs
    let front = 0;
    for (let t = 0; t < P; t += 0.002) front = Math.max(front, wetness(h, t, R, P, 0).front);
    expect(front).toBeGreaterThan(0.5);
  });

  it('W3 the downwind shore takes the bigger swash; more wind, bigger and quicker', () => {
    expect(exposure(0, 1, 0)).toBe(1); // a shore facing +x with the wind blowing to +x: the waves are driven onto it
    expect(exposure(Math.PI, 1, 0)).toBe(0);
    expect(runUp(0.7, 1)).toBeGreaterThan(runUp(0.7, 0));
    expect(runUp(1, 0.5)).toBeGreaterThan(runUp(0.2, 0.5));
    expect(runUp(0, 1)).toBeCloseTo(WS.runLo, 9);
    expect(period(1)).toBeLessThan(period(0));
  });

  it('W4 rain darkens the whole band', () => {
    expect(wetness(0.3, 2, 0.05, 6, 0, 1).wet).toBeGreaterThan(wetness(0.3, 2, 0.05, 6, 0, 0).wet + 0.3);
    expect(wetshoreOff('?wetshore=0')).toBe(true);
    expect(wetshoreOff('?wetshore=1')).toBe(false);
  });

  it('W5 wired: 3 marked lines after GFX-CAUSTICS; one ring before the water on the real bank; Low / saver off; GLSL safe', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-WETSHORE/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('wetShore.update(')).toBeGreaterThan(main.indexOf('caustics.update('));
    const src = read('render/wetshore.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/bankR\(env/); // the real shoreline (croc-shore, read-only)
    expect(src).toMatch(/renderOrder = 0\.5/); // the lake (renderOrder 1) lies over its wet edge
    expect(src).toMatch(/polygonOffset = true/);
    expect(src).toMatch(/depthWrite: false/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    for (const f of ['render/terrain.ts', '../../shared/world/croc-shore.ts']) expect(read(f)).not.toMatch(/wetshore/i);
    expect(WETSHORE_GLSL).not.toMatch(/`|NaN|Infinity|undefined/);
    const f0 = src.indexOf('`', src.indexOf('const FRAG')) + 1;
    expect(src.slice(f0, src.indexOf('}`;', f0)).replace(/\$\{[^}]*\}/g, '')).not.toMatch(/`/);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample|patch)\b\s*=/);
  });
});
