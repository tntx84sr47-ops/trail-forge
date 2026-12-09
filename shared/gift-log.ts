/**
 * ITEMS I-D9 (S-124bfe4) — «last gifts»: the newest coin gifts between family members, read from the change log
 * (act `coin_gift`, written by shared/coin-gift.ts). Pure and read-only; a parent sees who gave what to whom.
 */
import type { GameState } from './types.ts';

export interface GiftLine {
  t: number;
  from: string;
  to: string;
  coins: number;
}

export const GIFT_LOG_SHOWN = 5;

/** Newest first, at most `n`; entries with a broken amount are skipped. */
export function recentGifts(state: Pick<GameState, 'changeLog'>, n = GIFT_LOG_SHOWN): GiftLine[] {
  const out: GiftLine[] = [];
  const log = state.changeLog ?? [];
  for (let i = log.length - 1; i >= 0 && out.length < n; i--) {
    const e = log[i]!;
    if (e.act !== 'coin_gift') continue;
    const coins = Math.floor(Number(e.detail));
    if (!(coins > 0)) continue;
    out.push({ t: e.t, from: e.pid, to: e.target, coins });
  }
  return out;
}
