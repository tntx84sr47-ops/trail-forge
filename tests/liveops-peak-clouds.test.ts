import { describe, expect, it } from 'vitest';
import {
  capTarget, easeCap, findSummits, MAX_SUMMITS, MIN_SUMMIT, peakCloudsOn, puffCentre, puffRadius, puffSeeds, PUFFS, SUMMIT_SPACING,
} from '../client/src/render/peak-clouds-model.ts';
import { createHeightContext } from '../shared/terrain.ts';

/** GFX-PEAK-CLOUDS: the pure rules (client/src/render/peak-clouds-model.ts has no three import). */
describe('GFX-PEAK-CLOUDS summits', () => {
  it('a v2 world: the Stone Ridge top (~200 m, NW of the camp) is found first', () => {
    for (const seed of [1, 42, 777]) {
      const ctx = createHeightContext(seed, 'moontrail', 2);
      const s = findSummits((x, z) => ctx.heightAt(x, z));
      expect(s.length).toBeGreaterThan(0);
      expect(s.length).toBeLessThanOrEqual(MAX_SUMMITS);
      expect(s[0]!.y).toBeGreaterThan(190);
      expect(s[0]!.x).toBeLessThan(-500);
      expect(s[0]!.z).toBeLessThan(-400);
      for (const a of s) { expect(a.y).toBeGreaterThanOrEqual(MIN_SUMMIT); expect(a.slope).toBeGreaterThan(0); }
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) expect(Math.hypot(s[i]!.x - s[j]!.x, s[i]!.z - s[j]!.z)).toBeGreaterThanOrEqual(SUMMIT_SPACING);
    }
  });
  it('a v1 family world has no land that high: no caps, nothing drawn', () => {
    const ctx = createHeightContext(42, 'moontrail', 1);
    expect(findSummits((x, z) => ctx.heightAt(x, z))).toEqual([]);
  });
  it('a single cone gives one summit at its tip with its slope', () => {
    const s = findSummits((x, z) => 300 - 0.5 * Math.hypot(x - 100, z + 200));
    expect(s).toHaveLength(1);
    expect(s[0]!.x).toBe(100);
    expect(s[0]!.z).toBe(-200);
    expect(s[0]!.slope).toBeCloseTo(0.5, 5);
  });
});

describe('GFX-PEAK-CLOUDS weather', () => {
  it('fair weather: a small cap floating above the top; rain/storm: more, darker cloud hugging the slopes', () => {
    const c = capTarget('clear'), r = capTarget('rain'), st = capTarget('storm');
    expect(c.base).toBeGreaterThan(0);
    expect(c.hug).toBe(0);
    expect(r.amount).toBeGreaterThan(c.amount);
    expect(st.amount).toBeGreaterThanOrEqual(r.amount);
    expect(r.spread).toBeGreaterThan(c.spread);
    expect(r.dark).toBeGreaterThan(c.dark);
    expect(st.dark).toBeGreaterThan(r.dark);
    expect(r.hug).toBe(1);
    expect(capTarget('???')).toEqual(c);
  });
  it('clouds build over ~20 s, not in one frame; a long dt cannot jump', () => {
    const one = easeCap(capTarget('clear'), capTarget('storm'), 1 / 30);
    expect(one.amount).toBeLessThan(0.45);
    const later = [...Array(60 * 30)].reduce((s) => easeCap(s, capTarget('storm'), 1 / 30), capTarget('clear'));
    expect(later.amount).toBeGreaterThan(0.95);
    expect(easeCap(capTarget('clear'), capTarget('storm'), 3600).amount).toBeLessThan(0.5);
  });
});

describe('GFX-PEAK-CLOUDS puffs', () => {
  const top = { x: -720, y: 202, z: -640, slope: 0.27 };
  const seeds = puffSeeds(PUFFS);
  const at = (i: number) => [seeds[i * 4]!, seeds[i * 4 + 1]!, seeds[i * 4 + 2]!, seeds[i * 4 + 3]!];
  it('fair-weather puffs sit above the top, within spread + banner of it', () => {
    const st = capTarget('clear');
    for (let i = 0; i < PUFFS; i++) {
      const p = puffCentre(top, at(i), st, { x: 1, z: 0 });
      expect(p.y).toBeGreaterThanOrEqual(top.y + st.base - 1e-9);
      expect(Math.hypot(p.x - top.x, p.z - top.z)).toBeLessThanOrEqual(st.spread + st.banner + 1e-9);
    }
  });
  it('in rain the outer puffs follow the slope down (hug), so the cloud drapes the top', () => {
    const r = capTarget('rain');
    const ys = [...Array(PUFFS).keys()].map((i) => puffCentre(top, at(i), r, { x: 1, z: 0 }).y);
    expect(Math.min(...ys)).toBeLessThan(top.y - 15);
  });
  it('the banner trails downwind', () => {
    const st = capTarget('clear');
    const mean = (dir: { x: number; z: number }) => [...Array(PUFFS).keys()].reduce((s, i) => s + puffCentre(top, at(i), st, dir).x, 0) / PUFFS;
    expect(mean({ x: 1, z: 0 })).toBeGreaterThan(mean({ x: -1, z: 0 }) + 20);
  });
  it('seeds are deterministic and in 0..1; puffs are big soft blobs', () => {
    expect(puffSeeds(8)).toEqual(puffSeeds(8));
    for (const v of puffSeeds(PUFFS)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
    for (let i = 0; i < PUFFS; i++) { expect(puffRadius(at(i))).toBeGreaterThanOrEqual(22 * 0.6); expect(puffRadius(at(i))).toBeLessThanOrEqual(42); }
  });
  it('?peakclouds=0 switches it off', () => {
    expect(peakCloudsOn('')).toBe(true);
    expect(peakCloudsOn('?gpu=1&peakclouds=0')).toBe(false);
  });
});
