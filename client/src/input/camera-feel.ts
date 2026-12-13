/**
 * On-foot touch camera.
 * A tiny finger jitter is dropped. A real swipe keeps its direction and turns a little more,
 * because a thumb does not cross the whole screen. Vertical is calmer so the horizon stays put.
 * Auto-camera eases the facing toward the stick, so the boom sits behind the way you are going.
 */

export function feelDrag(dx: number, dy: number): { x: number; y: number } {
  const m = Math.hypot(dx, dy);
  if (!(m > 0.001)) return { x: 0, y: 0 };
  const k = m < 0.008 ? 0.8 : 1.12;
  return { x: dx * k, y: dy * k * 0.9 };
}

/** Radians. Pure forward does not turn. A stick off to the side eases the facing that way. */
export function autoYawBehind(yaw: number, moveX: number, moveZ: number, dt: number): number {
  const mag = Math.hypot(moveX, moveZ);
  if (!(mag > 0.28) || !(dt > 0)) return yaw;
  const offset = Math.atan2(moveX, Math.max(0.2, moveZ));
  const k = 1 - Math.exp(-dt / 0.26);
  return yaw + offset * k * 0.45;
}
