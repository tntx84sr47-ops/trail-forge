/**
 * GX-WATER: live-path lake body / caustics / quieter foam.
 * Pure (no three.js). GFX-02 already has this behind ?gfx=1; this is the ALU-only
 * piece without enabling GroundCover litter or the rest of GraphicsArt.
 */

/**
 * 1 = GFX-02 water look. 0 on Low / software / battery saver / ?waterart=0.
 */
export function phoneWater(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  return 1;
}
