/**
 * Play-camera cast look: when it is on, and which LOD is in the camera.
 * No three.js import — root tests can load this file.
 *
 * The near hero is capped under the measured play-camera cost of the old
 * near art (~43k triangles). Detail that does not survive that distance
 * lives in normal maps, not in extra triangles.
 */

export const CAST_BUDGET = {
  heroNearTris: 35000,
  heroMidTris: 10000,
  heroFarTris: 2500,
  adamNearTris: 35000,
  adamMidTris: 10000,
  adamFarTris: 2500,
  /** Separate garment meshes. The old near hero was ~20 draws. */
  heroNearCalls: 16,
  adamNearCalls: 16,
} as const;

const REVIEW = /[?&](?:herov2=|heroart=0|herohead=|herooutfit=|heromotion=|herosurface=|herohair=|heroneck=|heroskin=|heroeyes=)/;

/** Default on. Off for the old sculpt (`?castlook=0` or `?heroart=0`) and for the hero-review URLs. */
export function castLookOn(search: string): boolean {
  if (/[?&]castlook=0(?:&|$)/.test(search)) return false;
  if (REVIEW.test(search)) return false;
  return true;
}

export type CastTier = 'near' | 'mid' | 'far';

/**
 * Play camera uses near. Mid and far take over as the figure gets small.
 * The bands overlap so a camera on the boundary does not flicker.
 * Low quality always uses the far mesh.
 */
/**
 * Jaw open amount. Idle is a small breath. Speaking is a faster chatter.
 * Listening (a dialog is open, this person is not the line) is a smaller version of that.
 */
export function talkOpen(speaking: boolean, listening: boolean, nowMs: number): number {
  if (!speaking && !listening) return Math.max(0, Math.sin(nowMs / 900)) * 0.06;
  const rate = speaking ? 150 : 380;
  const amp = speaking ? 0.24 : 0.09;
  return amp * Math.abs(Math.sin(nowMs / rate));
}

export function castTier(distance: number, prev: CastTier, low: boolean): CastTier {
  if (low) return 'far';
  if (!Number.isFinite(distance)) return 'near';
  const nearOut = prev === 'near' ? 8 : 6;
  const farIn = prev === 'far' ? 12 : 16;
  if (distance < nearOut) return 'near';
  if (distance > farIn) return 'far';
  return 'mid';
}
