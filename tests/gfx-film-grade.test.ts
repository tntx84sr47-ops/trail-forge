/**
 * GFX-1 film grade: the pure model (client/src/render/film-grade-model.ts, no three.js) and the GLSL it generates.
 */
import { describe, expect, it } from 'vitest';
import { GRADE, grade, gradeGlsl, filmGradeOn, LUMA } from '../client/src/render/film-grade-model.ts';

const luma = (c: readonly number[]) => LUMA[0] * c[0]! + LUMA[1] * c[1]! + LUMA[2] * c[2]!;
const sat = (c: readonly number[]) => Math.max(...c) - Math.min(...c);

describe('GFX-1 film grade model', () => {
  it('stays in [0, 1] and never makes NaN, for every corner and a grid inside', () => {
    for (let r = 0; r <= 1.0001; r += 0.125) for (let g = 0; g <= 1.0001; g += 0.125) for (let b = 0; b <= 1.0001; b += 0.125) {
      for (const v of grade([r, g, b])) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    }
    expect(grade([2, -1, 0.5]).every((v) => v >= 0 && v <= 1)).toBe(true);
  });

  it('a grey ramp keeps its order (no banding flips) and black stays black', () => {
    let prev = -1;
    for (let x = 0; x <= 1.0001; x += 1 / 64) { const l = luma(grade([x, x, x])); expect(l).toBeGreaterThanOrEqual(prev - 1e-9); prev = l; }
    expect(luma(grade([0, 0, 0]))).toBe(0);
  });

  it('the toe guard keeps night and shade readable: dark greys lose at most 12 % luma', () => {
    for (const x of [0.01, 0.02, 0.04, 0.06]) expect(luma(grade([x, x, x]))).toBeGreaterThan(luma([x, x, x]) * 0.88);
  });

  it('shadows lean cool (more blue than red), highlights lean warm (more red than blue)', () => {
    const d = grade([0.03, 0.03, 0.03]);
    expect(d[2]).toBeGreaterThan(d[0]);
    const h = grade([0.8, 0.8, 0.8]);
    expect(h[0]).toBeGreaterThan(h[2]);
  });

  it('dull colours gain saturation; a vivid one barely moves', () => {
    const dull = [0.32, 0.36, 0.3];
    expect(sat(grade(dull))).toBeGreaterThan(sat(dull) * 1.15);
    const vivid = [0.9, 0.1, 0.05];
    const gv = grade(vivid);
    expect(sat(gv)).toBeLessThan(1.0001);
    expect(Math.abs(sat(gv) - sat(vivid))).toBeLessThan(0.15);
  });

  it('the GLSL is three\'s CustomToneMapping on top of ACES, with every constant of the model', () => {
    const s = gradeGlsl();
    expect(s).toContain('vec3 CustomToneMapping( vec3 color ) { return tfFilmGrade( ACESFilmicToneMapping( color ) ); }');
    expect(s).toContain('TF_FILM_GRADE');
    for (const n of [GRADE.vibrance, GRADE.curve, GRADE.splitLo, GRADE.splitHi, GRADE.toeLo, GRADE.toeHi, ...GRADE.shadow, ...GRADE.highlight]) expect(s).toContain(String(n));
    expect(s).not.toMatch(/\bNaN\b|undefined/);
  });

  it('?grade=0 turns it off; anything else keeps it on', () => {
    expect(filmGradeOn('')).toBe(true);
    expect(filmGradeOn('?gpu=1')).toBe(true);
    expect(filmGradeOn('?grade=0')).toBe(false);
    expect(filmGradeOn('?gpu=1&grade=0')).toBe(false);
  });
});
