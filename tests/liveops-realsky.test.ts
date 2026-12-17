import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { REAL_STARS_N } from '../client/src/render/data/real-stars';
import {
  NIGHT,
  PLANETS,
  type V3,
  apply,
  celestial,
  limitMag,
  outerPlanet,
  realCatalogue,
  realskyOff,
  skyCatalogue,
  skyMatrix,
  starVis,
  venusDir,
  venusElong,
  venusVis,
} from '../client/src/render/nightsky-model';

const root = (p: string) => new URL(`../${p}`, import.meta.url);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const near = (c: V3, ra: number, dec: number) => dot(c, celestial(ra, dec)) > Math.cos((0.2 * Math.PI) / 180);

describe('LIVEOPS GFX-REALSKY', () => {
  it('R1 the real stars: Sirius the brightest, Polaris at the pole, Betelgeuse orange and Rigel blue-white', () => {
    const c = realCatalogue();
    expect(c.length).toBe(REAL_STARS_N);
    expect(c.length).toBeGreaterThan(2500);
    const sirius = c[0]!;
    expect(sirius.mag).toBeCloseTo(-1.44, 1);
    expect(near(sirius.d, 101.29, -16.72)).toBe(true);
    const polaris = c.find((s) => s.d[2] > 0.9997 && s.mag < 2.2)!;
    expect(polaris).toBeTruthy();
    const bet = c.find((s) => near(s.d, 88.79, 7.41))!;
    const rig = c.find((s) => near(s.d, 78.63, -8.2))!;
    expect(bet.col[0]).toBeGreaterThan(bet.col[2]);
    expect(rig.col[2]).toBeGreaterThan(rig.col[0] - 0.05);
    // the drawn sky: the real ones first, a faint seeded fill below their limit up to NIGHT.stars
    const sky = skyCatalogue();
    expect(sky.length).toBe(NIGHT.stars);
    const lim = Math.max(...c.map((s) => s.mag));
    for (const s of sky.slice(c.length)) expect(s.mag).toBeGreaterThanOrEqual(lim - 1e-6);
    expect(skyCatalogue(NIGHT.stars, false).length).toBe(NIGHT.stars);
  });

  it('R1 the sky of the season: the Milky Way core on wet (summer) nights, Orion on dry (winter) nights; Polaris fixed', () => {
    const gc = celestial(266.4, -28.9), orion = celestial(84.05, -1.2), polaris = celestial(37.95, 89.26);
    const wet = skyMatrix(0.92, NIGHT.lat, 3), dry = skyMatrix(0.92, NIGHT.lat, 9);
    expect(apply(wet, gc)[1]).toBeGreaterThan(0.5);
    expect(apply(wet, orion)[1]).toBeLessThan(0);
    expect(apply(dry, orion)[1]).toBeGreaterThan(0.8);
    expect(apply(dry, orion)[2]).toBeLessThan(0.5);
    for (const m of [wet, dry, skyMatrix(0.3, NIGHT.lat, 5.5)]) {
      const p = apply(m, polaris);
      expect(Math.asin(p[1])).toBeCloseTo(NIGHT.lat, 1);
      expect(p[2]).toBeLessThan(0); // north
    }
  });

  it('R2 Venus: the evening star east of the sun, the morning star west of it, lost in the glare near it', () => {
    let lo = 0, hi = 0;
    for (let t = 0; t < PLANETS.venus.period * PLANETS.daySec; t += 30) {
      const e = venusElong(t);
      lo = Math.min(lo, e);
      hi = Math.max(hi, e);
    }
    expect(hi).toBeCloseTo(PLANETS.venus.maxElong, 0);
    expect(lo).toBeCloseTo(-PLANETS.venus.maxElong, 0);
    expect(venusVis(0)).toBe(0);
    expect(venusVis(40)).toBe(1);
    // an evening-star day: just after sunset Venus stands above the western horizon
    let t = 0;
    while (venusElong(t) < 35) t += 30;
    const v = venusDir(0.78, t);
    expect(v[1]).toBeGreaterThan(0.2);
    expect(v[0]).toBeLessThan(0); // west
    // and it shows before any star: brightest thing at dusk
    const dusk = limitMag(0.765, 'clear', false);
    expect(starVis(PLANETS.venus.mag, dusk)).toBeGreaterThan(starVis(-1.44, dusk));
    expect(starVis(PLANETS.venus.mag, limitMag(0.5, 'clear', false))).toBe(0); // not by day
  });

  it('R2 the outer planets keep to the ecliptic and wander slowly among the stars', () => {
    const eq = Math.sin(PLANETS.obliquity) + 1e-9;
    for (let i = 0; i < PLANETS.outer.length; i++) {
      const a = outerPlanet(i, 0), b = outerPlanet(i, 10 * PLANETS.daySec);
      expect(Math.abs(a[2])).toBeLessThanOrEqual(eq); // within the ecliptic's tilt of the equator
      expect(dot(a, b)).toBeLessThan(0.9999); // it moved in ten days
      expect(dot(a, b)).toBeGreaterThan(0.2); // but slowly
    }
  });

  it('the data: generated with its BSD-3 notice, small, no runtime download; ?realsky=0 falls back', () => {
    const data = readFileSync(root('client/src/render/data/real-stars.ts'), 'utf8');
    expect(data).toContain('Olaf Frohn');
    expect(data).toContain('Redistribution and use in source and binary forms');
    expect(statSync(root('client/src/render/data/real-stars.ts')).size).toBeLessThan(80_000);
    expect(readFileSync(root('scripts/gen-real-stars.mjs'), 'utf8')).toContain('stars.6.json');
    expect(data).not.toMatch(/https?:\/\//);
    expect(realskyOff('?realsky=0')).toBe(true);
    expect(realskyOff('?realsky=1')).toBe(false);
  });
});
