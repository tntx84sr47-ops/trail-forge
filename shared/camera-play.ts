/**
 * Camera play, pure. The rig uses these numbers; nothing here touches three.js.
 * ?cam=0 keeps the old boom. The new path pulls in before a trunk, rock or wall,
 * returns a finger orbit back behind the hero, and frames a talk from the side.
 */

export type Sphere = { x: number; y: number; z: number; r: number };

const MIN_BOOM = 1.35;

/**
 * Shorten the boom only when the camera itself would sit inside a solid
 * (a trunk, a rock, a wall). A crown that merely crosses the view stays put
 * and is faded by the client instead.
 */
export function occludeDist(
  hx: number, hy: number, hz: number,
  dx: number, dy: number, dz: number,
  max: number,
  spheres: readonly Sphere[],
): number {
  let best = max;
  const px = hx + dx * max;
  const py = hy + dy * max;
  const pz = hz + dz * max;
  for (let i = 0; i < spheres.length; i++) {
    const s = spheres[i]!;
    const vx = px - s.x;
    const vy = py - s.y;
    const vz = pz - s.z;
    if (vx * vx + vy * vy + vz * vz >= s.r * s.r) continue;
    const ox = hx - s.x;
    const oy = hy - s.y;
    const oz = hz - s.z;
    const b = ox * dx + oy * dy + oz * dz;
    const c = ox * ox + oy * oy + oz * oz - s.r * s.r;
    const disc = b * b - c;
    const t = disc > 0 ? -b - Math.sqrt(disc) : 0;
    best = Math.min(best, t > 0.2 ? Math.max(MIN_BOOM, t - 0.35) : MIN_BOOM);
  }
  return best;
}

/** True when p sits between cam and hero, close to that segment. */
export function blocksView(
  cx: number, cy: number, cz: number,
  hx: number, hy: number, hz: number,
  px: number, py: number, pz: number,
  radius: number,
): boolean {
  const abx = hx - cx, aby = hy - cy, abz = hz - cz;
  const ab2 = abx * abx + aby * aby + abz * abz;
  if (ab2 < 0.25) return false;
  let t = ((px - cx) * abx + (py - cy) * aby + (pz - cz) * abz) / ab2;
  if (t < 0.08 || t > 0.92) return false;
  const qx = cx + abx * t, qy = cy + aby * t, qz = cz + abz * t;
  const dx = px - qx, dy = py - qy, dz = pz - qz;
  return dx * dx + dy * dy + dz * dz < radius * radius;
}

export function pinchDist(dist: number, ratio: number): number {
  const r = Math.max(0.55, Math.min(1.8, ratio));
  return Math.max(2.4, Math.min(9, dist / r));
}

/** Finger orbit. While held it stays; when released it eases back behind the hero. */
export function orbitReturn(yaw: number, pitch: number, dt: number, holding: boolean): { yaw: number; pitch: number } {
  if (holding || !(dt > 0)) return { yaw, pitch };
  const k = 1 - Math.exp(-dt / 0.38);
  return { yaw: yaw * (1 - k), pitch: pitch * (1 - k) };
}

/** Side view of a talk: camera off the line between the two, looking at the middle. */
export function talkCam(
  hx: number, hy: number, hz: number, nx: number, nz: number,
): { x: number; y: number; z: number; lx: number; ly: number; lz: number } {
  return talkAt(hx, hy, hz, nx, nz, 3.1, 1);
}

function talkAt(
  hx: number, hy: number, hz: number, nx: number, nz: number, dist: number, side: number,
): { x: number; y: number; z: number; lx: number; ly: number; lz: number } {
  const mx = (hx + nx) * 0.5;
  const mz = (hz + nz) * 0.5;
  const dx = nx - hx;
  const dz = nz - hz;
  const len = Math.hypot(dx, dz) || 1;
  const sx = -dz / len;
  const sz = dx / len;
  return { x: mx + sx * dist * side, y: hy + 1.35, z: mz + sz * dist * side, lx: mx, ly: hy + 1.1, lz: mz };
}

function crossed(x: number, y: number, z: number, hx: number, hy: number, hz: number, spheres: readonly Sphere[]): number {
  let n = 0;
  for (let i = 0; i < spheres.length; i++) {
    const s = spheres[i]!;
    const dx = x - s.x;
    const dy = y - s.y;
    const dz = z - s.z;
    if (dx * dx + dy * dy + dz * dz < s.r * s.r) {
      n++;
      continue;
    }
    if (blocksView(x, y, z, hx, hy, hz, s.x, s.y, s.z, s.r)) n++;
  }
  return n;
}

/** Side view that steps out, or flips side, until the line to both speakers is clear. */
export function talkClear(
  hx: number, hy: number, hz: number, nx: number, nz: number, spheres: readonly Sphere[],
): { x: number; y: number; z: number; lx: number; ly: number; lz: number } {
  let best = talkAt(hx, hy, hz, nx, nz, 3.1, 1);
  let bestN = 1e9;
  for (const side of [1, -1]) {
    for (const dist of [3.1, 4.3, 5.6]) {
      const cam = talkAt(hx, hy, hz, nx, nz, dist, side);
      const n = crossed(cam.x, cam.y, cam.z, hx, hy + 1.2, hz, spheres) + crossed(cam.x, cam.y, cam.z, nx, hy + 1.2, nz, spheres);
      if (n === 0) return cam;
      if (n < bestN) {
        bestN = n;
        best = cam;
      }
    }
  }
  return best;
}

/** How far to lift a prompt that sits on the face. A short boom needs more, the face fills the frame. */
export function promptLift(boom: number): number {
  if (boom < 2.4) return 168;
  if (boom < 3.4) return 132;
  return 96;
}

/** If the prompt sits on the face (centre of a phone frame), lift it. */
export function liftPrompt(top: number, left: number, vw: number, vh: number, boom = 5.5): number {
  const faceL = vw * 0.32;
  const faceR = vw * 0.68;
  const faceT = vh * 0.38;
  const faceB = vh * 0.7;
  if (left > faceL && left < faceR && top > faceT && top < faceB) return Math.max(12, top - promptLift(boom));
  return top;
}

/** The eye may rise or fall this fast (m/s). A hop or a dismount is a step, not a snap. */
export const EYE_MPS = 2.4;

export function eyeCatch(prev: number, next: number, dt: number): number {
  if (!(dt > 0)) return prev;
  const gap = next - prev;
  const step = EYE_MPS * dt;
  if (Math.abs(gap) <= step) return next;
  return prev + Math.sign(gap) * step;
}

/** Gallop opens the lens a little. Walk and being on foot stay at the base FOV. */
export function gallopFov(base: number, mounted: boolean, gear: string | undefined): number {
  if (!mounted) return base;
  if (gear === 'gallop') return base + 5;
  if (gear === 'canter') return base + 2.5;
  return base;
}

let boomSeen = 5.5;
export function noteBoom(n: number): void {
  boomSeen = n;
}
export function seenBoom(): number {
  return boomSeen;
}

/** The glide caption shows while the mount camera is still catching up. */
export function glideCaption(ease: number): boolean {
  return ease > 0.08;
}
