/**
 * LEAD S-e8a914e — per-person money: every member already keeps their own coins (top level for the active member,
 * a slice for everyone else; the child's coins are her piggy bank, a grown-up's are the wallet). This module adds the
 * missing piece: a direct gift of coins from one member to another, both ways (pocket money to the child, the child
 * pays a parent back), without the two-sided exchange window and even when the other member is offline.
 *
 * Rules (LEAD 2026-12-08):
 * - only the giver's own coins move; whole coins, 1..MAX_GIFT, never more than the giver has;
 * - the receiver must be a member of this world (state.players) with a slice, and not the giver;
 * - a child may give only in a Family world (in a public room she cannot hand her savings to a stranger);
 * - idempotent by txId (market tx ring), so a retry or a double tap never pays twice;
 * - total coins are conserved (invariants ledger counts every member);
 * - each gift goes to the change log, so a parent can see who gave what.
 */
import type { GameEvent, GameState } from './types.ts';
import { acct, claimTx, txSeen } from './market.ts';
import { logChange } from './rights.ts';

export const MAX_GIFT = 10_000;

export interface CoinGiftCmd {
  type: 'coinGift';
  to: string;
  coins: number;
  txId?: string;
}

export type GiftRefusal = 'self' | 'nobody' | 'amount' | 'short' | 'child_public' | 'dup';

/** Why a gift is refused, or null when it may go ahead. Pure: changes nothing. */
export function giftRefusal(state: GameState, from: string, cmd: { to?: unknown; coins?: unknown; txId?: string }): GiftRefusal | null {
  const to = typeof cmd.to === 'string' ? cmd.to : '';
  if (!to || to === from) return 'self';
  if (!state.players[to] || !acct(state, to)) return 'nobody';
  const n = Number(cmd.coins);
  if (!Number.isInteger(n) || n < 1 || n > MAX_GIFT) return 'amount';
  const mine = acct(state, from);
  if (!mine || mine.coins < n) return 'short';
  if (state.players[from]?.profile === 'child' && !state.familyMode) return 'child_public';
  if (txSeen(state, cmd.txId)) return 'dup';
  return null;
}

/** The active member gives `coins` of their own to member `to`. True when the coins moved. */
export function coinGift(state: GameState, cmd: CoinGiftCmd, events: GameEvent[]): boolean {
  const from = state.activeId;
  const why = giftRefusal(state, from, cmd);
  if (why) {
    if (why !== 'dup') events.push({ type: 'toast', key: `toast.coin_gift_${why}`, pid: from });
    return false;
  }
  if (!claimTx(state, cmd.txId)) return false;
  const n = Number(cmd.coins);
  acct(state, from)!.coins -= n;
  acct(state, cmd.to)!.coins += n;
  logChange(state, from, 'coin_gift', cmd.to, String(n));
  events.push({ type: 'toast', key: 'toast.coin_gift_sent', args: { n }, pid: from });
  events.push({ type: 'toast', key: 'toast.coin_gift_got', args: { n }, pid: cmd.to });
  return true;
}

/** HUD word for a member's own coins: the child's piggy bank, a grown-up's wallet. */
export function purseKind(state: GameState, pid: string): 'piggy' | 'wallet' {
  return state.players[pid]?.profile === 'child' ? 'piggy' : 'wallet';
}
