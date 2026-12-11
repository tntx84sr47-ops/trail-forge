/**
 * S-cefbbfb — Jacqueline cheers on a person's first big calm: after the «Calmed: Touched boar» line (mob-finish.ts, gentle
 * worlds only) she says one line in the top banner, once per person (key in hint-scope HINT_KEYS, so a shared phone keeps
 * it per profile and the parent's hint reset brings it back) — only while she is the AI companion (not a child playing her)
 * and close (CHEER_NEAR_M). Said CHEER_DELAY_S after the Calmed line so the two do not fight for the banner.
 * Pure gate + a tiny pending clock; boss-render says it.
 */
import type { GameState } from '../../../shared/types.ts';
import { gentle } from '../../../shared/combat/rules.ts';

export const JAC_CHEER_KEY = 'tf.b1.jacCheer';
export const CHEER_NEAR_M = 25;
export const CHEER_DELAY_S = 1.6;
export const CHEER_SEC = 3.2;
export const jacCheerStats = { calms: 0, said: 0, last: '' };

export function jacCheerLine(ru: boolean): string {
  return ru ? 'Жаклин: Ура! Такой большой — и успокоился! 🌟' : 'Jacqueline: Hooray! So big — and calm now! 🌟';
}

/** Is Jacqueline here to cheer: present, the AI companion, near the player. */
export function jacNear(state: GameState): boolean {
  const j = state.companions?.jacqueline as { present?: boolean; controller?: string; x: number; z: number } | undefined;
  if (!j || j.present === false || (j.controller !== undefined && j.controller !== 'ai')) return false;
  const p = state.player.position;
  return Math.hypot(j.x - p.x, j.z - p.z) <= CHEER_NEAR_M;
}

type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };

export class JacCheer {
  private wait = -1;
  private readonly store: Store | null;
  constructor(store?: Store | null) {
    this.store = store !== undefined ? store : typeof localStorage !== 'undefined' ? localStorage : null;
  }

  private seen(): boolean {
    try {
      return this.store?.getItem(JAC_CHEER_KEY) === '1';
    } catch {
      return true;
    }
  }

  /** A big creature's «Calmed» line was just shown. */
  onCalmed(state: GameState): void {
    jacCheerStats.calms++;
    if (this.wait >= 0 || !gentle(state) || this.seen() || !jacNear(state)) return;
    this.wait = CHEER_DELAY_S;
  }

  /** Each frame: the line to say now, or null. `blocked` = the banner is busy (try again next frame). */
  tick(state: GameState, dt: number, ru: boolean, blocked: boolean): string | null {
    if (this.wait < 0) return null;
    this.wait = Math.max(0, this.wait - dt);
    if (this.wait > 0 || blocked) return null;
    this.wait = -1;
    if (!jacNear(state) || this.seen()) return null; // she walked off meanwhile: the next big calm tries again
    try {
      this.store?.setItem(JAC_CHEER_KEY, '1');
    } catch {
      /* private mode: once per session */
    }
    const l = jacCheerLine(ru);
    jacCheerStats.said++;
    jacCheerStats.last = l;
    return l;
  }
}
