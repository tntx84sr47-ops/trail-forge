/**
 * LEAD P0-1 — the boss finish sequence (pure: no three.js, no DOM, no audio; the root vitest imports it).
 *
 * Owner playtest: "first boss killed → it just VANISHED". The shared rules keep a calmed / defeated boss for
 * BOSS_FINISH_SEC and then remove it in one tick, and the client showed nothing in between. Now, on this phone:
 * - t = 0: a RU/EN banner "Calmed: …" / "Defeated: …" (replaces the name card; Family / Classic only ever calm),
 *   a burst (stars + fireflies when calmed, dust + smoke when defeated); the existing A3 `_calmed` / `_victory`
 *   sound plays from the boss event as before; the body settles / tips over (motion.ts);
 * - FADE_FROM..FADE_TO: the body sinks and shrinks away with a second burst, and a last puff at the end,
 *   so the removal at BOSS_FINISH_SEC is never a pop.
 */
import { BOSS_FINISH_SEC } from '../../../shared/combat/bosses.ts';
import { BOSS_TITLES } from './boss-encounter';

export const FADE_TO = BOSS_FINISH_SEC - 0.4;
export const FADE_FROM = FADE_TO - 2.2;

/** For tests / e2e (`__tfB1.finish`). */
export const finishStats = { banners: 0, last: '', bursts: 0, fading: 0 };

export const isFinish = (mode: string): mode is 'calmed' | 'defeated' => mode === 'calmed' || mode === 'defeated';

/** The finish banner. Gender-neutral in RU ("Успокоили: …"), so every boss name reads right. */
export function finishLine(id: string, ru: boolean, mode: 'calmed' | 'defeated'): string {
  const t = BOSS_TITLES[id];
  const name = t ? (ru ? t[0] : t[1]) : id;
  if (mode === 'calmed') return ru ? `Успокоили: ${name}` : `Calmed: ${name}`;
  return ru ? `Победа: ${name}` : `Defeated: ${name}`;
}

/** Body scale over the finish (1 until `from`, eased to 0 at `to`; boss timings by default). */
export function finishScale(t: number, from = FADE_FROM, to = FADE_TO): number {
  if (t <= from) return 1;
  if (t >= to) return 0;
  const f = (t - from) / (to - from);
  return 1 - f * f * (3 - 2 * f);
}

export type FinishBurst = 'start' | 'fade' | 'end';

export interface FinishStep {
  /** Show the finish banner this frame. */
  banner: boolean;
  /** A burst to emit this frame. */
  burst: FinishBurst | null;
  /** Body scale (1 = untouched). */
  scale: number;
}

const NONE: FinishStep = { banner: false, burst: null, scale: 1 };

/** Per-phone finish memory: each boss spawn announces its finish once and bursts once per stage. */
export class Finishes {
  private readonly done = new Map<string, number>();
  private readonly from: number;
  private readonly to: number;

  /** S-c95c690: big mobs reuse the sequence on their shorter clock. */
  constructor(from = FADE_FROM, to = FADE_TO) {
    this.from = from;
    this.to = to;
  }

  step(uid: string, mode: string, t: number): FinishStep {
    if (!isFinish(mode)) {
      this.done.delete(uid); // a rematch spawn may reuse nothing, but never keep a stale stage
      return NONE;
    }
    const stage = this.done.get(uid);
    const scale = finishScale(t, this.from, this.to);
    if (stage === undefined) {
      this.done.set(uid, 0);
      return { banner: true, burst: 'start', scale };
    }
    if (stage === 0 && t >= this.from) {
      this.done.set(uid, 1);
      return { banner: false, burst: 'fade', scale };
    }
    if (stage === 1 && t >= this.to) {
      this.done.set(uid, 2);
      return { banner: false, burst: 'end', scale };
    }
    return { banner: false, burst: null, scale };
  }

  keep(alive: ReadonlySet<string>): void {
    for (const uid of this.done.keys()) if (!alive.has(uid)) this.done.delete(uid);
  }
}
