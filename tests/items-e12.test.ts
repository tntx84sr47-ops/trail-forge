/**
 * ITEMS E12 — economic soak gate + the two trader loops it found.
 *  1. Selling to a wandering trader one unit at a time paid max(1, round(...)) per sale: 10 planks singly = 10 coins, in one
 *     batch = 5. Now the batch value is floored: splitting never pays more, sales worth < 1 coin are refused (goods kept).
 *  2. A village flooded with wood sold 10 for 8 coins; a trader paid 9 (13 on its wish day). The counter now never sells
 *     below the trader's wish price + 1.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { traderPay } from '../shared/economy.ts';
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
  it('selling in parts never pays more than the whole batch (every priced item, 1..40 units, any wish share)', () => {
    for (const id of Object.keys(economyJson.baseValue))
      for (let n = 1; n <= 40; n++)
        for (const b of [0, Math.min(n, 3), n]) {
          const whole = traderPay(id, n, b);
          let parts = 0;
          for (let i = 0; i < n; i++) parts += traderPay(id, 1, i < b ? 1 : 0);
          expect(parts, `${id} ${n} wish ${b}`).toBeLessThanOrEqual(whole);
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
      // the counter, exchange, jobs and work orders move coins; only the trader creates them (quests are not simulated)
      expect(r.net.coins, scenario).toBe(r.sources.trader);
      expect(Number.isFinite(r.cpi.end) && r.cpi.end > 0, scenario).toBe(true);
      expect(r.treasury.min, scenario).toBeGreaterThanOrEqual(0);
    }
  }, 120_000);
});
