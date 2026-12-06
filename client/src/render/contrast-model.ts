/**
 * G170: mild local-contrast strength by quality (no bloom spam).
 * Applied as a post multiply around mid-grey after ACES tonemap path.
 */
import type { Q } from './quality.ts';

/** 0 = off · ~0.08–0.14 = subtle AA/Rust pop without milky bloom. */
export function contrastStrength(q: Q, soft: boolean): number {
  if (soft || q === 'low') return 0;
  if (q === 'medium') return 0.08;
  if (q === 'high') return 0.12;
  return 0.14; // ultra
}

/** Pure pixel transform for tests: mid-grey pivot contrast. */
export function applyContrast(rgb: readonly [number, number, number], strength: number): [number, number, number] {
  const s = Math.min(0.25, Math.max(0, strength));
  if (s <= 0) return [rgb[0], rgb[1], rgb[2]];
  const pivot = 0.5;
  const f = (c: number) => pivot + (c - pivot) * (1 + s);
  return [f(rgb[0]), f(rgb[1]), f(rgb[2])];
}

/**
 * G182: phone CSS fallback when ShaderPass contrast is skipped (mobile UA).
 * Returns a CSS `contrast()` multiplier (1 = off).
 */
export function contrastCssFilter(strength: number): number {
  const s = Math.min(0.25, Math.max(0, strength));
  if (s <= 0) return 1;
  return 1 + s * 0.85;
}
