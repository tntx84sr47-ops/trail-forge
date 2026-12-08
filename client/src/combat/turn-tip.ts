/**
 * C-B1h — a one-line Family tip the first time a pack takes turns on the player (C-B1c): while one creature winds up
 * and another waits (`wt`), the banner says e.g. "Волки нападают по очереди — отойди, пока один замахивается".
 * Family / Classic only (gentle rules), RU / EN, at most MAX_TIPS times per device (kept across sessions) and never twice within GAP_SEC.
 * Pure (no DOM): boss-render passes the banner's `say` and whether a more important line holds the banner.
 */
import { hintEpoch } from './hint-reset';
const LINES: Record<string, [string, string]> = {
  touched_wolf: ['Волки нападают по очереди — отойди, пока один замахивается', 'Wolves take turns — step back while one winds up'],
  touched_boar: ['Кабаны нападают по очереди — отойди, пока один разгоняется', 'Boars take turns — step back while one winds up'],
  artel_thug: ['Громилы бьют по очереди — отойди, пока один замахивается', 'Thugs take turns — step back while one winds up'],
  mist_wisp: ['Туманные огоньки нападают по очереди — отойди, пока один готовится', 'Mist wisps take turns — step back while one winds up'],
  murk_slug: ['Слизни нападают по очереди — отойди, пока один готовится', 'Slugs take turns — step back while one winds up'],
  touched_raven: ['Вороны нападают по очереди — отойди, пока одна готовится', 'Ravens take turns — step back while one winds up'],
  touched_raccoon: ['Еноты нападают по очереди — отойди, пока один готовится', 'Raccoons take turns — step back while one winds up'],
  cave_bat: ['Летучие мыши нападают по очереди — отойди, пока одна готовится', 'Bats take turns — step back while one winds up'],
  ore_beetle: ['Жуки нападают по очереди — отойди, пока один готовится', 'Beetles take turns — step back while one winds up'],
  harvestman_spider: ['Пауки нападают по очереди — отойди, пока один готовится', 'Spiders take turns — step back while one winds up'],
  artel_scout: ['Разведчики бьют по очереди — отойди, пока один замахивается', 'Scouts take turns — step back while one winds up'],
};
export const MAX_TIPS = 2;
/** LEAD S-6b27e80: how many times the tip was shown on this device — kept, so a re-open never repeats a learned tip. */
export const TIP_KEY = 'tf.tip.turn.n';
type TipStore = Pick<Storage, 'getItem' | 'setItem'>;
const deviceStore = (): TipStore | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // private mode / blocked storage: the cap then holds per session only
  }
};
export const GAP_SEC = 120;
/** Seconds the take-turns scene must hold before the tip (so a passing overlap never triggers it). */
export const HOLD_SEC = 1.5;
export const TIP_SEC = 4.5;

export const turnTipStats = { shown: 0, last: '' };

export interface TipMob {
  id: string;
  mode: string;
  target?: string | null;
  wt?: 1;
}

/** The species line when the take-turns scene is on for `me` (one winding up / striking, one waiting), else null. */
export function turnScene(mobs: readonly TipMob[], me: string): string | null {
  let busy: string | null = null;
  let waiting: string | null = null;
  for (const m of mobs) {
    if (m.target !== me || !LINES[m.id]) continue;
    if (m.mode === 'telegraph' || m.mode === 'attack') busy ??= m.id;
    if (m.wt) waiting ??= m.id;
  }
  return busy && waiting ? waiting : null;
}

export function turnTipText(id: string, ru: boolean): string | null {
  const l = LINES[id];
  return l ? (ru ? l[0] : l[1]) : null;
}

export class TurnTip {
  private shown = 0;
  private epoch = hintEpoch.n;
  private since = Infinity;
  private hold = 0;

  private readonly store: TipStore | null;

  constructor(store: TipStore | null = deviceStore()) {
    this.store = store;
    try {
      const n = Number(this.store?.getItem(TIP_KEY));
      if (Number.isFinite(n) && n > 0) this.shown = Math.min(MAX_TIPS, Math.floor(n));
    } catch {
      /* unreadable: start from 0 */
    }
  }

  /** One frame. `say` shows a banner line; `blocked` = a more important line holds the banner now. */
  tick(mobs: readonly TipMob[], me: string, gentle: boolean, ru: boolean, dt: number, say: (text: string, sec: number) => void, blocked: boolean): void {
    this.since += dt;
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.shown = 0; this.since = Infinity; } // S-bec0ae1 parent reset
    const id = gentle && this.shown < MAX_TIPS && this.since >= GAP_SEC ? turnScene(mobs, me) : null;
    this.hold = id ? this.hold + dt : 0;
    if (!id || this.hold < HOLD_SEC || blocked) return;
    const text = turnTipText(id, ru);
    if (!text) return;
    say(text, TIP_SEC);
    this.shown++;
    try {
      this.store?.setItem(TIP_KEY, String(this.shown));
    } catch {
      /* ignore */
    }
    this.since = 0;
    this.hold = 0;
    turnTipStats.shown++;
    turnTipStats.last = text;
  }
}
