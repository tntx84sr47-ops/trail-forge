/**
 * GX-DEW: dawn dew on live grass / crowns (applyWind ALU).
 * Pure (no three.js). GFX-02 already has this on GroundCover behind ?gfx=1;
 * this is the live iPhone path, with no extra litter instances.
 */

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** GFX-02 coverDew gate: 1 at tod 0.25, 0 outside ±0.13. */
export function dawnDewGate(tod: number): number {
  const t = ((tod % 1) + 1) % 1;
  const d = Math.abs(t - 0.25);
  if (d <= 0.025) return 1;
  if (d >= 0.13) return 0;
  const x = (d - 0.025) / 0.105;
  return 1 - x * x * (3 - 2 * x);
}

/**
 * 0..1 dew amount. 0 on Low / software / battery saver / ?dew=0 / midday.
 * Fog and leftover rain lift it (same 0.45+0.55*wet mix as GFX-02).
 */
export function phoneDew(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  tod: number,
  wet: number,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const tier = q === 'medium' ? 0.85 : q === 'high' ? 1 : 1.12;
  return Math.min(1, dawnDewGate(tod) * (0.45 + 0.55 * clamp01(wet)) * tier);
}
