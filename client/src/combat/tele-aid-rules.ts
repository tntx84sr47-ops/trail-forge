/**
 * CQ4-6 fight accessibility rules (no three.js here, so root tests can import it):
 * - `teleAidOn`: the high-contrast telegraph overlay is drawn when the player turned on either existing accessibility
 *   switch — contrast or colorblind (Settings → accessibility). The base decal tells Family from Hardcore by colour only
 *   (amber / purple, both translucent); the overlay adds a black-and-white double outline, hatching and a white «time
 *   front», so the shape, the edge and the time left read without colour on sand, grass or snow.
 * - `teleDanger`: is the local player standing inside a telegraphed shape? Then the phone gives one short buzz
 *   (existing haptics, only with a11y.vibrate on; devices without the Vibration API — iPhone Safari — do nothing).
 *   Same hit test as the server (shared/combat/mobs.ts inShapeAt): circle round the aim, cone/strip from the attacker.
 */
import { inShapeAt } from '../../../shared/combat/mobs.ts';

export interface A11yLike {
  contrast?: boolean;
  colorblind?: boolean;
  vibrate?: boolean;
}
export interface TeleEvent {
  shape: 'circle' | 'cone' | 'strip';
  x: number;
  z: number;
  yaw: number;
  radius?: number;
  length?: number;
  angle?: number;
}

export const teleAidOn = (a: A11yLike | undefined): boolean => !!(a && (a.contrast || a.colorblind));

/** Defaults match the renderers' fallbacks (mob 1.5 / 2 / 1, boss 3 / 6 / 1.2). */
export function teleDanger(ev: TeleEvent, me: { x: number; z: number }, fallback: { radius: number; length: number; angle: number }): boolean {
  return inShapeAt(
    { x: ev.x, z: ev.z, yaw: ev.yaw },
    { shape: ev.shape, radius: ev.radius ?? fallback.radius, length: ev.length ?? fallback.length, angle: ev.angle ?? fallback.angle },
    me.x,
    me.z,
  );
}
