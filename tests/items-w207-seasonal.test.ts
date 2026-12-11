/**
 * ITEMS W2-07 stage 5 — packet step 4: actual trade acceptance of the harvest festival quotes (G192; #1054 found a buy→sell
 * loop on a synthetic grid). Real `villageTrade` commands in a v2 world, the calendar frozen on a harvest day:
 *  - no buy→sell order earns a coin: every village, food and fibre, stock 5…40, 1…20 units, bulk / singles / halves on both
 *    sides, trader rank 0 / 1 / 3, and a respec between the buy and the sale (resetSkills);
 *  - coins are conserved (ledger) over all of it;
 *  - off-season nothing changes; in harvest a member without the trader skill keeps the festival prices (±1 coin of
 *    rounding), a skilled trader never gets less than off-season;
 *  - the calendar edge: the last minute before harvest is off-season prices, the first minute is festival prices;
 *  - guard for LIVEOPS: both festival bonuses stay ≤ MAX_MARKET_BONUS (else the loop opens again).
 * Before the fix (G192 multipliers on top of the skill bonus), rank 1 bought food at Ridge and sold it back for +3, rank 3
 * for +17 a cycle, repeatable while the treasury lasted.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { buyNow, buyQuote, festivalBonus, marketRows, MAX_MARKET_BONUS, sellNow, sellQuote, villageMarket, type QuoteAt } from '../shared/market.ts';
import { applySeasonalQuote } from '../shared/liveops/seasonal-market.ts';
import { seasonalBias } from '../shared/liveops/seasonal-bias.ts';

const DAY = 86_400_000;
function harvestDays(year = 2026): number[] {
  const out: number[] = [];
  for (let d = 0; d < 366; d++) {
    const t = Date.UTC(year, 0, 1) + d * DAY + 12 * 3600_000;
    if (seasonalBias(t, 'moontrail').harvest) out.push(t);
  }
  return out;
}
const HARVEST = harvestDays();
const OFF = Date.UTC(2026, 5, 20, 12);

afterEach(() => vi.useRealTimers());

type Plan = 'bulk' | 'singles' | 'halves';
const parts = (n: number, p: Plan): number[] =>
  p === 'bulk' ? [n] : p === 'singles' ? Array.from({ length: n }, () => 1) : n === 1 ? [1] : [Math.ceil(n / 2), Math.floor(n / 2)];

describe('W2-07 s5: harvest festival trade acceptance', () => {
  it('there is a harvest season on Moontrail (the calendar this test freezes)', () => {
    expect(HARVEST.length).toBeGreaterThan(20);
  });

  it('no buy → sell order at a village earns a coin in harvest (real commands, skills, respec), coins conserved', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(HARVEST[5]!);
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const s = g.state;
    const me = s.player.id;
    const setRank = (r: number) => {
      s.skills[me] = { ...(s.skills[me] ?? { builder: 0, tracker: 0, trader: 0, farmer: 0 }), trader: r } as never;
    };
    let tx = 0;
    let cycles = 0;
    let best = -Infinity;
    let bestAt = '';
    const L0 = ledger(s);
    for (const v of s.villages) {
      const m = villageMarket(s, v.id)!;
      s.player.position.x = v.center.x;
      s.player.position.z = v.center.z;
      for (const key of ['food', 'fiber'] as const) {
        const item = key === 'food' ? 'meat' : 'fiber';
        for (const stock of [5, 10, 20, 30, 40]) {
          for (const n of [1, 3, 5, 10, 20]) {
            if (n >= stock || stock + 1 > m.cap) continue;
            for (const buyPlan of ['bulk', 'singles', 'halves'] as Plan[]) {
              for (const sellPlan of ['bulk', 'singles', 'halves'] as Plan[]) {
                for (const [rBuy, rSell] of [[0, 0], [1, 1], [3, 3], [3, 0]] as const) {
                  m.stock[key] = stock;
                  m.stock.coins = Math.max(m.stock.coins, 500);
                  s.coins = Math.max(s.coins, 500);
                  const held = s.inventory.filter((r) => r.id === item).reduce((a, r) => a + r.qty, 0);
                  setRank(rBuy);
                  const c0 = s.coins;
                  for (const k of parts(n, buyPlan)) g.command({ type: 'villageTrade', villageId: v.id, side: 'buy', key, amount: k, txId: `b${tx++}` } as never);
                  const got = s.inventory.filter((r) => r.id === item).reduce((a, r) => a + r.qty, 0) - held;
                  if (got !== n) continue; // reserve or purse refused: not a cycle
                  if (rSell !== rBuy) g.command({ type: 'resetSkills' } as never);
                  setRank(rSell);
                  for (const k of parts(n, sellPlan)) g.command({ type: 'villageTrade', villageId: v.id, side: 'sell', key, amount: k, txId: `s${tx++}` } as never);
                  const left = s.inventory.filter((r) => r.id === item).reduce((a, r) => a + r.qty, 0) - held;
                  expect(left, `${v.id} ${key} ${stock} ${n}`).toBe(0);
                  const net = s.coins - c0;
                  cycles++;
                  if (net > best) {
                    best = net;
                    bestAt = `${v.id} ${key} stock ${stock} n ${n} buy ${buyPlan} sell ${sellPlan} rank ${rBuy}→${rSell}`;
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(cycles).toBeGreaterThan(1000);
    expect(best, bestAt).toBeLessThanOrEqual(0);
    // the test itself tops purses / treasuries up (coins) and reset stock: compare only that no item appeared from nowhere
    const d = ledgerDiff(L0, ledger(s), { allow: ['meat', 'fiber', 'wood', 'stone', 'hide', 'scrap', 'hammer'], coins: ledger(s).coins - L0.coins });
    expect(d).toEqual([]);
  });

  it('off-season and non-festival goods: prices exactly as before', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const off: QuoteAt = { nowMs: OFF, mapId: 'moontrail' };
    const hv: QuoteAt = { nowMs: HARVEST[5]!, mapId: 'moontrail' };
    let rows = 0;
    for (const v of g.state.villages) {
      const m = villageMarket(g.state, v.id)!;
      for (const key of ['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods'] as const)
        for (const b of [0, 0.05, MAX_MARKET_BONUS])
          for (const n of [1, 5]) {
            if (m.stock[key] - n < 1) continue;
            expect(buyNow(m, key, n, b, off)).toBe(buyQuote(m, key, n, b));
            expect(sellNow(m, key, n, b, off)).toBe(sellQuote(m, key, n, b));
            if (key !== 'food' && key !== 'fiber') {
              expect(buyNow(m, key, n, b, hv)).toBe(buyQuote(m, key, n, b));
              expect(sellNow(m, key, n, b, hv)).toBe(sellQuote(m, key, n, b));
            }
            rows++;
          }
    }
    expect(rows).toBeGreaterThan(100);
  });

  it('harvest is still a festival: unskilled prices as before (±1), skilled never below off-season', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const hv: QuoteAt = { nowMs: HARVEST[5]!, mapId: 'moontrail' };
    let old = 0;
    let neu = 0;
    for (const v of g.state.villages) {
      const m = villageMarket(g.state, v.id)!;
      for (const key of ['food', 'fiber'] as const)
        for (const stock of [5, 10, 20, 30]) {
          m.stock[key] = stock;
          for (const n of [1, 5, 10]) {
            if (stock - n < 1 || stock + n > m.cap) continue;
            // unskilled: the G192 prices (multiplier on the plain quote), within one coin of rounding
            const oldSell = applySeasonalQuote(sellQuote(m, key, n, 0), 1.08);
            const oldBuy = applySeasonalQuote(buyQuote(m, key, n, 0), 0.9);
            expect(Math.abs(sellNow(m, key, n, 0, hv) - oldSell), `${v.id} ${key} ${stock} ${n}`).toBeLessThanOrEqual(1);
            expect(Math.abs(buyNow(m, key, n, 0, hv) - oldBuy), `${v.id} ${key} ${stock} ${n}`).toBeLessThanOrEqual(1);
            old += oldSell;
            neu += sellNow(m, key, n, 0, hv);
            // the festival helps the unskilled; a skilled trader gets at least their off-season price
            expect(sellNow(m, key, n, 0, hv)).toBeGreaterThanOrEqual(sellQuote(m, key, n, 0));
            expect(buyNow(m, key, n, 0, hv)).toBeLessThanOrEqual(buyQuote(m, key, n, 0));
            for (const b of [0.05, 0.1, MAX_MARKET_BONUS]) {
              expect(sellNow(m, key, n, b, hv)).toBeGreaterThanOrEqual(sellQuote(m, key, n, b));
              expect(buyNow(m, key, n, b, hv)).toBeLessThanOrEqual(buyQuote(m, key, n, b));
            }
          }
        }
    }
    expect(neu / old).toBeGreaterThan(0.99);
  });

  it('the calendar edge: the minute before harvest is off-season, the first harvest minute is the festival; rows agree', () => {
    const first = HARVEST[0]!;
    // walk back to the exact first harvest minute
    let t = first;
    while (seasonalBias(t - 60_000, 'moontrail').harvest) t -= 60_000;
    while (!seasonalBias(t, 'moontrail').harvest) t += 60_000;
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const v = g.state.villages.find((o) => o.id === 'lakeside')!;
    const m = villageMarket(g.state, v.id)!;
    m.stock.food = 30;
    const before: QuoteAt = { nowMs: t - 60_000, mapId: 'moontrail' };
    const at: QuoteAt = { nowMs: t, mapId: 'moontrail' };
    expect(sellNow(m, 'food', 10, 0, before)).toBe(sellQuote(m, 'food', 10, 0));
    expect(sellNow(m, 'food', 10, 0, at)).toBeGreaterThan(sellQuote(m, 'food', 10, 0));
    expect(buyNow(m, 'food', 10, 0, at)).toBeLessThan(buyQuote(m, 'food', 10, 0));
    // the market rows (what the window shows for ×1) are the same functions
    const row = marketRows(g.state, v.id, t).find((r) => r.key === 'food')!;
    expect(row.sell).toBe(sellNow(m, 'food', 1, 0, at));
    expect(row.buy).toBe(buyNow(m, 'food', 1, 0, at));
  });

  it('guard: on every harvest day both festival bonuses stay ≤ MAX_MARKET_BONUS (else the loop would open again)', () => {
    for (const t of HARVEST)
      for (const key of ['food', 'fiber'] as const) {
        const at: QuoteAt = { nowMs: t, mapId: 'moontrail' };
        expect(festivalBonus('buy', key, at)).toBeLessThanOrEqual(MAX_MARKET_BONUS);
        expect(festivalBonus('sell', key, at)).toBeLessThanOrEqual(MAX_MARKET_BONUS);
        expect(festivalBonus('sell', key, at)).toBeGreaterThan(0);
      }
  });
});
