/* LEAD S-7c11316 (owner P0): Adam keeps up. Before: a fixed 3.6 / 5.8 m/s, so a walking child (5.2), a sprinting hero (6.4) or a horse (~9) left him behind for good.
 * Now he follows the hero's real speed, speeds up the further behind he is, eases in and out (no jerk), never tires (Family safety), and when he is very far he
 * jogs back to a spot just behind the hero. Pure: the game keeps one tiny speed memory per companion object. */
export const FOLLOW_STOP = 1.4;
export const FOLLOW_ACCEL = 9;
export const FOLLOW_BRAKE = 16;
export const FOLLOW_MAX = 10;
export const FOLLOW_CATCHUP_FROM = 3;
export const FOLLOW_LEASH = 48;
export const FOLLOW_REJOIN = 6;

/** The speed lives ON the companion (state.companion.v), not in a side table: a restore, a rejoin or a replay must continue the same run bit for bit. */
export const adamSpeed = (c: FollowCompanion): number => (Number.isFinite(c.v) ? (c.v as number) : 0);

/** The speed Adam wants: the hero's speed (at least a walk), plus a catch-up that grows with the gap, capped. */
export function wantedSpeed(dist: number, heroSpeed: number): number {
  if (dist <= FOLLOW_STOP) return 0;
  const base = Math.max(3.2, heroSpeed);
  const boost = dist > FOLLOW_CATCHUP_FROM ? Math.min(3.5, (dist - FOLLOW_CATCHUP_FROM) * 0.7) : 0;
  // slow down smoothly when arriving, so he does not shoot past
  const arrive = Math.min(1, (dist - FOLLOW_STOP) / 1.6 + 0.25);
  return Math.min(FOLLOW_MAX, (base + boost) * arrive);
}

export const gaitFor = (speed: number): 'idle' | 'walk' | 'run' | 'sprint' => (speed < 0.2 ? 'idle' : speed < 3.4 ? 'walk' : speed < 5.6 ? 'run' : 'sprint');

export interface FollowCompanion { x: number; z: number; yaw: number; anim: string; v?: number }
/** One step. Moves `c` toward (hx, hz); returns the new horizontal speed. */
export function followStep(c: FollowCompanion, hx: number, hz: number, heroSpeed: number, dt: number): number {
  const dx = hx - c.x;
  const dz = hz - c.z;
  let dist = Math.hypot(dx, dz);
  c.yaw = Math.atan2(dx, dz);
  if (dist > FOLLOW_LEASH) {
    // far away (fell behind in a gallop, loaded a world): come back to just behind the hero instead of walking for a minute
    c.x = hx - (dx / dist) * FOLLOW_REJOIN;
    c.z = hz - (dz / dist) * FOLLOW_REJOIN;
    c.v = Math.min(FOLLOW_MAX, Math.max(heroSpeed, 3.6));
    c.anim = gaitFor(adamSpeed(c));
    return adamSpeed(c);
  }
  const cur = adamSpeed(c);
  const want = wantedSpeed(dist, heroSpeed);
  const next = want > cur ? Math.min(want, cur + FOLLOW_ACCEL * dt) : Math.max(want, cur - FOLLOW_BRAKE * dt);
  const step = Math.min(next * dt, Math.max(0, dist - FOLLOW_STOP * 0.9)); // never past the stop ring
  if (dist > 1e-6 && step > 0) {
    c.x += (dx / dist) * step;
    c.z += (dz / dist) * step;
    dist -= step;
  }
  c.v = next;
  c.anim = gaitFor(next);
  return next;
}
