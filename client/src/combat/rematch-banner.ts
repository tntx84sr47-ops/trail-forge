/**
 * CQ4-7 — what a rematch tells the player (RU / EN, text only, no new sound):
 * - when a rematch boss with a twist (shared/combat/rematch-twist.ts) first comes near this phone: «Rematch: swift —
 *   wind-ups come faster» (once per boss uid);
 * - on the finish (`boss` event `time`): «2:14 — new best!» or «Time 2:31 · best 2:14». Family / Classic hear the same
 *   lines with «calmed» wording: a time is not violence.
 * Pure (no DOM): boss-render passes the banner's `say`.
 */
import { clockText, type TwistId } from '../../../shared/combat/rematch-twist.ts';

export const TWIST_LINES: Record<TwistId, [string, string]> = {
  swift: ['Повторная встреча: быстрый — замахи короче', 'Rematch: swift — wind-ups come faster'],
  restless: ['Повторная встреча: неугомонный — ходит быстрее, отдыхает меньше', 'Rematch: restless — moves faster, rests less'],
  stubborn: ['Повторная встреча: упрямый — оглушение короче', 'Rematch: stubborn — stuns wear off sooner'],
};
/** How near (m) a twisted boss must be before its line shows (the boss music radius). */
export const TWIST_SHOW_R = 35;

export function twistLine(tw: string | undefined, ru: boolean): string | null {
  const l = tw ? TWIST_LINES[tw as TwistId] : undefined;
  return l ? (ru ? l[0] : l[1]) : null;
}

export function timeLine(ev: { sec?: number; best?: number; record?: boolean }, ru: boolean, gentle: boolean, last?: number): string | null {
  if (typeof ev.sec !== 'number') return null;
  const t = clockText(ev.sec);
  if (ev.record) {
    if (ev.best === undefined) return ru ? `${gentle ? 'Успокоен' : 'Готово'} за ${t} — это рекорд арены` : `${gentle ? 'Calmed' : 'Done'} in ${t} — the arena record`;
    return ru ? `${t} — новый рекорд! (было ${clockText(ev.best)})` : `${t} — new best! (was ${clockText(ev.best)})`;
  }
  const b = ev.best === undefined ? '' : ru ? ` · рекорд ${clockText(ev.best)}` : ` · best ${clockText(ev.best)}`;
  // S-8b2a252: against this player's own last try on this device (one tablet = one child)
  if (last !== undefined && last > ev.sec) {
    const d = last - ev.sec;
    const dt = d < 60 ? (ru ? `${d} с` : `${d} s`) : clockText(d);
    return ru ? `Время ${t} — на ${dt} быстрее, чем в прошлый раз!${b}` : `Time ${t} — ${dt} faster than last time!${b}`;
  }
  if (last !== undefined) return ru ? `Время ${t} · в прошлый раз ${clockText(last)}${b}` : `Time ${t} · last time ${clockText(last)}${b}`;
  return ru ? `Время ${t}${b}` : `Time ${t}${b}`;
}

/** S-8b2a252: this device's last finish time per boss id (key kept across sessions). */
export const LAST_TRY_KEY = 'tf.b1.lastTry';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export class LastTries {
  private readonly store: Store | null;
  constructor(store: Store | null = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } })()) {
    this.store = store;
  }
  private read(): Record<string, number> {
    try {
      const v = JSON.parse(this.store?.getItem(LAST_TRY_KEY) ?? '{}') as unknown;
      return v && typeof v === 'object' ? (v as Record<string, number>) : {};
    } catch {
      return {};
    }
  }
  /** The last time for `boss` (or undefined), then remembers `sec` as the new last time. */
  swap(boss: string, sec: number): number | undefined {
    const all = this.read();
    const prev = typeof all[boss] === 'number' ? all[boss] : undefined;
    all[boss] = sec;
    try {
      this.store?.setItem(LAST_TRY_KEY, JSON.stringify(all));
    } catch {
      /* ignore */
    }
    return prev;
  }
}

/** Remembers which twisted bosses this phone has announced. */
export class RematchLines {
  private readonly told = new Set<string>();

  /** Once per boss uid, when it is near: the twist line, else null. */
  near(b: { uid: string; tw?: string; x: number; z: number; mode: string }, me: { x: number; z: number }, ru: boolean): string | null {
    if (!b.tw || this.told.has(b.uid) || b.mode === 'calmed' || b.mode === 'defeated') return null;
    if (Math.hypot(b.x - me.x, b.z - me.z) > TWIST_SHOW_R) return null;
    this.told.add(b.uid);
    return twistLine(b.tw, ru);
  }
}
