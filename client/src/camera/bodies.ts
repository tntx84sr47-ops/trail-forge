export interface Vec3 {
  x: number;
  y: number;
  z: number;
  set(x: number, y: number, z: number): unknown;
}

export interface CameraBody {
  x: number;
  y: number;
  z: number;
  h: number;
}

export const MIN_CHARACTER_DIST = 1.2;

export function distToBody(p: Vec3, b: CameraBody): number {
  const cy = Math.min(b.y + b.h, Math.max(b.y, p.y));
  return Math.hypot(p.x - b.x, p.y - cy, p.z - b.z);
}

/** Push a camera position out of every character's vertical capsule axis until it is >= minDist away. */
export function pushOutOfBodies(
  pos: Vec3,
  bodies: readonly CameraBody[],
  minDist = MIN_CHARACTER_DIST,
  iterations = 4,
): boolean {
  let moved = false;
  for (let it = 0; it < iterations; it++) {
    let clean = true;
    for (const b of bodies) {
      const cy = Math.min(b.y + b.h, Math.max(b.y, pos.y));
      let dx = pos.x - b.x;
      let dy = pos.y - cy;
      let dz = pos.z - b.z;
      let d = Math.hypot(dx, dy, dz);
      if (d >= minDist - 1e-4) continue;
      if (d < 1e-5) {
        dx = 0;
        dy = 1;
        dz = 0;
        d = 1;
      }
      const k = (minDist + 0.02) / d;
      pos.set(b.x + dx * k, cy + dy * k, b.z + dz * k);
      clean = false;
      moved = true;
    }
    if (clean) break;
  }
  return moved;
}

