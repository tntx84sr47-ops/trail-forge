import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  GAL_CENTRE,
  GAL_POLE,
  NIGHT,
  apply,
  bvColor,
  catalogue,
  darkK,
  limitMag,
  magFor,
  milkyAt,
  milkyK,
  nightskyOff,
  skyMatrix,
  starVis,
  twinkleAmp,
  type V3,
} from '../client/src/render/nightsky-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');
const len = (v: V3) => Math.hypot(v[0], v[1], v[2]);

describe('LIVEOPS GFX-NIGHTSKY', () => {
  it('N1 the catalogue: the same everywhere, few bright and many faint stars, real colours', () => {
    const c = catalogue(NIGHT.stars);
    expect(catalogue(NIGHT.stars)).toEqual(c);
    for (const s of c) expect(len(s.d)).toBeCloseTo(1, 5);
    const bright = c.filter((s) => s.mag < 2).length, mid = c.filter((s) => s.mag >= 2 && s.mag < 4).length, faint = c.filter((s) => s.mag >= 4).length;
    expect(bright).toBeLessThan(mid);
    expect(mid * 3).toBeLessThan(faint);
    expect(magFor(0)).toBeCloseTo(NIGHT.magMin, 5);
    expect(magFor(1)).toBeCloseTo(NIGHT.magMax, 5);
    const hot = bvColor(-0.3), cool = bvColor(1.6);
    expect(hot[2]).toBeGreaterThan(hot[0]); // blue-white
    expect(cool[0]).toBeGreaterThan(cool[2]); // orange
    // faint stars crowd toward the Milky Way
    const near = c.filter((s) => s.mag > 4 && milkyAt(s.d) > 0.3).length / c.filter((s) => s.mag > 4).length;
    const nearAll = catalogue(3000, 7).filter((s) => s.mag <= 4 && milkyAt(s.d) > 0.3).length / catalogue(3000, 7).filter((s) => s.mag <= 4).length;
    expect(near).toBeGreaterThan(nearAll * 1.5);
  });

  it('N3 the sky turns once a day round a fixed pole raised by the latitude; stars rise in the east', () => {
    const pole: V3 = [0, 0, 1];
    for (const tod of [0, 0.3, 0.7]) {
      const m = skyMatrix(tod);
      const p = apply(m, pole);
      expect(p[1]).toBeCloseTo(Math.sin(NIGHT.lat), 6);
      expect(p[2]).toBeLessThan(0); // north = −z
      for (const v of [[1, 0, 0], [0, 1, 0]] as V3[]) expect(len(apply(m, v))).toBeCloseTo(1, 6);
    }
    // an equator star: in the east, then higher a little later, the same place a day later
    const ra = (tod: number) => apply(skyMatrix(tod), [Math.cos(-NIGHT.phase), Math.sin(-NIGHT.phase), 0]);
    const a = ra(0.25), b = ra(0.3);
    expect(a[0]).toBeCloseTo(1, 5);
    expect(b[1]).toBeGreaterThan(a[1]);
    ra(1.25).forEach((v, i) => expect(v).toBeCloseTo(a[i]!, 5));
    // the galactic centre is up in the south late in the evening
    const gc = apply(skyMatrix(0.92), GAL_CENTRE);
    expect(gc[1]).toBeGreaterThan(0.4);
    expect(gc[2]).toBeGreaterThan(0.5);
  });

  it('stars come out brightest first; the moon and fog wash out faint ones; nothing in rain or storm or by day', () => {
    expect(darkK(0.5)).toBe(0);
    expect(darkK(0)).toBe(1);
    expect(starVis(-1, limitMag(0.5, 'clear', false))).toBe(0);
    const dusk = limitMag(0.775, 'clear', true);
    expect(starVis(0, dusk)).toBeGreaterThan(starVis(4, dusk));
    expect(limitMag(0, 'clear', false)).toBeCloseTo(NIGHT.limit);
    expect(limitMag(0, 'clear', true)).toBeLessThan(limitMag(0, 'clear', false));
    expect(limitMag(0, 'fog', true)).toBeLessThan(limitMag(0, 'clear', true) - 2);
    for (const w of ['rain', 'storm'] as const) {
      expect(starVis(-2, limitMag(0, w, true))).toBe(0);
      expect(milkyK(0, w, true)).toBe(0);
    }
    expect(milkyK(0, 'clear', false)).toBe(1);
    expect(milkyK(0, 'clear', true)).toBeLessThan(1);
    expect(milkyK(0.78, 'clear', true)).toBeLessThan(milkyK(0, 'clear', true));
  });

  it('N2 the Milky Way: brightest at the galactic centre, a band fading off the plane; twinkle strongest low down', () => {
    expect(milkyAt(GAL_CENTRE)).toBeGreaterThan(0.9);
    const off: V3 = [-GAL_CENTRE[0], -GAL_CENTRE[1], -GAL_CENTRE[2]]; // the anticentre: still on the band, fainter
    expect(milkyAt(off)).toBeGreaterThan(0.2);
    expect(milkyAt(off)).toBeLessThan(milkyAt(GAL_CENTRE));
    expect(milkyAt(GAL_POLE)).toBeLessThan(0.01); // straight off the plane: dark
    expect(twinkleAmp(0.05)).toBeGreaterThan(twinkleAmp(0.9) * 4);
  });

  it('?nightsky=0, budget and wiring: 3 draws (stars, Milky Way, GFX-REALSKY planets), 0 lights, fewer stars on Low, 3 marked hooks', () => {
    expect(nightskyOff('?nightsky=0')).toBe(true);
    expect(nightskyOff('?a=1&nightsky=0')).toBe(true);
    expect(nightskyOff('?nightsky=1')).toBe(false);
    expect(NIGHT.starsLow * 3).toBeLessThanOrEqual(NIGHT.stars);
    const src = read('render/nightsky.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(3);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(src).toContain("st.quality === 'low'");
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-NIGHTSKY/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-NIGHTSKY/);
  });
});
