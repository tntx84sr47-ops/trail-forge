/**
 * Finger orbit and pinch. The rig reads the numbers. ?cam=0 leaves them unused,
 * and a headless browser stays on the old look unless the page asks ?cam=1.
 */
import { orbitReturn, pinchDist } from '@shared/camera-play.ts';
import { camOn } from '../ui/play-flags.ts';

export { camOn };

let dist = 5.5;
let yaw = 0;
let pitch = 0;
const pts = new Map<number, { x: number; y: number }>();
let span = 0;

export function boomDist(): number {
  return dist;
}

export function pinch(ratio: number): void {
  dist = pinchDist(dist, ratio);
}

export function addOrbit(dx: number, dy: number): void {
  yaw += dx;
  pitch = Math.max(-0.6, Math.min(0.8, pitch + dy));
}

export function decayOrbit(dt: number, holding: boolean): void {
  const n = orbitReturn(yaw, pitch, dt, holding);
  yaw = n.yaw;
  pitch = n.pitch;
}

export function orbit(): { yaw: number; pitch: number } {
  return { yaw, pitch };
}

/** Second finger on the look pad. Returns true while two fingers are pinching. */
export function noteCam(id: number, x: number, y: number, phase: 'down' | 'move' | 'up'): boolean {
  if (!camOn()) {
    pts.clear();
    span = 0;
    return false;
  }
  if (phase === 'up') {
    pts.delete(id);
    span = 0;
    return false;
  }
  if (phase === 'move' && !pts.has(id)) return pts.size >= 2;
  pts.set(id, { x, y });
  if (pts.size < 2) {
    span = 0;
    return false;
  }
  let ax = 0;
  let ay = 0;
  let bx = 0;
  let by = 0;
  let n = 0;
  for (const p of pts.values()) {
    if (n === 0) {
      ax = p.x;
      ay = p.y;
    } else {
      bx = p.x;
      by = p.y;
    }
    n++;
    if (n === 2) break;
  }
  const d = Math.hypot(ax - bx, ay - by);
  if (phase === 'move' && span > 12 && d > 12) pinch(d / span);
  if (d > 12) span = d;
  return true;
}

/**
 * While the new camera is on, a finger turn is an orbit around the hero, not a
 * change of facing. It eases back behind the hero when the finger lifts.
 * Returns true when the touch deltas should not also turn the body.
 */
export function camLook(dx: number, dy: number, dt: number, aiming: boolean): boolean {
  if (!camOn() || aiming) {
    decayOrbit(dt, false);
    return false;
  }
  if (pts.size === 1) addOrbit(-dx * 1.15, dy * 0.7);
  decayOrbit(dt, pts.size > 0);
  return true;
}
