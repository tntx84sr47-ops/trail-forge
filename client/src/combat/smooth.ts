/**
 * Client-side smoothing for server-owned mobs and bosses (B1 C3; C-B4 rework). Pure math, no three.js: root tests
 * import it.
 *
 * The room server sends creature positions in frames at 4 Hz (10 cm / 0.1 rad); a local game moves them every 50 ms
 * tick. C3 eased each body toward its latest pose, which at 4 Hz made a walking wolf surge and stop four times a second
 * (measured: speed varies ±83 % frame to frame at 150 ms ping). C-B4 (read @geckos.io/snapshot-interpolation; chose
 * extrapolation, not its render-delay buffer, which is as smooth but draws creatures ~1.5 m behind):
 * - each new sample (detected by value: replicas replace objects, a local game mutates them in place) gives a velocity
 *   over the measured sample interval;
 * - the drawn body follows the sample extrapolated at that velocity for up to EXTRAPOLATE intervals (then holds),
 *   blending out the error with a short ease, so motion is steady between samples and corrections are gentle;
 * - drawn BEHIND (¼) of a sample interval behind that point, which keeps the overshoot small when a creature stops;
 * - a fresh sample (the caller passes state.tickNo, which every room frame and local tick changes) at the same spot =
 *   it stopped (velocity 0 at once); with no sample id, HOLD intervals without change mean the same;
 * - > SNAP_DIST = teleport (spawn, knock-out carry): snap.
 * Measured (tests/b1-smooth.test.ts, 4 Hz + 150 ms ping ± 40 ms, 10 cm rounding): speed variation 0.83 (C3) → 0.27,
 * mean error 1.01 m → 0.86 m, stop overshoot 0.13 m; local 20 Hz: variation 0.20 → 0.11.
 */
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export const SNAP_DIST = 6;
/** Error-blend rate per second (1 - e^(-10 dt): ~63 % of a correction in 100 ms). */
export const EASE_RATE = 10;
/** Extrapolate at most this many sample intervals past the last sample, then hold. */
export const EXTRAPOLATE = 1.25;
/** No new sample for this many intervals: the creature stands (velocity 0). */
export const HOLD = 1.5;
/** Default draw delay in sample intervals (C-B4 sweep: see tests/b1-smooth.test.ts). */
export const BEHIND = 0.25;
const MAX_SPEED = 14;
const YAW_RATE = 12;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Track {
  /** Drawn pose (returned; reused, no allocation per frame). */
  out: Pose;
  /** Last sample. */
  sx: number;
  sy: number;
  sz: number;
  syaw: number;
  /** Track clock and the clock at the last sample. */
  t: number;
  ts: number;
  vx: number;
  vz: number;
  /** Estimated sample interval (s). */
  iv: number;
  /** Sample id (state.tickNo) of the last sample, when the caller passes one. */
  sid: number;
}

export class Smoother {
  private readonly tracks = new Map<number | string, Track>();

  private readonly behind: number;

  /** `behind`: draw this many sample intervals behind the extrapolated point (less overshoot when a creature stops). */
  constructor(behind = BEHIND) {
    this.behind = behind;
  }

  /**
   * Smoothed pose for `key` given its latest known `target`, `dt` seconds after the previous call. `sample` (the
   * state's tickNo) tells a fresh sample with an unchanged position — the creature stopped — from no sample at all.
   */
  follow(key: number | string, target: Pose, dt: number, sample?: number): Pose {
    let s = this.tracks.get(key);
    if (!s) {
      s = { out: { x: target.x, y: target.y, z: target.z, yaw: target.yaw }, sx: target.x, sy: target.y, sz: target.z, syaw: target.yaw, t: 0, ts: 0, vx: 0, vz: 0, iv: 0.25, sid: sample ?? -1 };
      this.tracks.set(key, s);
      return s.out;
    }
    const o = s.out;
    if (Math.hypot(target.x - o.x, target.z - o.z) > SNAP_DIST) {
      o.x = s.sx = target.x;
      o.y = s.sy = target.y;
      o.z = s.sz = target.z;
      o.yaw = s.syaw = target.yaw;
      s.vx = s.vz = 0;
      s.ts = s.t;
      return o;
    }
    if (dt <= 0) return o;
    dt = Math.min(dt, 0.25);
    s.t += dt;
    const moved = target.x !== s.sx || target.z !== s.sz || target.y !== s.sy || target.yaw !== s.syaw;
    const fresh = sample !== undefined && sample !== s.sid;
    if (fresh && !moved) {
      // a new sample at the same spot: it stopped (no rubber-band past where it stands)
      const gap = s.t - s.ts;
      if (gap < 0.6) s.iv += (Math.max(0.02, gap) - s.iv) * 0.25;
      s.vx = s.vz = 0;
      s.ts = s.t;
      s.sid = sample;
    } else if (moved) {
      if (sample !== undefined) s.sid = sample;
      const gap = s.t - s.ts;
      if (gap < 0.6) s.iv += (Math.max(0.02, gap) - s.iv) * 0.25;
      const span = Math.min(Math.max(gap, s.iv * 0.5), s.iv * 1.5);
      let vx = (target.x - s.sx) / span;
      let vz = (target.z - s.sz) / span;
      const sp = Math.hypot(vx, vz);
      if (sp > MAX_SPEED) {
        vx *= MAX_SPEED / sp;
        vz *= MAX_SPEED / sp;
      }
      s.vx = vx;
      s.vz = vz;
      s.sx = target.x;
      s.sy = target.y;
      s.sz = target.z;
      s.syaw = target.yaw;
      s.ts = s.t;
    } else if (s.t - s.ts > s.iv * HOLD) {
      s.vx = s.vz = 0;
    }
    const ahead = Math.min(s.t - s.ts, s.iv * EXTRAPOLATE) - s.iv * this.behind;
    const px = s.sx + s.vx * ahead;
    const pz = s.sz + s.vz * ahead;
    const k = 1 - Math.exp(-EASE_RATE * dt);
    o.x += (px - o.x) * k;
    o.z += (pz - o.z) * k;
    o.y += (s.sy - o.y) * k;
    o.yaw = wrap(o.yaw + wrap(s.syaw - o.yaw) * (1 - Math.exp(-YAW_RATE * dt)));
    return o;
  }

  /** Forget bodies that are gone (call once per frame with the keys still alive). */
  keep(alive: Set<number | string>): void {
    for (const k of this.tracks.keys()) if (!alive.has(k)) this.tracks.delete(k);
  }
}
