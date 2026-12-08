/**
 * S-ff70957 — the Hardcore dusk hint. At night the Murk prowls toward members standing in the dark and leaves those in
 * fire light alone (shared/combat/prowl.ts: campfires, the camp, villages, a lit lantern; the hand lantern does not
 * count). New Hardcore players learned that only by being hunted. So at dusk, when the member stands outside fire light,
 * the banner says once per evening: "Ночью Муть ищет тех, кто в темноте — разожги костёр" / "At night the Murk hunts
 * those in the dark: light a fire". In a grounded world (CQ2b, beasts instead of the Murk) it names the night beasts.
 * Hardcore only (Family / Classic nights are calm), RU / EN, at most MAX_DUSK evenings per device (key kept across
 * sessions, cleared by the parent reset, S-bec0ae1). Pure (no DOM): boss-render passes the banner's `say` and whether a
 * more important line holds it.
 */
import type { GameState } from '../../../shared/types.ts';
import { gentle } from '../../../shared/combat/rules.ts';
import { lightAt, lightSources } from '../../../shared/combat/mobs.ts';
import { isGrounded } from '../../../shared/combat/grounded.ts';
import { hintEpoch } from './hint-reset';

/** Dusk starts here (night is timeOfDay > 0.78, shared/combat/mobs.ts isNight); the hint may still come early in the night. */
export const DUSK_FROM = 0.72;
export const DUSK_TO = 0.82;
export const MAX_DUSK = 3;
export const DUSK_KEY = 'tf.b1.duskHint.n';
export const DUSK_LINES: Record<'murk' | 'beasts', [string, string]> = {
  murk: ['Ночью Муть ищет тех, кто в темноте — разожги костёр', 'At night the Murk hunts those in the dark: light a fire'],
  beasts: ['Ночью звери ищут тех, кто в темноте — разожги костёр', 'At night the beasts hunt those in the dark: light a fire'],
};
export const duskTipStats = { shown: 0, last: '' };

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const deviceStore = (): Store | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

/** Is it dusk / early night? */
export const isDusk = (t: number): boolean => t >= DUSK_FROM && t < DUSK_TO;

/** Does the active member stand in fire light (not daylight, not the hand lantern)? */
export function inFireLight(state: GameState): boolean {
  const p = state.player.position;
  const fire = lightSources(state).filter((s) => (s.k ?? 1) >= 1);
  return lightAt(state, p.x, p.z, fire, false) > 0;
}

export function duskLine(state: GameState, ru: boolean): string {
  const l = DUSK_LINES[isGrounded(state) ? 'beasts' : 'murk'];
  return ru ? l[0] : l[1];
}

export class DuskTip {
  private shown = 0;
  private epoch = hintEpoch.n;
  /** Already said (or skipped in fire light) this evening; re-armed by daylight. */
  private evening = false;
  private readonly store: Store | null;

  constructor(store: Store | null = deviceStore()) {
    this.store = store;
    try {
      const n = Number(this.store?.getItem(DUSK_KEY));
      if (Number.isFinite(n) && n > 0) this.shown = Math.min(MAX_DUSK, Math.floor(n));
    } catch {
      /* unreadable: start from 0 */
    }
  }

  tick(state: GameState, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.shown = 0; this.evening = false; } // S-bec0ae1 parent reset
    const t = state.timeOfDay;
    if (t > 0.3 && t < DUSK_FROM) this.evening = false; // daylight re-arms
    if (this.evening || this.shown >= MAX_DUSK || gentle(state) || !isDusk(t) || blocked || state.panel || state.dialog) return null;
    if (inFireLight(state)) return null; // already by a fire: nothing to teach (checked again while dusk lasts)
    this.evening = true;
    this.shown++;
    const line = duskLine(state, ru);
    duskTipStats.shown++;
    duskTipStats.last = line;
    say(line, 6);
    try {
      this.store?.setItem(DUSK_KEY, String(this.shown));
    } catch {
      /* ignore */
    }
    return line;
  }
}
