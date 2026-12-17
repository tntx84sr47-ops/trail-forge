import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HALO, angleBetween, bodyDir, dogAz, haloK, halosOff, periodId, skyK } from '../client/src/render/halos-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const D = HALO.daySec;

describe('LIVEOPS GFX-HALOS', () => {
  it('the body: the sun by day, the moon by night, unit vectors above the horizon', () => {
    const day = bodyDir(0.5), night = bodyDir(0.0);
    expect(day.moon).toBe(false);
    expect(night.moon).toBe(true);
    for (const b of [day, night, bodyDir(0.3), bodyDir(0.85)]) {
      expect(Math.hypot(...b.d)).toBeCloseTo(1, 6);
      expect(b.d[1]).toBeGreaterThan(0);
    }
    expect(bodyDir(0.5).d[1]).toBeGreaterThan(0.95); // noon: overhead
  });

  it('one weather draw per day and per night; a night spans midnight', () => {
    expect(periodId(10, 0.5)).toEqual({ id: 0, night: false });
    expect(periodId(D + 10, 0.5).id).toBe(2);
    expect(periodId(10, 0.9)).toEqual({ id: 1, night: true });
    expect(periodId(D + 5, 0.05)).toEqual({ id: 1, night: true }); // after midnight: the same night
  });

  it('H1–H3 show on about the season share of days, never under rain or storm, and fade in with the light', () => {
    let wet = 0, dry = 0, cor = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      if (haloK(0.4, i * D, 'clear', 'wet').halo > 0) wet++;
      if (haloK(0.4, i * D, 'clear', 'dry').halo > 0) dry++;
      if (haloK(0.9, i * D, 'clear', 'wet').corona > 0) cor++;
      for (const w of ['rain', 'storm'] as const) expect(haloK(0.4, i * D, w, 'wet')).toEqual({ halo: 0, dogs: 0, corona: 0 });
      expect(haloK(0.4, i * D, 'clear', 'wet').corona).toBe(0); // no corona round the sun
    }
    expect(wet / N).toBeGreaterThan(HALO.cirrus.wet - 0.06);
    expect(wet / N).toBeLessThan(HALO.cirrus.wet + 0.06);
    expect(dry / N).toBeLessThan(wet / N);
    expect(cor / N).toBeGreaterThan(HALO.corona.wet - 0.06);
    expect(cor / N).toBeLessThan(HALO.corona.wet + 0.06);
    expect(skyK('fog')).toBeGreaterThan(0);
    expect(skyK('fog')).toBeLessThan(1);
    // find a halo day: no halo with the sun on the horizon, full a bit later
    let day = 0;
    while (haloK(0.4, day * D, 'clear', 'wet').halo === 0) day++;
    expect(haloK(0.25, day * D, 'clear', 'wet').halo).toBe(0);
    expect(haloK(0.4, day * D, 'clear', 'wet').halo).toBe(1);
  });

  it('H2 sun dogs only with a low sun, and they move out as it climbs', () => {
    let day = 0;
    while (haloK(0.3, day * D, 'clear', 'wet').dogs === 0) day++;
    expect(haloK(0.3, day * D, 'clear', 'wet').dogs).toBeGreaterThan(0.5);
    expect(haloK(0.5, day * D, 'clear', 'wet').dogs).toBe(0); // noon: none
    expect(dogAz(0)).toBeGreaterThan(HALO.r);
    expect(dogAz(0.4)).toBeGreaterThan(dogAz(0.1));
    expect(angleBetween([1, 0, 0], [0, 1, 0])).toBeCloseTo(Math.PI / 2);
  });

  it('?halos=0, budget and wiring: 1 draw, 0 lights, 3 marked hooks, centred on the drawn disc', () => {
    expect(halosOff('?halos=0')).toBe(true);
    expect(halosOff('?x=1&halos=0')).toBe(true);
    expect(halosOff('?halos=1')).toBe(false);
    const src = read('render/halos.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(src).toContain('sub(cam.position)');
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-HALOS/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-HALOS/);
  });
});
