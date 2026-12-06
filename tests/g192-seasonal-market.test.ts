import { describe, it, expect } from 'vitest';
import {
  applySeasonalQuote,
  isHarvestTradeKey,
  seasonalQuoteMul,
  seasonalQuoteMulAt,
} from '../shared/liveops/seasonal-market.ts';
import { createGame } from '../shared/create-game.ts';
import { marketRows, SPREAD } from '../shared/market.ts';

describe('G192 harvest seasonal market hooks', () => {
  it('only touches food/fiber and keeps buy above sell', () => {
    expect(isHarvestTradeKey('food')).toBe(true);
    expect(isHarvestTradeKey('wood')).toBe(false);
    const buy = seasonalQuoteMul({ harvest: true, key: 'food', side: 'buy' });
    const sell = seasonalQuoteMul({ harvest: true, key: 'food', side: 'sell' });
    expect(buy).toBeLessThan(1);
    expect(sell).toBeGreaterThan(1);
    // mid=100 → buy 112, sell 88; after mul: 100.8 vs 95.04 — still buy > sell
    const mid = 100;
    const rawBuy = mid * (1 + SPREAD);
    const rawSell = mid * (1 - SPREAD);
    expect(rawBuy * buy).toBeGreaterThan(rawSell * sell);
    expect(seasonalQuoteMul({ harvest: false, key: 'food', side: 'buy' })).toBe(1);
    expect(seasonalQuoteMul({ harvest: true, key: 'wood', side: 'sell' })).toBe(1);
  });

  it('moontrail harvest window adjusts board rows', () => {
    const g = createGame({ seed: 'g192', mapId: 'moontrail' });
    const v = g.state.villages[0]!;
    const off = marketRows(g.state, v.id, Date.UTC(2026, 0, 1));
    const on = marketRows(g.state, v.id, Date.UTC(2026, 8, 20)); // Sep 20 — moontrail_harvest
    const foodOff = off.find((r) => r.key === 'food')!;
    const foodOn = on.find((r) => r.key === 'food')!;
    const woodOff = off.find((r) => r.key === 'wood')!;
    const woodOn = on.find((r) => r.key === 'wood')!;
    expect(foodOn.buy).toBeLessThanOrEqual(foodOff.buy);
    expect(foodOn.sell).toBeGreaterThanOrEqual(foodOff.sell);
    expect(woodOn.buy).toBe(woodOff.buy);
    expect(seasonalQuoteMulAt(Date.UTC(2026, 8, 20), 'moontrail', 'fiber', 'sell')).toBe(1.08);
    expect(applySeasonalQuote(10, 1.08)).toBe(11);
  });
});
