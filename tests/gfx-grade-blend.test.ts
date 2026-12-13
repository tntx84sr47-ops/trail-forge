/**
 * GFX-2: the #tf-grade overlay blends with soft-light while the film grade is on. Pure checks of the switch and of why:
 * the W3C compositing formulas (normal vs soft-light, with the overlay's alpha) applied to the real G167 blue-hour tint.
 */
import { describe, expect, it } from 'vitest';
import { gradeBlendCss, gradeBlendMode } from '../client/src/render/film-grade-model.ts';

/** W3C Compositing Level 1 soft-light B(cb, cs), channels in [0, 1]. */
function softLight(cb: number, cs: number): number {
  if (cs <= 0.5) return cb - (1 - 2 * cs) * cb * (1 - cb);
  const d = cb <= 0.25 ? ((16 * cb - 12) * cb + 4) * cb : Math.sqrt(cb);
  return cb + (2 * cs - 1) * (d - cb);
}
/** Source-over of a tint with alpha a, blended with mode (backdrop opaque). */
const over = (cb: number, cs: number, a: number, mode: 'normal' | 'soft-light') =>
  (1 - a) * cb + a * (mode === 'normal' ? cs : softLight(cb, cs));

// G167 blue hour at tod 0.735 (probe): rgba(181,192,255,0.28)
const TINT = [181 / 255, 192 / 255, 1];
const A = 0.28;
const px = (v: number, mode: 'normal' | 'soft-light') => TINT.map((t) => over(v, t, A, mode));
const luma = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

describe('GFX-2 grade overlay blend', () => {
  it('soft-light by default; ?gradeblend=0 or ?grade=0 keep the old normal blend', () => {
    expect(gradeBlendMode('')).toBe('soft-light');
    expect(gradeBlendMode('?gpu=1')).toBe('soft-light');
    expect(gradeBlendMode('?gradeblend=0')).toBe('');
    expect(gradeBlendMode('?grade=0')).toBe('');
    expect(gradeBlendCss('soft-light')).toBe('#tf-grade{mix-blend-mode:soft-light}');
    expect(gradeBlendCss('')).toBe('');
  });

  it('normal blend lifts black to a lavender grey (the haze); soft-light keeps black black', () => {
    expect(luma(px(0, 'normal'))).toBeGreaterThan(0.2);
    expect(luma(px(0, 'soft-light'))).toBeLessThan(0.001);
  });

  it('soft-light keeps far more of the dark-to-bright contrast than normal', () => {
    const span = (m: 'normal' | 'soft-light') => luma(px(0.8, m)) - luma(px(0.1, m));
    expect(span('normal')).toBeLessThan(0.7 * 0.75); // normal squeezes the range by the alpha
    expect(span('soft-light')).toBeGreaterThan(0.95 * 0.7);
  });

  it('the tint still reads: a mid grey turns cooler (blue > red) under the blue-hour overlay', () => {
    const c = px(0.4, 'soft-light');
    expect(c[2] - c[0]).toBeGreaterThan(0.02);
  });
});
