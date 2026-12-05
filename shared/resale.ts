/**
 * ITEMS I7a — traders buy graded / durable items (axe, pick, boots, vest, bag, saddle, hammer, …). Before I7a only plain rows
 * could be sold, so a spare or low-grade tool had no use at all; now it is worth something, and more for a better grade.
 *
 * pay = cost value × trader rate × gradeValue[g] × (condMin + (1 − condMin) × dur / max), at the shared online trader price:
 * every sale of that item id lowers the next price (traderSold), which recovers over time (E12b). Cost value = the cheapest
 * recipe's inputs (economy.ts itemPrice / COIN_PER_VALUE) — the same value scale traders pay for raw goods.
 * A Standard item at full condition pays exactly what its inputs sold raw would pay, so crafting alone makes no coins; a better
 * grade pays more (mastery is rewarded). Counter items (the hammer) can never be bought for less than this pays (tested).
 * Worn or held items must be taken off first; trade packs are never sold here. Player choice only: nothing is sold by itself.
 */
import economyJson from '../data/economy.json';
import type { GameEvent, GameState, InvStack } from './types.ts';
import type { ItemId } from './data.ts';
import { COIN_PER_VALUE, TRADER_HALF_UNITS, TRADER_RATE, itemPrice, traderSat, traderSold } from './economy.ts';
import { claimTx, txSeen } from './market.ts';
import { itemMax } from './repair.ts';
import type { Grade } from './quality.ts';

const R = (economyJson as { resale?: { gradeValue?: number[]; condMin?: number; range?: number } }).resale ?? {};
export const GRADE_VALUE: readonly number[] = R.gradeValue ?? [1, 1.2, 1.45, 1.75, 2.2];
export const COND_MIN = R.condMin ?? 0.4;
export const RESALE_RANGE = R.range ?? 8;

/** What the price needs to know about a row. */
export type ResaleRow = { id: string; g?: number; dur?: number; sg?: string };

export type SellUidCommand = { type: 'sellUid'; uid: string; txId?: string };

/** Value units of one item (what its inputs are worth). */
export const costValue = (id: string): number => itemPrice(id) / COIN_PER_VALUE;

/** Condition share of the price: COND_MIN when broken, 1 at full durability. */
export function condShare(row: ResaleRow): number {
  const max = itemMax(row.id, Math.max(0, Math.min(4, Math.floor(row.g ?? 0))) as Grade, row.sg);
  const d = row.dur === undefined ? max : Math.max(0, Math.min(max, row.dur));
  return COND_MIN + (1 - COND_MIN) * (max > 0 ? d / max : 1);
}

/** Coins a trader pays for this row when `s` units of the id were sold recently (floored; < 1 → 0, refused). */
export function resalePayAt(row: ResaleRow, s: number): number {
  const g = Math.max(0, Math.min(4, Math.floor(row.g ?? 0)));
  const v = costValue(row.id) * TRADER_RATE * GRADE_VALUE[g]! * condShare(row);
  return Math.floor(v / (1 + Math.max(0, s) / TRADER_HALF_UNITS) + 1e-9);
}

export const resaleQuote = (state: GameState, row: ResaleRow): number => resalePayAt(row, traderSat(state, row.id));

/** A trader within reach of the active player (same rule as selling plain goods). */
export function traderNear(state: GameState): boolean {
  const p = state.player.position;
  return state.npcs.some((n) => n.role === 'trader' && Math.hypot(n.x - p.x, n.z - p.z) < RESALE_RANGE);
}

/** True when this bag row can be offered to a trader (unique instance in the bag, not a trade pack). */
export const canResell = (row: InvStack | undefined): row is InvStack => !!row && row.uid !== undefined && row.id !== ('trade_pack' as ItemId);

export function sellUid(state: GameState, cmd: SellUidCommand, events: GameEvent[]): boolean {
  if (txSeen(state, cmd.txId)) return false;
  if (!traderNear(state)) {
    events.push({ type: 'toast', key: 'toast.pack_far' });
    return false;
  }
  const i = state.inventory.findIndex((r) => r.uid === cmd.uid);
  const row = state.inventory[i];
  if (!canResell(row)) {
    events.push({ type: 'toast', key: 'toast.need' });
    return false;
  }
  const coins = resaleQuote(state, row);
  if (coins < 1) {
    events.push({ type: 'toast', key: 'toast.trader_small' });
    return false;
  }
  if (!claimTx(state, cmd.txId)) return false;
  state.inventory.splice(i, 1);
  state.coins += coins;
  traderSold(state, row.id, 1);
  events.push({ type: 'toast', key: 'toast.resold', args: { item: row.id, grade: row.g ?? 0, coins } });
  return true;
}
