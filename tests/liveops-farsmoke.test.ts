import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FS, PLUME_GLSL, farsmokeOff, lean, plumeDensity, plumes, smokeK, weatherSmoke } from '../client/src/render/farsmoke-model';
import { FL, farLights } from '../client/src/render/farlights-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const SEED = 4242, RA = -2.2;
const P = plumes(SEED, RA);
const share = (tod: number) => P.filter((p) => smokeK(p, tod) > 0.3).length / P.length;

describe('LIVEOPS GFX-FARSMOKE', () => {
  it('S1 one plume per FARLIGHTS hamlet (the same villages) plus a few farms, deterministic', () => {
    expect(plumes(SEED, RA)).toEqual(P);
    expect(P.length).toBe(FL.hamlets + FS.loneFarms);
    const lights = farLights(SEED, RA);
    for (let h = 0; h < FL.hamlets; h++) {
      const ws = lights.filter((l) => !l.glow && l.hamlet === h);
      const p = P[h]!;
      expect(p.ring).toBe(ws[0]!.ring);
      for (const l of ws) expect(Math.abs(l.ang - p.ang)).toBeLessThan(FL.spreadAng * 2);
      expect(p.y).toBeCloseTo(Math.min(...ws.map((l) => l.y)), 9); // rises from its lowest house
    }
    for (const p of P) {
      expect(p.h).toBeGreaterThanOrEqual(FS.hLo * 0.85 - 1e-9);
      expect(p.h).toBeLessThanOrEqual(FS.hHi);
      expect(p.ring).toBeLessThan(2); // never on the snowy range
    }
  });

  it('S2 breakfast and supper fires, a few at midday, none at night', () => {
    expect(share(0.0)).toBe(0); // midnight
    expect(share(0.8)).toBe(0); // evening dark: the windows take over
    const breakfast = share(0.31), supper = share(0.67), noon = share(0.5);
    expect(breakfast).toBeGreaterThan(0.7);
    expect(supper).toBeGreaterThan(0.7);
    expect(noon).toBeLessThan(breakfast);
    expect(noon).toBeGreaterThan(0.1);
    for (const p of P) for (let t = 0; t < 1; t += 0.01) expect(Number.isFinite(smokeK(p, t))).toBe(true);
  });

  it('S3 the plume shape: narrow at the chimney, wide and faint at the top, bent by the wind', () => {
    const at = (u: number, v: number, b = 0) => plumeDensity(u, v, b, 0.3, 0);
    expect(at(0, 0)).toBe(0); // soft start
    // narrow low, wide high
    const width = (v: number) => { // full width at half maximum, at that height
      const ds: number[] = [];
      for (let u = -2.7; u <= 2.7; u += 0.01) ds.push(plumeDensity(u, v, 0, 0.3, 0));
      const m = Math.max(...ds);
      return ds.filter((d) => d > m / 2).length;
    };
    expect(width(0.7)).toBeGreaterThan(width(0.15) * 2.5);
    expect(at(0, 1)).toBe(0); // gone at the top
    // the wind leans the top downwind, the base stays
    const peak = (v: number, b: number) => {
      let best = -9, bu = 0;
      for (let u = -2.7; u <= 2.7; u += 0.01) { const d = plumeDensity(u, v, b, 0.3, 0); if (d > best) { best = d; bu = u; } }
      return bu;
    };
    expect(peak(0.8, lean(1))).toBeGreaterThan(peak(0.8, 0) + 0.5);
    expect(Math.abs(peak(0.1, lean(1)) - peak(0.1, 0))).toBeLessThan(0.1);
    expect(lean(1)).toBeGreaterThan(lean(0));
  });

  it('weather: rain beats it down, fog and storm hide it; GLSL mirrors the JS', () => {
    expect(weatherSmoke('clear')).toEqual([1, 1]);
    expect(weatherSmoke('fog')).toEqual([0, 0]);
    expect(weatherSmoke('storm')).toEqual([0, 0]);
    const [s, h] = weatherSmoke('rain');
    expect(s).toBeLessThan(1);
    expect(h).toBeLessThan(1);
    expect(PLUME_GLSL).toContain(`float w = 0.07 + ${FS.widthTop}*v;`);
    expect(PLUME_GLSL).toContain('pow(1.0 - v, 1.3)');
    expect(farsmokeOff('?farsmoke=0')).toBe(true);
    expect(farsmokeOff('?y=1')).toBe(false);
  });

  it('hooks: ≤3 marked lines after horizon.update, 1 draw, double-sided quads, horizon files untouched', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => l.includes('GFX-FARSMOKE'));
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.every((l) => l.includes('==== LIVEOPS ===='))).toBe(true);
    expect(main.indexOf('farSmoke.update(game.state, horizon.info')).toBeGreaterThan(main.indexOf('horizon.update(game, camRig.camera.position)'));
    const src = read('render/farsmoke.ts');
    expect(src.match(/new THREE\.(Points|Mesh|LineSegments)\(/g)).toHaveLength(1);
    expect(src).toContain('side: THREE.DoubleSide'); // the quads turn to the camera: either winding (the first build was culled)
    expect(read('render/horizon.ts')).not.toContain('FARSMOKE');
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
  });
});
