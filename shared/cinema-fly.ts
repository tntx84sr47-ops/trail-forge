/**
 * Short fly-bys. t is 0..1. The camera rides a smooth arc around the hero.
 * Each beat plays once. A tap skips it.
 */

export type CinemaBeat = 'mount' | 'camp' | 'sunset';

export function smooth(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export function sunsetWindow(timeOfDay: number): boolean {
  return timeOfDay >= 0.7 && timeOfDay <= 0.82;
}

export function flyPose(
  kind: CinemaBeat, t: number, hx: number, hy: number, hz: number, yaw: number,
): { x: number; y: number; z: number; lx: number; ly: number; lz: number } {
  const s = smooth(t);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  let ox = 0;
  let oy = 2.2;
  let oz = 0;
  if (kind === 'mount') {
    const back = 6.4 - s * 2.4;
    const side = Math.sin(s * Math.PI) * 2.5;
    ox = -fx * back + rx * side;
    oz = -fz * back + rz * side;
    oy = 3.6 - s * 1.9;
  } else if (kind === 'camp') {
    const back = 8.5 - s * 3.6;
    ox = fx * back;
    oz = fz * back;
    oy = 4.6 - s * 2.2;
  } else {
    const ang = yaw + s * 1.15;
    ox = -Math.sin(ang) * 6.2;
    oz = -Math.cos(ang) * 6.2;
    oy = 2.4 + s * 2.2;
  }
  return { x: hx + ox, y: hy + oy, z: hz + oz, lx: hx, ly: hy + 1.15, lz: hz };
}
