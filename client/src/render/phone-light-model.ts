/**
 * GX-LIGHT: how strong the phone light response is.
 * Pure (no three.js) so root tests can lock the curve.
 *
 * The iPhone skips EffectComposer (SSAO/bloom paint a black frame on many mobile GPUs).
 * This curve drives a few ALU in the existing MeshStandard lighting chunk instead:
 * a sky rim on silhouettes, and a ground-coloured bounce only where the sun does not land.
 * Low, software GL, and battery saver stay at 0 so the picture does not change there.
 */

export interface PhoneLight {
  /** 0..~0.4 ground bounce on the unlit side */
  wrap: number;
  /** 0..0.55 sky rim on the silhouette */
  rim: number;
  /** 0..1 mix from sky colour toward the sun colour (golden hour) */
  warm: number;
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function phoneLight(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  grade: { night: number; gold: number; gloom: number },
  enabled = true,
): PhoneLight {
  if (!enabled || soft || q === 'low') return { wrap: 0, rim: 0, warm: 0 };
  const tier = q === 'medium' ? 0.72 : q === 'high' ? 1 : 1.12;
  const night = clamp01(grade.night);
  const gold = clamp01(grade.gold);
  const gloom = clamp01(grade.gloom);
  const rim = Math.min(0.55, tier * 0.36 * (1 - 0.72 * gloom) * (night > 0.65 ? 0.42 : 1) * (1 + 0.6 * gold));
  const wrap = Math.min(0.4, tier * 0.22 * (1 + 0.45 * gloom) * (1 - 0.55 * night));
  return { wrap, rim, warm: gold * (1 - night) };
}
