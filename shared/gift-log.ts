/**
 * ITEMS I-D9 (S-124bfe4) — «last gifts»: the newest coin gifts (act `coin_gift`, shared/coin-gift.ts) and, since I-D11, item gifts
 * (act `item_gift`, a one-sided finished exchange) between family members, read from the change log. Pure and read-only; a parent sees who gave what to whom.
 */
import type { GameState } from './types.ts';
import { logChange } from './rights.ts';

export interface GiftLine {
  t: number;
  from: string;
  to: string;
  coins: number;
  /** I-D11: set on an item gift (act `item_gift`): the first item id, its count, and how many more kinds came with it. */
  item?: { id: string; qty: number; more: number };
}

export const GIFT_LOG_SHOWN = 5;

type Side = { items: Record<string, number>; coins: number; uids?: string[]; graded?: Array<{ id: string; qty: number }> };

/**
 * I-D11 (S-69a680b): a finished exchange where ONE side gave only things and the other side gave nothing is a gift; log it
 * as `item_gift` (pid = giver, target = receiver, detail `id×qty` or `id×qty+N` for N more kinds). `uidIds` = item ids of the
 * unique pieces that moved from the giver. A real swap (both sides give) writes nothing.
 */
export function logItemGift(state: GameState, giver: string, to: string, gave: Side, got: Side, uidIds: string[]): void {
  if (got.coins > 0 || Object.keys(got.items).length || got.uids?.length || got.graded?.length) return;
  const kinds = new Map<string, number>();
  const add = (id: string, q: number): void => void (q > 0 && kinds.set(id, (kinds.get(id) ?? 0) + q));
  for (const [id, q] of Object.entries(gave.items)) add(id, q);
  for (const e of gave.graded ?? []) add(e.id, e.qty);
  for (const id of uidIds) add(id, 1);
  if (!kinds.size) return;
  const [id, qty] = [...kinds][0]!;
  logChange(state, giver, 'item_gift', to, `${id}×${qty}${kinds.size > 1 ? `+${kinds.size - 1}` : ''}`);
}

/** Newest first, at most `n`; entries with a broken amount are skipped. */
export function recentGifts(state: Pick<GameState, 'changeLog'>, n = GIFT_LOG_SHOWN): GiftLine[] {
  const out: GiftLine[] = [];
  const log = state.changeLog ?? [];
  for (let i = log.length - 1; i >= 0 && out.length < n; i--) {
    const e = log[i]!;
    if (e.act === 'item_gift') {
      const m = /^([a-z0-9_]+)×(\d+)(?:\+(\d+))?$/i.exec(e.detail ?? '');
      if (m && Number(m[2]) > 0) out.push({ t: e.t, from: e.pid, to: e.target, coins: 0, item: { id: m[1]!, qty: Number(m[2]), more: Number(m[3] ?? 0) } });
      continue;
    }
    if (e.act !== 'coin_gift') continue;
    const coins = Math.floor(Number(e.detail));
    if (!(coins > 0)) continue;
    out.push({ t: e.t, from: e.pid, to: e.target, coins });
  }
  return out;
}
