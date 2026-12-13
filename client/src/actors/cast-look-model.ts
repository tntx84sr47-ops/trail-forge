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

/** A jaw and a brow from the letter on screen. Vowels open, M/B/P close. */
export function visemeOf(text: string, nowMs: number): { jaw: number; brow: number } {
  const letters = text.toLowerCase().match(/[a-zа-яё]/g);
  if (!letters?.length) return { jaw: 0.04, brow: 0 };
  const ch = letters[Math.floor(nowMs / 110) % letters.length];
  if ('aаoоуuэеяёы'.includes(ch)) return { jaw: 0.3, brow: 0.02 };
  if ('eеиiы'.includes(ch)) return { jaw: 0.14, brow: 0.12 };
  if ('bmpбпм'.includes(ch)) return { jaw: 0.02, brow: -0.05 };
  if ('fvфв'.includes(ch)) return { jaw: 0.06, brow: 0 };
  return { jaw: 0.1, brow: 0.02 };
}

/** How far the eyes turn toward someone, clamped so they never roll. */
export function gazeYaw(forwardX: number, forwardZ: number, toX: number, toZ: number): number {
  const fl = Math.hypot(forwardX, forwardZ) || 1;
  const tl = Math.hypot(toX, toZ) || 1;
  const dot = (forwardX / fl) * (toX / tl) + (forwardZ / fl) * (toZ / tl);
  const cross = (forwardZ / fl) * (toX / tl) - (forwardX / fl) * (toZ / tl);
  const ang = Math.atan2(cross, Math.max(-1, Math.min(1, dot)));
  return Math.max(-0.35, Math.min(0.35, ang * 0.7));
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
