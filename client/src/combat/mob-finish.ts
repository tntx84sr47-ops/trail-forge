/**
 * S-c95c690 — big mobs calmed in a gentle world (Family / Classic) finish like a boss, on their shorter clock.
 *
 * Before: a calmed boar or thug lay still and then vanished in one tick (shared/combat/mobs.ts removes a calmed mob
 * at 6 s). Now, for the big ones only (BIG_CALM: calm bar >= 80, not the Murk — the Murk dissolves already):
 * - first frame calmed: a RU/EN banner "Calmed: Touched boar" (at most one per BANNER_GAP s, so a pack does not
 *   spam the top line) and a stars + fireflies burst (the boss burst, no new sound: the `calmed` voice plays as before);
 * - MOB_FADE_FROM..MOB_FADE_TO: the body sinks and shrinks away with a second burst and a last puff, before removal.
 * Hardcore is untouched (no calm there). The clock is local: mode timers never leave the room server (wire.ts).
 * Pure (no three.js, no DOM): mob-render steps it and scales the body; boss-render drains the banner and bursts.
 */
import { Finishes, type FinishBurst } from './boss-finish';

/** Removal is at 6 s after calmed; a room snapshot can start our clock a little late, so the fade ends early. */
export const MOB_FADE_FROM = 3.2;
export const MOB_FADE_TO = 5.2;
export const BANNER_GAP = 4;

/** Big calmable mobs: [RU, EN] name, burst size. Kept in step with data/mobs.json by a test. */
export const BIG_CALM: Record<string, { ru: string; en: string; size: number }> = {
  touched_boar: { ru: 'Тронутый кабан', en: 'Touched boar', size: 1 },
  touched_gator: { ru: 'Тронутый аллигатор', en: 'Touched gator', size: 1.2 },
  artel_thug: { ru: 'Громила артели', en: 'Artel thug', size: 1 },
  artel_drover: { ru: 'Погонщик артели', en: 'Artel drover', size: 1 },
};

/** For tests / e2e (`__tfB1.mobFinish`). */
export const mobFinishStats = { banners: 0, last: '', bursts: 0, fading: 0 };

export function bigCalmLine(id: string, ru: boolean): string | null {
  const b = BIG_CALM[id];
  return b ? (ru ? `Успокоили: ${b.ru}` : `Calmed: ${b.en}`) : null;
}

export interface MobBurst {
  stage: FinishBurst;
  x: number;
  z: number;
  size: number;
}

export class MobFinishes {
  private readonly fin = new Finishes(MOB_FADE_FROM, MOB_FADE_TO);
  private readonly clock = new Map<string, number>();
  private sinceLine = Infinity;
  lines: string[] = [];
  bursts: MobBurst[] = [];

  /** Once per frame, before the mobs. */
  frame(dt: number): void {
    this.sinceLine += dt;
  }

  /** Per mob per frame; returns the body scale (1 = untouched). */
  step(m: { uid: string; id: string; mode: string }, gentle: boolean, ru: boolean, x: number, z: number, dt: number): number {
    const big = BIG_CALM[m.id];
    if (!gentle || !big || m.mode !== 'calmed') {
      if (this.clock.delete(m.uid)) this.fin.step(m.uid, '', 0); // woke / respawned: forget its stage
      return 1;
    }
    const t = (this.clock.get(m.uid) ?? -dt) + dt;
    this.clock.set(m.uid, t);
    const fs = this.fin.step(m.uid, 'calmed', t);
    if (fs.banner && this.sinceLine >= BANNER_GAP) {
      this.sinceLine = 0;
      this.lines.push(bigCalmLine(m.id, ru)!);
    }
    if (fs.burst) this.bursts.push({ stage: fs.burst, x, z, size: big.size });
    if (fs.scale < 1) mobFinishStats.fading++;
    return fs.scale;
  }

  keep(alive: ReadonlySet<string>): void {
    for (const uid of this.clock.keys()) if (!alive.has(uid)) this.clock.delete(uid);
    this.fin.keep(alive);
  }

  /** Hands the queued banner lines and bursts to the drawer and clears them. */
  drain(): { lines: string[]; bursts: MobBurst[] } {
    const out = { lines: this.lines, bursts: this.bursts };
    this.lines = [];
    this.bursts = [];
    return out;
  }
}

/** One per phone: mob-render steps it, boss-render (which owns the banner and the particle pool) drains it. */
export const mobFinishes = new MobFinishes();
