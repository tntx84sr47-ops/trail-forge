/**
 * GX-LEAF: sun-through-leaf transmission on the default grass / crown materials.
 * Pure (no three.js). GFX-02 already has this behind ?gfx=1; this is the ALU-only
 * piece for the live iPhone path, with no extra litter instances.
 */

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/**
 * Peak emissive scale mixed into the leaf colour against the sun.
 * 0 on Low / software / battery saver / ?leaf=0.
 */
export function phoneLeaf(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  grade: { night: number; gold: number; gloom: number },
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const tier = q === 'medium' ? 0.78 : q === 'high' ? 1 : 1.14;
  const night = clamp01(grade.night);
  const gold = clamp01(grade.gold);
  const gloom = clamp01(grade.gloom);
  // Stronger than GFX-02's 0.14: the live phone path has no bloom, and night is already in this curve
  // (the shader must not also multiply fx.day, or golden hour goes dark).
  return Math.min(0.48, 0.32 * tier * (1 - 0.85 * night) * (1 - 0.45 * gloom) * (1 + 0.4 * gold));
}
