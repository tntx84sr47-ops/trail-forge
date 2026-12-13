/**
 * GX-FIRE: how strong the phone campfire fill is.
 * Pure (no three.js) so root tests can lock the curve.
 *
 * Night camp on the iPhone is a CSS radial over a dark MeshStandard picture —
 * the existing PointLight is one more light on an already-capped mobile frame
 * and still reads weak once the sun is down (GX-LIGHT wrap also drops at night).
 * This curve drives a few ALU in the existing lighting chunk instead: a warm
 * fill that falls off with distance. Low / software / battery / day stay at 0.
 */

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/**
 * 0..~1.35 fire fill. 0 on Low / software / battery / ?fire=0 / day / far away.
 * Peaks at deep night within ~6 m of the hearth.
 */
export function phoneFire(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  night: number,
  dist: number,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const nightK = clamp01(night);
  if (nightK < 0.08) return 0;
  const distK = dist >= 18 ? 0 : dist <= 6 ? 1 : 1 - (dist - 6) / 12;
  const tier = q === 'medium' ? 0.82 : q === 'high' ? 1 : 1.18;
  return Math.min(1.35, nightK * distK * tier * 1.18);
}
