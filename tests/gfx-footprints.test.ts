import { describe, expect, it } from 'vitest';
import { FILL_LIFE, MUD_LIFE, printPos, printStrength, SNOW_LIFE, STRIDE, surfaceAt, Trail } from '../client/src/actors/footprints-model';

const walk = (t: Trail, metres: number, surf: 'snow' | 'mud' | null, step = 0.1) => {
  const out = [];
  for (let z = 0; z <= metres + 1e-9; z += step) out.push(...t.step(0, z, surf));
  return out;
};

describe('GFX-52 footprints model', () => {
  it('surfaces: snow cover first, then soaked ground; a dry meadow keeps nothing', () => {
    expect(surfaceAt(0.9, 0.9)).toBe('snow');
    expect(surfaceAt(0.1, 0.8)).toBe('mud');
    expect(surfaceAt(0.1, 0.2)).toBeNull();
  });

  it('a print per stride, alternating sides; nothing on dry ground or when standing', () => {
    const t = new Trail('adult');
    const ps = walk(t, 7.2, 'snow');
    expect(ps.length).toBeGreaterThanOrEqual(9);
    expect(ps.length).toBeLessThanOrEqual(10);
    expect(ps.every((p, i) => i === 0 || p.side !== ps[i - 1]!.side)).toBe(true);
    expect(walk(new Trail('adult'), 7, null)).toEqual([]);
    const still = new Trail('adult');
    still.step(0, 0, 'mud');
    for (let i = 0; i < 50; i++) expect(still.step(0, 0, 'mud')).toEqual([]);
  });

  it('children step shorter; horses leave hoof pairs; a teleport leaves no streak', () => {
    expect(walk(new Trail('toddler'), 8, 'mud').length).toBeGreaterThan(walk(new Trail('adult'), 8, 'mud').length);
    const h = walk(new Trail('horse'), STRIDE.horse * 4 + 0.05, 'snow');
    expect(h.length).toBe(8);
    expect(h.every((p) => p.hoof)).toBe(true);
    const t = new Trail('adult');
    t.step(0, 0, 'snow');
    expect(t.step(0, 50, 'snow')).toEqual([]);
  });

  it('prints sit on their side of the walking line; at a low frame rate they spread along the segment', () => {
    const t = new Trail('adult');
    t.step(0, 0, 'snow');
    const ps = t.step(0, 3, 'snow'); // one big frame step of 3 m
    expect(ps.length).toBe(4);
    const zs = ps.map((p) => p.z);
    expect(new Set(zs.map((z) => z.toFixed(2))).size).toBe(4);
    const xs = ps.map((p) => printPos(p).x);
    expect(Math.sign(xs[0]!)).not.toBe(Math.sign(xs[1]!));
  });

  it('fading: snow lasts long but fills in under snowfall; mud fades faster on drying ground', () => {
    expect(printStrength('snow', 0, false, 0)).toBe(1);
    expect(printStrength('snow', SNOW_LIFE * 0.5, false, 0)).toBeGreaterThan(0.5);
    expect(printStrength('snow', FILL_LIFE, true, 0)).toBe(0);
    expect(printStrength('mud', MUD_LIFE * 0.5, false, 0.9)).toBeGreaterThan(0.5);
    expect(printStrength('mud', MUD_LIFE * 0.5, false, 0.1)).toBe(0);
  });
});
