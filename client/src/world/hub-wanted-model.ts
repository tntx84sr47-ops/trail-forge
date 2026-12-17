/**
 * GFX-30 (ITEMS/GFX): what the hub buys. The Trail Exchange (shared/orderbook.ts) keeps real buy orders at the two hub
 * villages — players', villages' (E07 funded demand) and the caravan's — but nothing in the world showed them. Now, on
 * the ground in front of the GFX-26 table, an empty wicker basket per wanted good with one sample of it laid in, the way
 * a buyer at a market shows what they will take; the most wanted first. Gone once the bids are filled or cancelled.
 * Pure model, without three: what each hub wants, where the baskets stand, read-only.
 */
import type { GameState } from '@shared/types.ts';
import { lookOf } from './store-goods-model.ts';

type Order = { v?: string; item?: string; side?: string; qty?: number };
type Stack = { id: string; qty: number };

/** Baskets in front of one table. */
export const BASKETS_MAX = 4;
/** Basket spacing along the table and how far in front of it they stand (table-local, m). */
export const BASKET_STEP = 0.44;
export const BASKET_OUT = 0.78;

/** Goods wanted at a hub: the unfilled quantity of every resting buy order, by item, most wanted first (drawable goods only). */
export function wantedAt(state: GameState, hub: string): Stack[] {
  const book = (state as { market?: { book?: { orders?: Order[] } } }).market?.book;
  const m = new Map<string, number>();
  for (const o of book?.orders ?? []) {
    if (o?.side !== 'buy' || o.v !== hub || typeof o.item !== 'string' || !(Number(o.qty) > 0) || !lookOf(o.item)) continue;
    m.set(o.item, (m.get(o.item) ?? 0) + Number(o.qty));
  }
  return [...m]
    .map(([id, qty]) => ({ id, qty }))
    .sort((a, b) => b.qty - a.qty || (a.id < b.id ? -1 : 1))
    .slice(0, BASKETS_MAX);
}

/** Basket i of n: table-local x (centred under the table), z in front of it (+z faces away from the building). */
export function basketAt(i: number, n: number): { x: number; z: number } {
  return { x: (i - (n - 1) / 2) * BASKET_STEP, z: BASKET_OUT };
}

/** Change key: which goods are wanted at which hub (the quantity does not change the look). */
export function wantedKey(hub: string, ws: ReadonlyArray<Stack>): string {
  return `${hub}:` + ws.map((w) => w.id).join(',');
}
