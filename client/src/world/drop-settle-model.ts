/**
 * GFX-20 (ITEMS/GFX): items settle on the ground naturally. Pure model, without three.
 * - Markers: since GFX-19 every pile lies as its item, so the GFX-4 plain white ring under every common pile was the
 *   noisiest thing on a camp ground. A common pile now has a soft contact shadow and its ring only fades in near the
 *   player (a child still finds it); a unique item keeps its grade ring and beam at any distance.
 * - Landing: an item that lies still (GFX-19 art) lands tilted and tips over onto its side with one small bounce,
 *   instead of appearing flat.
 */

/** Plain-ring opacity factor by distance to the player: full within 5 m, gone beyond 8 m. */
export const RING_NEAR = 5;
export const RING_FAR = 8;
export function plainRingFade(dist: number): number {
  if (!(dist >= 0)) return 1;
  if (dist <= RING_NEAR) return 1;
  if (dist >= RING_FAR) return 0;
  const t = (dist - RING_NEAR) / (RING_FAR - RING_NEAR);
  return 1 - t * t * (3 - 2 * t);
}

/** Tip-over time after landing (s). */
export const TIP_TIME = 0.42;
/** Tilt it lands with (rad) and the bounce back (fraction of it). */
export const TIP_FROM = 0.95;
const BOUNCE = 0.12;

/**
 * Tilt (rad) `t` seconds after landing: from TIP_FROM down to 0 with an accelerating fall (gravity), a small rebound at
 * 70 % of the time, then flat. Exactly 0 from TIP_TIME on.
 */
export function tipTilt(t: number): number {
  if (!(t >= 0)) return TIP_FROM;
  if (t >= TIP_TIME) return 0;
  const k = t / TIP_TIME;
  if (k < 0.7) {
    const f = k / 0.7;
    return TIP_FROM * (1 - f * f);
  }
  const b = (k - 0.7) / 0.3; // the rebound: up and back down
  return TIP_FROM * BOUNCE * Math.sin(b * Math.PI);
}

/** Contact-shadow radius (m) for a pile footprint (longest side of the item lying down). */
export function shadowRadius(footprint: number): number {
  return Math.max(0.16, Math.min(0.55, footprint * 0.55));
}
