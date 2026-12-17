import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { MistEnv } from '../client/src/render/mist-model';
import { rng, waterField } from '../client/src/render/waterlife-model';
import { RW, dropRing, easeRain, patchSheets, rainTarget, rainwaterOff, ringDensity, splashRate, splashSpot, sprayK, surfaceAt } from '../client/src/render/rainwater-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

// a river falling 2 m over 100 m along +x (surface 10 → 8), plus a tarn far away
const env: MistEnv = {
  rivers: [{ id: 'r', width: 6, pts: Array.from({ length: 21 }, (_, i) => ({ x: i * 5, z: 0, s: i * 5, surface: 10 - i * 0.1 })) }],
  height: () => 0,
  half: 500,
  lake: null,
  pools: [{ x: 400, z: 400, level: 50, r: 12 }],
};

describe('LIVEOPS GFX-RAINWATER', () => {
  it('follows the weather smoothly: rain and storm only, a downpour for the spray, less on lower graphics', () => {
    expect(rainTarget('clear')).toBe(0);
    expect(rainTarget('fog')).toBe(0);
    expect(rainTarget('rain')).toBeGreaterThan(0);
    expect(rainTarget('storm')).toBe(1);
    let k = 0;
    for (let i = 0; i < 10; i++) k = easeRain(k, 1, 0.1);
    expect(k).toBeCloseTo(RW.ease, 5); // 1 s of easing
    expect(easeRain(0.5, 0, 10)).toBe(0);
    expect(ringDensity(0)).toBe(0);
    expect(ringDensity(1)).toBeLessThan(1);
    expect(splashRate(1, 'high')).toBeGreaterThan(splashRate(1, 'low'));
    expect(splashRate(0, 'high')).toBe(0);
    expect(sprayK(rainTarget('rain'), 'high')).toBe(0); // plain rain: no spray
    expect(sprayK(1, 'high')).toBe(1);
    expect(sprayK(1, 'low')).toBe(0);
  });

  it('splashes land in front of the camera, within the splash ring', () => {
    const r = rng(5);
    for (let i = 0; i < 500; i++) {
      const p = splashSpot(10, 20, 0, 1, r);
      const d = Math.hypot(p.x - 10, p.z - 20);
      expect(d).toBeGreaterThanOrEqual(RW.splashNear - 1e-9);
      expect(d).toBeLessThanOrEqual(RW.splashFar + 1e-9);
      expect(p.z - 20).toBeGreaterThan(-d * 0.6); // mostly ahead (±117°)
    }
  });

  it('the patch follows a sloping river: the surface blends the nearby sheets, none away from water', () => {
    const f = waterField(env);
    const sh = patchSheets(f, 50, 8);
    expect(sh.length).toBeGreaterThan(0);
    expect(sh.length).toBeLessThanOrEqual(RW.sheets);
    const up = surfaceAt(sh, 30, 0)!, down = surfaceAt(sh, 70, 0)!;
    expect(up).toBeGreaterThan(down); // downstream is lower
    expect(Math.abs(surfaceAt(sh, 50, 0)! - 9.0)).toBeLessThan(0.25); // 10 − 50·0.02
    expect(surfaceAt(sh, 50, 200)).toBeNull();
    expect(patchSheets(f, -300, -300)).toEqual([]);
    expect(patchSheets(null, 0, 0)).toEqual([]);
    const tarn = patchSheets(f, 400, 410);
    expect(surfaceAt(tarn, 400, 400)).toBeCloseTo(50);
  });

  it('a drop ring opens fast and fades', () => {
    expect(dropRing(0).a).toBe(0);
    expect(dropRing(1).a).toBe(0);
    expect(dropRing(0.2).r).toBeGreaterThan(0.4);
    expect(dropRing(0.2).a).toBeGreaterThan(dropRing(0.6).a);
  });

  it('?rainwater=0, budget and wiring: ≤2 draws, 0 lights, the lake left to its own shader, 3 marked hooks', () => {
    expect(rainwaterOff('?rainwater=0')).toBe(true);
    expect(rainwaterOff('?a=1&rainwater=0')).toBe(true);
    expect(rainwaterOff('?rainwater=1')).toBe(false);
    const src = read('render/rainwater.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(2);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(src).toContain('lake: null');
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-RAINWATER/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-RAINWATER/);
  });
});
