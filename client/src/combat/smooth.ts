/**
 * B1 stage 2b C3 — client-side smoothing for server-owned mobs and bosses. The room server sends positions at
 * 10 cm / 0.1 rad a few times a second; drawing them raw would make creatures tick and jitter. Each body eases
 * toward its latest server pose (about 80 ms behind) and snaps when it teleports (spawn, knock-out carry, > 6 m).
 * Pure math, no three.js: root tests can import it.
 */
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export const SNAP_DIST = 6;
/** Ease rate per second: 1 - e^(-12 dt) closes ~63 % of the gap in 83 ms. */
export const EASE_RATE = 12;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Smoother {
  private readonly poses = new Map<number | string, Pose>();

  /** Smoothed pose for `key` moving toward `target` over `dt` seconds. */
  follow(key: number | string, target: Pose, dt: number): Pose {
    const p = this.poses.get(key);
    if (!p || Math.hypot(target.x - p.x, target.z - p.z) > SNAP_DIST || dt <= 0) {
      // Audit B: a snap (or a frozen frame, dt 0) reuses the body's pose object — no allocation per frame.
      if (!p) {
        const fresh = { x: target.x, y: target.y, z: target.z, yaw: target.yaw };
        this.poses.set(key, fresh);
        return fresh;
      }
      p.x = target.x;
      p.y = target.y;
      p.z = target.z;
      p.yaw = target.yaw;
      return p;
    }
    const k = 1 - Math.exp(-EASE_RATE * Math.min(dt, 0.25));
    p.x += (target.x - p.x) * k;
    p.y += (target.y - p.y) * k;
    p.z += (target.z - p.z) * k;
    p.yaw = wrap(p.yaw + wrap(target.yaw - p.yaw) * k);
    return p;
  }

  /** Forget bodies that are gone (call once per frame with the keys still alive). */
  keep(alive: Set<number | string>): void {
    for (const k of this.poses.keys()) if (!alive.has(k)) this.poses.delete(k);
  }
}
