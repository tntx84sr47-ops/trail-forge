import { specFor } from './economy.ts';
import type { StockKey } from './villages/types.ts';
import type { CartState } from './types.ts';

/** Labor points spent by one gathering hit; below this the hit yields half (tired). */
export const GATHER_LP = 0.4;

export const CART_CAPACITY = 80;
/** The cart must be this close to the player to load, unload or sell from it. */
export const CART_REACH = 6;
/** A cart pulled by a horse earns this much extra when its cargo is sold. */
export const CARAVAN_BONUS = 0.1;

/** Where a good is produced it is cheap to buy; where it is scarce it sells dear. */
export const CHEAP_MUL = 0.8;
export const DEAR_MUL = 1.25;

export function regionalMul(villageId: string, key: StockKey): number {
  const s = specFor(villageId);
  if (!s) return 1;
  if (s.profile.includes(key)) return CHEAP_MUL;
  if (s.weak.includes(key)) return DEAR_MUL;
  return 1;
}

export function cargoCount(cart: Pick<CartState, 'cargo'> | null): number {
  if (!cart?.cargo) return 0;
  let n = 0;
  for (const v of Object.values(cart.cargo)) n += v ?? 0;
  return n;
}

/** Daily wish of a trade NPC: one good it pays extra for. */
export const TRADER_WISHES = ['wood', 'stone', 'fiber', 'hide', 'meat'] as const;
export const TRADER_WISH_BONUS = 1.5;

export function traderWish(npcId: string, day: number): (typeof TRADER_WISHES)[number] {
  let h = day * 31;
  for (let i = 0; i < npcId.length; i++) h = (h * 33 + npcId.charCodeAt(i)) >>> 0;
  return TRADER_WISHES[h % TRADER_WISHES.length]!;
}
