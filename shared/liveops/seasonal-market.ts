/**
 * G192: harvest calendar → soft market quote multipliers for crop-adjacent stock.
 * Keeps the buy→sell loop closed (sell boost stays under 2×SPREAD).
 */
import { seasonalBias } from './seasonal-bias.ts';
import type { MapId } from './seasonal-events.ts';

/** Keys that flood during harvest festivals (food + fiber). */
export const HARVEST_TRADE_KEYS = ['food', 'fiber'] as const;

export type HarvestTradeKey = (typeof HARVEST_TRADE_KEYS)[number];

export function isHarvestTradeKey(key: string): key is HarvestTradeKey {
  return (HARVEST_TRADE_KEYS as readonly string[]).includes(key);
}

/**
 * Multiplier on village quotes while `harvest` is live on this map.
 * - buy food/fiber cheaper (abundant stalls)
 * - sell food/fiber a bit better (festival buyers)
 * Values chosen so buy*mulBuy > sell*mulSell for the same mid (see tests).
 */
export function seasonalQuoteMul(
  opts: { harvest: boolean; key: string; side: 'buy' | 'sell' },
): number {
  if (!opts.harvest || !isHarvestTradeKey(opts.key)) return 1;
  return opts.side === 'buy' ? 0.9 : 1.08;
}

/** Convenience: resolve harvest flag from calendar + map. */
export function seasonalQuoteMulAt(
  nowMs: number,
  mapId: MapId,
  key: string,
  side: 'buy' | 'sell',
): number {
  return seasonalQuoteMul({
    harvest: seasonalBias(nowMs, mapId).harvest,
    key,
    side,
  });
}

export function applySeasonalQuote(price: number, mul: number): number {
  if (mul === 1) return price;
  return Math.max(1, Math.round(price * mul));
}
