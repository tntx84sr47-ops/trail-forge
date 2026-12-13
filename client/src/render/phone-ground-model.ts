/**
 * GX-GROUND: live-path terrain moss, cloud shade, grain and damp soil.
 * Pure (no three.js). GFX-02 already has this behind ?gfx=1; this is the ALU-only
 * piece without enabling GroundCover litter or the rest of GraphicsArt.
 */

/** 1 = GFX-02 ground look. 0 on Low / software / battery saver / ?groundart=0. */
export function phoneGround(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  return 1;
}
