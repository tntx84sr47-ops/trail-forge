/**
 * ITEMS W2-07 stage 6 — packet step 5: processing chains. A wandering trader pays coins that come from nowhere (a faucet), so a
 * recipe whose output a trader pays more for than its inputs cost at a village counter would be a coin generator:
 * buy at the counter → craft → sell to the trader → repeat. This guard checks EVERY recipe (inputs bought, or crafted from
 * bought inputs, recursively) against what a trader pays for a batch of 10 (every unit sold lowers the next price, E12b):
 *  - inputs at the cheapest counter: the maximum trader skill bonus, at the stock a new world has and at a deep flood
 *    (×20 the stall cap: villages build storage and fill it themselves, 2 h of idle play reach ×8.5);
 *  - output at a fresh trader, on its wish of the day, plain grade; separately at Legendary (mastery).
 * Findings, held as ceilings so a change that makes a loop bigger fails: no loop without mastery at a new world's stock;
 * at a deep flood arrows earn ≤ 2 coins per 10 (less than gathering); a master's Legendary gear earns ≤ 35 per 10 (waxed boots, 30), the
 * designed reward for mastery, throttled by the trader's saturation.
 * Then the same with real commands (buy fibre at the counter, craft cloth, `sellToTrader`), and the exchange NPC bids
 * (E07) stay under the counter price. UPDATE_RECEIPT=1 writes docs/econ/chains-receipt.json (value added per chain, one
 * carried trip between villages) for the owner; values there are findings, not asserted balance.
 */
import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { createGame } from '../shared/index.ts';
import { RECIPES } from '../shared/data.ts';
import { buyQuote, MAX_MARKET_BONUS, sellQuote, STOCK_ITEM, TRADE_KEYS, villageMarket, type TradeKey } from '../shared/market.ts';
import { traderPay } from '../shared/economy.ts';
import { resalePayAt, GRADE_VALUE } from '../shared/resale.ts';
import { npcPlan } from '../shared/orderbook.ts';
import { carryCapacity, WEIGHT_TABLE } from '../shared/weight.ts';
import type { GameState } from '../shared/types.ts';

const KEY_OF: Record<string, TradeKey> = Object.fromEntries(TRADE_KEYS.map((k) => [STOCK_ITEM[k], k]));

function fresh() {
  const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.1);
  return g;
}

/** Cheapest counter price of one unit anywhere at the maximum skill bonus; `flood` × the stall cap (0 = as the world has it). */
function floorUnit(s: GameState, flood = 0): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, k] of Object.entries(KEY_OF)) {
    let best = Infinity;
    for (const v of s.villages) {
      const m = villageMarket(s, v.id)!;
      const was = m.stock[k];
      if (flood) m.stock[k] = m.cap * flood;
      if (Math.floor(m.stock[k]) - m.reserve(k) >= 1) best = Math.min(best, buyQuote(m, k, 1, MAX_MARKET_BONUS));
      m.stock[k] = was;
    }
    out[id] = best;
  }
  return out;
}

/** Cheapest way to get one unit of `id` from counter goods: counter price or a recipe of counter goods (recursive). */
function costTable(unit: Record<string, number>): (id: string) => number {
  const memo: Record<string, number> = {};
  const busy = new Set<string>();
  const cost = (id: string): number => {
    if (memo[id] !== undefined) return memo[id]!;
    if (busy.has(id)) return Infinity;
    busy.add(id);
    let best = unit[id] ?? Infinity; // the counter, or a recipe, whichever is cheaper
    for (const r of RECIPES) {
      if (r.output !== id) continue;
      let c = 0;
      for (const [i, q] of Object.entries(r.cost as Record<string, number>)) c += cost(i) * q;
      best = Math.min(best, c / (r.qty ?? 1));
    }
    busy.delete(id);
    memo[id] = best;
    return best;
  };
  return cost;
}

/** What a fresh trader pays for 10 units: plain goods on the wish of the day, or gear of grade `g` at full condition. */
const ten = (id: string, g: number) => Math.max(traderPay(id, 10, 10), Array.from({ length: 10 }, (_, i) => resalePayAt({ id, g } as never, i)).reduce((a, b) => a + b, 0));
const LEGENDARY = GRADE_VALUE.length - 1;
/** Profit of the best counter → craft → trader loop, per 10 units, and where. */
function bestLoop(s: GameState, flood: number, g: number): { profit: number; recipe: string } {
  const cost = costTable(floorUnit(s, flood));
  let best = { profit: -Infinity, recipe: '' };
  for (const r of RECIPES) {
    const c = cost(r.output);
    if (!Number.isFinite(c)) continue;
    const p = ten(r.output, g) - 10 * c;
    if (p > best.profit) best = { profit: Math.round(p * 10) / 10, recipe: r.id };
  }
  return best;
}

describe('W2-07 s6: no counter → craft → trader coin loop', () => {
  it('a new world, no mastery: no recipe of counter goods pays a trader more than its inputs (batch of 10)', () => {
    const s = fresh().state;
    const cost = costTable(floorUnit(s));
    let checked = 0;
    const loops: string[] = [];
    for (const r of RECIPES) {
      const c = cost(r.output);
      if (!Number.isFinite(c)) continue; // needs something no counter sells (ore, quest items): gathered, not bought
      checked++;
      if (ten(r.output, 0) > 10 * c) loops.push(`${r.id}: inputs ${(10 * c).toFixed(1)} → trader ${ten(r.output, 0)}`);
    }
    expect(checked).toBeGreaterThan(30);
    expect(loops).toEqual([]);
  });

  it('ceilings: deep flood without mastery ≤ 2 coins per 10; a master\'s Legendary ≤ 35 per 10 (the reward for mastery)', () => {
    const s = fresh().state;
    expect(bestLoop(s, 20, 0).profit).toBeLessThanOrEqual(2);
    expect(bestLoop(s, 0, LEGENDARY).profit).toBeLessThanOrEqual(0);
    expect(bestLoop(s, 20, LEGENDARY).profit).toBeLessThanOrEqual(35);
  });

  it('raw counter goods themselves: buying at the counter and selling to a trader never pays (E12 floor)', () => {
    const s = fresh().state;
    for (const flood of [0, 20]) for (const [id, c] of Object.entries(floorUnit(s, flood))) if (Number.isFinite(c)) expect(traderPay(id, 1, 1), `${id} ×${flood}`).toBeLessThan(c);
  });

  it('real commands: fibre bought at the counter → cloth → sold to a wandering trader loses coins', () => {
    const g = fresh();
    const s = g.state;
    const trader = s.npcs.find((n) => n.role === 'trader');
    expect(trader, 'a wandering trader in the new world').toBeTruthy();
    const v = s.villages.find((o) => o.id === 'lakeside')!;
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    s.inventory = s.inventory.filter((r) => r.id !== 'fiber' && r.id !== 'cloth');
    s.coins = 500;
    const c0 = s.coins;
    g.command({ type: 'villageTrade', villageId: v.id, side: 'buy', key: 'fiber', amount: 4, txId: 'c1' } as never);
    expect(s.inventory.some((r) => r.id === 'fiber' && r.qty === 4)).toBe(true);
    g.command({ type: 'craftQueue', recipeId: 'craft_cloth', qty: 1 } as never);
    for (let i = 0; i < 40 && !s.inventory.some((r) => r.id === 'cloth'); i++) g.tick(0.25);
    expect(s.inventory.some((r) => r.id === 'cloth')).toBe(true);
    s.player.position.x = trader!.x;
    s.player.position.z = trader!.z;
    g.command({ type: 'sellToTrader', item: 'cloth', qty: 1 } as never);
    expect(s.inventory.some((r) => r.id === 'cloth')).toBe(false); // the trader took it
    expect(s.coins - c0).toBeLessThan(0);
  });

  it('exchange NPC bids (E07) stay under what the same village counter charges: no counter → exchange loop', () => {
    const s = fresh().state;
    for (const v of s.villages)
      for (const item of ['wood', 'stone'] as const) {
        const p = npcPlan(s, v.id, item);
        if (!p) continue;
        const m = villageMarket(s, v.id)!;
        expect(p.bid, `${v.id} ${item}`).toBeLessThan(buyQuote(m, item, 1, MAX_MARKET_BONUS));
      }
  });

  it('receipt for the owner: value added per chain and one carried trip between villages (UPDATE_RECEIPT=1 writes it)', () => {
    const s = fresh().state;
    const unit = floorUnit(s);
    const cost = costTable(unit);
    // value per chain: what crafting does to the counter value of the inputs, for the goods a village buys back (tools)
    const chains = RECIPES.filter((r) => Number.isFinite(cost(r.output)))
      .map((r) => ({ recipe: r.id, out: r.output, inputs10: Math.round(cost(r.output) * 100) / 10, trader10: ten(r.output, 0), legendary10: ten(r.output, LEGENDARY), share: Math.round((ten(r.output, 0) / (10 * cost(r.output))) * 100) / 100 }))
      .sort((a, b) => b.share - a.share);
    // one carried trip: buy the cheapest-to-carry raw good at one village, sell it at another (a full bag at level 1)
    const capKg = carryCapacity(1);
    let best = { from: '', to: '', key: '', n: 0, profit: -Infinity, dist: 0 };
    for (const a of s.villages)
      for (const b of s.villages) {
        if (a.id === b.id) continue;
        const ma = villageMarket(s, a.id)!;
        const mb = villageMarket(s, b.id)!;
        for (const k of ['wood', 'stone', 'fiber', 'food', 'hide'] as const) {
          const kg = WEIGHT_TABLE[STOCK_ITEM[k]] ?? 1;
          const n = Math.max(0, Math.min(Math.floor(capKg / kg), Math.floor(ma.stock[k]) - ma.reserve(k), Math.floor(mb.cap - mb.stock[k])));
          if (n < 1) continue;
          const profit = sellQuote(mb, k, n) - buyQuote(ma, k, n);
          if (profit > best.profit) best = { from: a.id, to: b.id, key: k, n, profit, dist: Math.round(Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z)) };
        }
      }
    expect(chains.length).toBeGreaterThan(30);
    expect(chains[0]!.share).toBeLessThanOrEqual(1);
    if (process.env.UPDATE_RECEIPT === '1') {
      // villages fill their own growing storage: what 5 wood fetch at each village after 0 / 30 / 60 / 120 min of idle play
      const g = fresh();
      const timeline: unknown[] = [];
      for (const min of [0, 30, 60, 120]) {
        if (min) for (let i = 0; i < 30 * 60; i++) g.tick(1);
        timeline.push({ min, villages: g.state.villages.map((v) => ({ id: v.id, stall: v.stockCap, wood: Math.round(v.stock.wood), sell5wood: sellQuote(villageMarket(g.state, v.id)!, 'wood', 5), treasury: Math.round(v.stock.coins) })) });
      }
      const loops = { newWorld: bestLoop(s, 0, 0), deepFlood: bestLoop(s, 20, 0), masterNewWorld: bestLoop(s, 0, LEGENDARY), masterFlood: bestLoop(s, 20, LEGENDARY) };
      writeFileSync('docs/econ/chains-receipt.json', JSON.stringify({ seed: 42, world: 'v2 moontrail', counterFloor: unit, loopsPer10: loops, carryKgLevel1: capKg, bestTrip: best, woodTimeline: timeline, chains }, null, 1) + '\n');
    }
  });
});
