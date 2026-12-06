/**
 * C-B1g — a creature waiting its turn (rules flag `wt`, C-B1e) now and then glances at the pack-mate that is biting
 * (the mob on the same target in telegraph / attack): its body twists up to GLANCE_MAX toward the biter for part of
 * a CYCLE, then back to the player. Pure (no three): mob-render adds `get(uid)` to the drawn yaw offset.
 * It reads "waiting for my turn" for a child: the wolf watches the one that is biting, not the hero.
 */
export const GLANCE_MAX = 0.6;
/** Only a biter this close (m) is watched. */
export const LOOK_RANGE = 10;
/** Seconds of one look-away-and-back cycle, and the part of it spent looking at the biter. */
export const CYCLE = 3.2;
export const LOOK_FRAC = 0.5;
/** Easing rate (1/s) of the glance, so the head turn is a smooth look, not a snap. */
export const RATE = 5;

export const glanceStats = { looking: 0 };

export interface GlanceMob {
  uid: string;
  x: number;
  z: number;
  yaw: number;
  mode: string;
  target?: string | null;
  wt?: 1;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Angle (rad, relative to `me`'s facing) to the nearest pack-mate biting the same target, or null. */
export function biterBearing(me: GlanceMob, mobs: readonly GlanceMob[]): number | null {
  if (!me.target) return null;
  let best = LOOK_RANGE;
  let rel: number | null = null;
  for (const o of mobs) {
    if (o === me || o.target !== me.target || (o.mode !== 'telegraph' && o.mode !== 'attack')) continue;
    const d = Math.hypot(o.x - me.x, o.z - me.z);
    if (d >= best || d < 1e-3) continue;
    best = d;
    rel = wrap(Math.atan2(o.x - me.x, o.z - me.z) - me.yaw);
  }
  return rel;
}

function phaseOf(uid: string): number {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 1000;
}

export class Glances {
  private readonly cur = new Map<string, number>();
  private t = 0;

  /** One frame: eases every creature's glance toward the biter (while waiting, in its look window) or back to 0. */
  tick(mobs: readonly GlanceMob[], dt: number): void {
    this.t += dt;
    const k = dt > 0 ? 1 - Math.exp(-dt * RATE) : 0;
    const seen = new Set<string>();
    let looking = 0;
    for (const m of mobs) {
      seen.add(m.uid);
      let want = 0;
      if (m.wt) {
        const inWindow = ((this.t / CYCLE + phaseOf(m.uid)) % 1) < LOOK_FRAC;
        const rel = inWindow ? biterBearing(m, mobs) : null;
        if (rel !== null) {
          want = Math.max(-GLANCE_MAX, Math.min(GLANCE_MAX, rel));
          looking++;
        }
      }
      const c = this.cur.get(m.uid) ?? 0;
      const n = c + (want - c) * k;
      if (Math.abs(n) < 1e-4 && want === 0) this.cur.delete(m.uid);
      else this.cur.set(m.uid, n);
    }
    for (const uid of this.cur.keys()) if (!seen.has(uid)) this.cur.delete(uid);
    glanceStats.looking = looking;
  }

  /** Extra yaw (rad) to draw on top of the creature's facing. */
  get(uid: string): number {
    return this.cur.get(uid) ?? 0;
  }
}
