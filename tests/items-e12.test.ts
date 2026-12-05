/**
 * ITEMS E12 — economic soak gate + the two trader loops it found.
 *  1. Selling to a wandering trader one unit at a time paid max(1, round(...)) per sale: 10 planks singly = 10 coins, in one
 *     batch = 5. Now the batch value is floored: splitting never pays more, sales worth < 1 coin are refused (goods kept).
 *  2. A village flooded with wood sold 10 for 8 coins; a trader paid 9 (13 on its wish day). The counter now never sells
 *     below the trader's wish price + 1.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { traderPay, traderPayAt, traderQuote, traderSat, traderPriceMul, TRADER_HALF_UNITS, TRADER_RECOVER_SEC } from '../shared/economy.ts';
import { ensureMarket } from '../shared/market.ts';
import { serializeState, deserializeSave } from '../shared/save.ts';
import { buyQuote, villageMarket, MAX_MARKET_BONUS, TRADE_KEYS, STOCK_ITEM } from '../shared/market.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import economyJson from '../data/economy.json';
import { soakEconomy, SCENARIOS } from '../scripts/soak-economy-core.ts';

const room = () => {
  const r = new RoomSim({ seed: 1 });
  r.join('p1', { profile: 'adult', char: 'hero' } as never);
  return r;
};

describe('E12 trader pay', () => {
  it('selling in parts at the same moment never pays more than the whole batch (every priced item, any saturation, any wish share)', () => {
    for (const id of Object.keys(economyJson.baseValue))
      for (const s0 of [0, 7.5, 60, 300])
        for (let n = 1; n <= 40; n += 3)
          for (const b of [0, Math.min(n, 3), n]) {
            const whole = traderPayAt(id, n, b, s0);
            let parts = 0;
            for (let i = 0; i < n; i++) parts += traderPayAt(id, 1, i < b ? 1 : 0, s0 + i);
            expect(parts, `${id} ${n} wish ${b} s ${s0}`).toBeLessThanOrEqual(whole);
            expect(whole).toBeGreaterThanOrEqual(0);
          }
  });

  it('a sale worth less than one coin is refused and keeps the goods; the batch is paid', () => {
    const r = room();
    const s = r.game.state;
    const t = s.npcs.find((n) => n.role === 'trader')!;
    r.place('p1', t.x, t.z);
    addItem(s.inventory, 'plank' as never, 10);
    const c0 = s.coins;
    for (let i = 0; i < 5; i++) r.command('p1', { type: 'sellToTrader', item: 'plank', qty: 1 } as never);
    expect(s.coins).toBe(c0);
    expect(itemQty(s.inventory, 'plank' as never)).toBe(10);
    r.command('p1', { type: 'sellToTrader', item: 'plank', qty: 10 } as never);
    expect(s.coins - c0).toBe(traderPay('plank', 10));
    expect(s.coins - c0).toBeGreaterThan(0);
    expect(itemQty(s.inventory, 'plank' as never)).toBe(0);
  });
});

describe('E12b online trader price (owner: moves with every unit sold, recovers gradually)', () => {
  const at = (r: RoomSim, i = 0) => {
    const t = r.game.state.npcs.filter((n) => n.role === 'trader')[i]!;
    r.place('p1', t.x, t.z);
  };
  const sell = (r: RoomSim, item: string, qty: number) => {
    const s = r.game.state;
    addItem(s.inventory, item as never, qty);
    const c0 = s.coins;
    r.command('p1', { type: 'sellToTrader', item, qty } as never);
    return s.coins - c0;
  };

  it('the price drops at once with the units sold and the next batch pays less', () => {
    const r = room();
    at(r);
    const s = r.game.state;
    s.simTime = 5000;
    const fresh = traderQuote(s, 'stone', 30);
    const first = sell(r, 'stone', 30);
    expect(first).toBe(fresh);
    expect(traderSat(s, 'stone')).toBeCloseTo(30, 6);
    const second = sell(r, 'stone', 30);
    expect(second).toBeLessThan(first);
    expect(traderPriceMul(s, 'stone')).toBeCloseTo(1 / (1 + 60 / TRADER_HALF_UNITS), 6);
    // another item is not affected
    expect(traderQuote(s, 'hide', 10)).toBe(traderPay('hide', 10));
  });

  it('recovers continuously with play time, not in daily steps', () => {
    const r = room();
    at(r);
    const s = r.game.state;
    s.simTime = 1000;
    sell(r, 'stone', 120);
    const m0 = traderPriceMul(s, 'stone');
    const seen: number[] = [];
    for (let k = 1; k <= 6; k++) {
      s.simTime = 1000 + (k * TRADER_RECOVER_SEC) / 2;
      seen.push(traderPriceMul(s, 'stone'));
    }
    expect(seen[0]!).toBeGreaterThan(m0);
    for (let k = 1; k < seen.length; k++) expect(seen[k]!).toBeGreaterThan(seen[k - 1]!);
    expect(seen.at(-1)!).toBeGreaterThan(0.9);
    s.simTime = 1000 + TRADER_RECOVER_SEC * 20;
    expect(traderQuote(s, 'stone', 30)).toBe(traderPay('stone', 30));
  });

  it('all traders are one market: walking to the next trader does not reset the price', () => {
    const r = room();
    const s = r.game.state;
    if (s.npcs.filter((n) => n.role === 'trader').length < 2) return;
    at(r, 0);
    sell(r, 'stone', 60);
    at(r, 1);
    expect(traderQuote(s, 'stone', 10)).toBeLessThan(traderPay('stone', 10));
  });

  it('selling the same goods in parts at one moment pays no more than one batch (real commands)', () => {
    const a = room();
    const b = room();
    at(a);
    at(b);
    const whole = sell(a, 'stone', 40);
    let parts = 0;
    for (let i = 0; i < 8; i++) parts += sell(b, 'stone', 5);
    expect(parts).toBeLessThanOrEqual(whole);
  });

  it('saturation is saved with the world and survives a market rebuild', () => {
    const r = room();
    at(r);
    const s = r.game.state;
    sell(r, 'stone', 50);
    const before = traderSat(s, 'stone');
    (s.market as { seq: unknown }).seq = 'broken'; // forces ensureMarket to rebuild
    ensureMarket(s);
    expect(traderSat(s, 'stone')).toBeCloseTo(before, 6);
    const blob = deserializeSave(serializeState(s)) as { state?: { market?: { trader?: Record<string, { s: number }> } } } | null;
    expect(blob?.state?.market?.trader?.stone?.s).toBeCloseTo(50, 6);
  });
});

describe('E12 counter floor', () => {
  it('no village sells any key below what a trader pays on its wish day, at any stock, with the best relation', () => {
    const s = room().game.state;
    for (const v of s.villages) {
      const m = villageMarket(s, v.id)!;
      for (const k of TRADE_KEYS) {
        const keep = m.stock[k];
        for (let st = 10; st <= m.cap; st += 7) {
          m.stock[k] = st;
          for (const n of [1, 5, 10]) expect(buyQuote(m, k, n, MAX_MARKET_BONUS), `${v.id} ${k} ${st} ${n}`).toBeGreaterThan(traderPay(STOCK_ITEM[k], n, n));
        }
        m.stock[k] = keep;
      }
    }
  });
});

describe('E12 economic soak (short gate; the long run is scripts/soak-economy.mjs)', () => {
  it('every scenario, 12 sim hours: no invariant breaks, no zero-input coin loop, coins appear only at the trader', async () => {
    for (const scenario of SCENARIOS) {
      const r = await soakEconomy({ seed: 3, scenario, hours: 12 });
      expect(r.violations, `${scenario}: ${r.firstViolation}`).toBe(0);
      expect(r.arbitrage, scenario).toBe(0);
      // the counter, exchange, jobs and work orders move coins; only the trader creates them (quests are not simulated) —
      // raw goods (sellToTrader) and, since I7a, graded items (sellUid)
      expect(r.net.coins, scenario).toBe(r.sources.trader + r.sources.resale);
      expect(Number.isFinite(r.cpi.end) && r.cpi.end > 0, scenario).toBe(true);
      expect(r.treasury.min, scenario).toBeGreaterThanOrEqual(0);
    }
  }, 120_000);
});
