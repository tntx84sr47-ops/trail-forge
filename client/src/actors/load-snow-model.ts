/**
 * GFX-62 (ITEMS/GFX) «snow settles on what you haul», pure (no three.js). The GFX-9 load, GFX-10 trade pack and GFX-11
 * other members' packs are ONE merged mesh coloured by vertex colours under a white material, so a material tint cannot
 * whiten them (GFX-61). Snow is laid into the vertex colours instead, and only where it would really lie: on faces that
 * look up (tops of logs, crate lids, sack shoulders); steep sides stay their own colour, undersides never get any.
 */
import { SNOW } from './held-look-model.ts';

/** Faces whose normal's y is below FROM get no snow; at FULL and above they get all of it. */
export const SNOW_FROM = 0.35;
export const SNOW_FULL = 0.85;
/** Snow never quite hides the thing (a crate stays readable under it). */
export const SNOW_MAX = 0.85;

const SR = ((SNOW >> 16) & 255) / 255, SG = ((SNOW >> 8) & 255) / 255, SB = (SNOW & 255) / 255;

/** How much snow (0..1) lies on a face with this normal y, for a snow amount 0..1. */
export function snowOnFace(ny: number, snow: number): number {
  if (!(snow > 0)) return 0;
  const up = Math.max(0, Math.min(1, (ny - SNOW_FROM) / (SNOW_FULL - SNOW_FROM)));
  return Math.min(1, snow) * up * SNOW_MAX;
}

/**
 * Writes `out` = `base` colours with snow laid on the upward vertices (normals: xyz per vertex, only y is read).
 * Returns how many vertices got any snow (e2e / tests).
 */
export function snowColours(base: ArrayLike<number>, normals: ArrayLike<number>, snow: number, out: { [i: number]: number; length: number }): number {
  let n = 0;
  for (let v = 0, i = 0; i < base.length; v++, i += 3) {
    const k = snowOnFace(normals[v * 3 + 1] ?? 0, snow);
    if (k > 0) n++;
    out[i] = base[i]! + (SR - base[i]!) * k;
    out[i + 1] = base[i + 1]! + (SG - base[i + 1]!) * k;
    out[i + 2] = base[i + 2]! + (SB - base[i + 2]!) * k;
  }
  return n;
}

/** Quantised snow step for re-colouring (5 steps, like GearWeather.key). */
export function snowStep(snow: number): number {
  return Math.round(Math.max(0, Math.min(1, snow)) * 4);
}
