/**
 * S-a135b8e — Family: a staggered creature (a boar that ran into a tree or a person, a sling stone, a net / lasso) shows
 * a calm dizzy wobble instead of the hit shake: the body circles slowly (roll + lean on a circle), the head sways, and a
 * few small yellow stars turn above it (dizzy-stars.ts draws them). No damage, nothing changes in the rules: this only
 * replaces how the 'stagger' mode looks in a gentle world. Hardcore keeps the sharp shake (motion.ts).
 * Pure (no three.js): root tests import it.
 */
export interface WobblePose {
  roll: number;
  lean: number;
  yawOff: number;
  dy: number;
}

/** Circle speed (rad/s): slow enough to read as "dizzy", not "hurt". */
export const DIZZY_W = 5.5;
export const DIZZY_ROLL = 0.14;
export const DIZZY_LEAN = 0.08;
/** It eases in over this (s) so the change from the run to the wobble is soft. */
export const DIZZY_IN = 0.25;

/** The wobble offsets `t` seconds into the stagger (amp = the creature's size factor). */
export function dizzyPose(t: number, amp = 1): WobblePose {
  const e = Math.min(1, Math.max(0, t / DIZZY_IN));
  const a = t * DIZZY_W;
  return {
    roll: Math.sin(a) * DIZZY_ROLL * e,
    lean: Math.cos(a) * DIZZY_LEAN * e,
    yawOff: Math.sin(a * 0.5) * 0.12 * e,
    dy: -0.03 * amp * e * (1 + Math.cos(a * 2) * 0.5),
  };
}

/** For tests / e2e (`__tfB1.dizzy`): creatures dizzy now, and how many became dizzy. */
export const dizzyStats = { active: 0, started: 0 };
/** S-581f045: the same for bosses (BossRender's own clock). */
export const bossDizzyStats = { active: 0, started: 0 };

/** Per-creature stagger clocks (seconds in 'stagger'; dropped when it leaves the mode). */
export class DizzyClock {
  private readonly t = new Map<string, number>();
  readonly stats: { active: number; started: number };

  constructor(stats = dizzyStats) {
    this.stats = stats;
  }

  /** Seconds this creature has been dizzy, or -1 when it is not (not staggered, or not a gentle world). */
  tick(uid: string, staggered: boolean, dt: number): number {
    if (!staggered) {
      this.t.delete(uid);
      return -1;
    }
    const prev = this.t.get(uid);
    if (prev === undefined) this.stats.started++;
    const now = (prev ?? 0) + dt;
    this.t.set(uid, now);
    return now;
  }

  /** Forget creatures that are gone; count the dizzy ones. */
  sweep(alive: ReadonlySet<string>): void {
    for (const k of this.t.keys()) if (!alive.has(k)) this.t.delete(k);
    this.stats.active = this.t.size;
  }
}

/** S-6d679bd: how long a boss shrugs when it shakes the shafts off (s). */
export const SHRUG_SEC = 0.7;

/** S-6d679bd — a quick shoulder roll (a dog shaking off water): ~4 shakes, fading out over SHRUG_SEC; 0 after. */
export function shrugPose(t: number): WobblePose {
  if (t < 0 || t >= SHRUG_SEC) return { roll: 0, lean: 0, yawOff: 0, dy: 0 };
  const k = 1 - t / SHRUG_SEC;
  const a = t * Math.PI * 2 * 5.5;
  return { roll: Math.sin(a) * 0.16 * k, lean: 0, yawOff: Math.sin(a + 1) * 0.06 * k, dy: 0 };
}
