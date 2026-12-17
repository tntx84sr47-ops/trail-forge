import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { dirOf, faceZ, rowY, slateKey, slateSpots, SLATE, TREND_MARK } from '../client/src/world/price-slate-model.ts';
import { TRADE_KEYS } from '../shared/market.ts';

const stock = (o: Record<string, number> = {}) => ({ wood: 40, stone: 30, fiber: 25, food: 50, hide: 18, tools: 8, goods: 12, coins: 500, ...o });
const vil = (id: string, x: number, types: string[], st = stock()) => ({ id, name: id, center: { x, z: 0 }, radius: 20, stock: st, stockCap: {}, buildings: types.map((type, i) => ({ id: `${id}-${type}`, type, x: x + i * 8, z: 0, rot: 0 })) });

describe('GFX-34 the market price slate', () => {
  it('a slate per village with a market; scarce goods read dear (up), plentiful cheap (down), stock at the long-run 40 steady', () => {
    const st = { villages: [vil('meadow', 0, ['hearth', 'market'], stock({ wood: 5, stone: 300, fiber: 40 })), vil('camp2', 500, ['house', 'hearth', 'warehouse']), vil('hut', 900, ['house'])] } as unknown as GameState;
    const s = slateSpots(st);
    expect(s.map((x) => [x.v, x.id])).toEqual([['meadow', 'meadow-market'], ['camp2', 'camp2-warehouse']]); // no market yet → the warehouse; nothing to stand by → none
    const by = Object.fromEntries(s[0].rows.map((r) => [r.key, r.dir]));
    expect(by.wood).toBe(1);
    expect(by.stone).toBe(-1);
    expect(by.fiber).toBe(0);
    expect(s[0].rows.length).toBe(TRADE_KEYS.length); // every trade good has a sample look
    expect(slateSpots(st, { x: 900, z: 0, r: 10 })).toEqual([]);
  });

  it('the mark threshold and the panel geometry', () => {
    expect([dirOf(TREND_MARK + 0.01), dirOf(-TREND_MARK - 0.01), dirOf(0.1), dirOf(-0.1)]).toEqual([1, -1, 0, 0]);
    const ys = TRADE_KEYS.map((_, k) => rowY(k, TRADE_KEYS.length));
    expect(ys[0]).toBeLessThan(SLATE.h);
    expect(ys[ys.length - 1]).toBeGreaterThan(0.15); // above the bottom rail
    for (let k = 1; k < ys.length; k++) expect(ys[k]).toBeLessThan(ys[k - 1]);
    expect(faceZ(0)).toBeCloseTo(SLATE.foot);
    expect(faceZ(SLATE.h)).toBeCloseTo(SLATE.top);
  });

  it('the key follows the directions only', () => {
    const k = (o: Record<string, number>) => slateKey(slateSpots({ villages: [vil('m', 0, ['market'], stock(o))] } as unknown as GameState));
    expect(k({ wood: 40 })).toBe(k({ wood: 41 }));
    expect(k({ wood: 40 })).not.toBe(k({ wood: 5 }));
  });
});
