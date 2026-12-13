/**
 * ITEMS W2-07 stage 3 — which bag rows a village market may take for its plain price.
 *
 * Tools (the «tools» stock key = hammer) are durable unique rows since T-18: the start hammer and every crafted one carry a
 * uid and durability, so the old plain-only count saw 0 of them and a crafted hammer could never be sold to a village.
 * The market now takes, in order:
 *   1. plain units (bought from a market, old saves);
 *   2. Common (grade 0) unique rows at full durability, with no refit and not the tool in hand (`eq`): «like new», what a
 *      village sells for the same price.
 * Graded (Fine and up), refitted or worn rows are never taken here: they sell by UID on the exchange (IQ4b) or get repaired
 * first, so a Legendary never goes for the price of a plain one. No price change.
 */
import { addItem, plainTotal, takePlain } from './inventory.ts';
import { instanceDurables, itemMax } from './repair.ts';
import type { GameState, InvStack } from './types.ts';
import type { ItemId } from './data.ts';

const plain = (r: InvStack) => r.g === undefined && r.dur === undefined && r.uid === undefined;

/** A unique row the market buys as if it were a plain unit. */
export function likeNew(r: InvStack): boolean {
  if (plain(r) || r.qty !== 1 || r.eq || r.sg !== undefined || (r.g ?? 0) !== 0) return false;
  return r.dur === undefined || r.dur >= itemMax(r.id, 0);
}

/** How many units of `id` a village market can take from this bag. */
export function tradeQty(inv: readonly InvStack[], id: string): number {
  let n = plainTotal(inv, id);
  for (const r of inv) if (r.id === id && likeNew(r)) n++;
  return n;
}

/** How many sold uids the market remembers: the ledger only needs the step a uid left the bag in. */
export const UID_OUT_KEEP = 32;

/**
 * Take `qty` units for a market sale: plain first, then like-new unique rows; all or nothing. A unique row becomes a plain
 * unit of village stock (the village does not keep makers); its uid is written to `out.uidOut` so the invariant ledger can
 * tell a sale from a lost item.
 */
export function takeTrade(inv: InvStack[], id: string, qty: number, out?: { uidOut?: string[] }): boolean {
  if (!(qty > 0) || tradeQty(inv, id) < qty) return false;
  const fromPlain = Math.min(plainTotal(inv, id), qty);
  if (fromPlain > 0 && !takePlain(inv, id, fromPlain)) return false;
  let left = qty - fromPlain;
  for (let i = inv.length - 1; i >= 0 && left > 0; i--) {
    const r = inv[i]!;
    if (r.id === id && likeNew(r)) {
      inv.splice(i, 1);
      if (out) {
        (out.uidOut ??= []).push(r.uid!);
        if (out.uidOut.length > UID_OUT_KEEP) out.uidOut.splice(0, out.uidOut.length - UID_OUT_KEEP);
      }
      left--;
    }
  }
  return left === 0;
}

/** ITEMS I-H2: what a village market gives on a buy — durable goods (the «tools» hammer) arrive as real tool instances
 *  (Standard, full condition, a fresh uid), like a crafted one; everything else as a plain stack. */
export function giveTrade(state: GameState, inv: InvStack[], id: string, qty: number, villageId?: string): void {
  const had = new Set<string>();
  for (const r of inv) if (r.uid) had.add(r.uid);
  addItem(inv, id as ItemId, qty);
  instanceDurables(state, inv);
  // I-H14: the new instances carry the village as their mark («Bought in Meadow» on the card); crafted ones keep the maker.
  if (villageId) for (const r of inv) if (r.uid && !had.has(r.uid) && r.id === id && !r.by) r.by = BOUGHT_PREFIX + villageId;
}

/** I-H14: a `by` mark that names the village a tool was bought in (never a member id). */
export const BOUGHT_PREFIX = 'v:';
