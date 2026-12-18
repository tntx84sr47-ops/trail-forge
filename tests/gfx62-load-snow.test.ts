import { describe, expect, it } from 'vitest';
import { SNOW_MAX, snowColours, snowOnFace, snowStep } from '../client/src/actors/load-snow-model.ts';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../client/src/${f}`, import.meta.url), 'utf8');

describe('GFX-62 snow settles on what you haul', () => {
  it('snow lies on faces that look up, not on steep sides or undersides; none without snow', () => {
    expect(snowOnFace(1, 1)).toBeCloseTo(SNOW_MAX);
    expect(snowOnFace(0, 1)).toBe(0);
    expect(snowOnFace(-1, 1)).toBe(0);
    expect(snowOnFace(0.6, 1)).toBeGreaterThan(0);
    expect(snowOnFace(0.6, 1)).toBeLessThan(snowOnFace(0.9, 1));
    expect(snowOnFace(1, 0)).toBe(0);
    expect(snowOnFace(1, 0.5)).toBeCloseTo(SNOW_MAX * 0.5);
  });

  it('a top vertex whitens, a side vertex keeps its colour, and zero snow restores the original exactly', () => {
    const base = new Float32Array([0.5, 0.3, 0.1, 0.5, 0.3, 0.1]);
    const normals = new Float32Array([0, 1, 0, 1, 0, 0]);
    const out = new Float32Array(6);
    expect(snowColours(base, normals, 1, out)).toBe(1);
    expect(out[0]).toBeGreaterThan(0.8);
    expect(out[2]).toBeGreaterThan(0.8);
    expect(Array.from(out.slice(3))).toEqual(Array.from(base.slice(3)));
    expect(snowColours(base, normals, 0, out)).toBe(0);
    expect(Array.from(out)).toEqual(Array.from(base));
    expect([0, 0.1, 0.5, 1].map(snowStep)).toEqual([0, 0, 2, 4]);
  });

  it('the hero load and other members\' packs lay snow and wet from their own weather', () => {
    const cl = src('actors/carry-load.ts');
    expect(cl).toContain('this.snowed = snowLoad(this.mesh.geometry, look?.snow ?? 0)');
    expect(cl).toContain('geo.userData.baseColor');
    const rp = src('actors/remote-packs.ts');
    expect(rp).toContain('memberWeathers.get(id)?.w');
    expect(rp).toContain('snowLoad(w.mesh.geometry');
    expect(rp).toContain('g.clone()');
  });
});
