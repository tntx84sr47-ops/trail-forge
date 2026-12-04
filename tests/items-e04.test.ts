/**
 * ITEMS E04: one coin catalog and counter-consistent barter. Before: the barter dialog valued goods on its own scale
 * (economy.json baseValue, flat per unit, +25 % tolerance) while the counter used catalog coin prices with a per-unit walk,
 * so "buy 1 tool at the counter → barter it for 12 stone → sell the stone at the counter" made +148 coins in seconds out of
 * the village treasury; an empty give side passed the check (goods for nothing, +2 relation); a unique (uid) item could be
 * "given" and kept. Now barter values are the counter's quotes, take ≤ give, only plain rows trade, and every item id has a
 * coin price (counter base / baseValue × 4 / recipe cost).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { ITEMS, RECIPES } from '../shared/data.ts';
import { applyTrade, BARTER_FAIR, FENCE, itemPrice, offerValue, sellableAmount } from '../shared/economy.ts';
import { basePrices } from '../shared/villages/catalog.ts';
import { buyQuote, sellQuote, SPREAD, TRADE_KEYS, villageMarket } from '../shared/market.ts';
import type { GameState } from '../shared/types.ts';
import type { VillageState } from '../shared/villages/types.ts';

function world(seed = 9): GameState {
  const r = new RoomSim({ seed });
  r.join('dad', { profile: 'adult', char: 'hero' });
  return r.game.state;
}
/** Most units of `b` the village accepts for `n` units of `a` (applyTrade is the dialog's own check). */
function maxTake(v: VillageState, a: string, n: number, b: string, rel: number): number {
  let best = 0;
  for (let q = 1; q <= 400; q++) {
    if (applyTrade(v, [{ id: a, qty: n }], { give: { [a]: n }, take: { [b]: q } }, rel).ok) best = q;
    else break;
  }
  return best;
}

describe('E04 catalog and barter', () => {
  it('every item id and recipe output has one finite coin price; wood is 4 in every table', () => {
    for (const id of Object.keys(ITEMS)) expect(Number.isFinite(itemPrice(id)) && itemPrice(id) > 0, id).toBe(true);
    for (const r of RECIPES) expect(Number.isFinite(itemPrice(r.output)), r.id).toBe(true);
    for (const [k, p] of Object.entries(basePrices())) expect(itemPrice(k)).toBe(p);
    expect(itemPrice('wood')).toBe(4);
  });

  it('no recipe without inputs or time; buying the inputs at the counter and bartering the output always loses', () => {
    for (const r of RECIPES) {
      expect(Object.values(r.cost).some((n) => (n ?? 0) > 0), r.id).toBe(true);
      expect((r.meta?.time ?? 0) > 0, r.id).toBe(true);
      if (r.meta?.place) continue; // buildings are placed, never sold
      const cost = Object.entries(r.cost).reduce((a, [k, n]) => a + itemPrice(k) * (n ?? 0) * (1 + SPREAD), 0);
      const out = itemPrice(r.output) * r.qty * FENCE * (1 - SPREAD);
      expect(out, r.id).toBeLessThanOrEqual(cost + 1e-9);
    }
  });

  it('barter values are the counter quotes (same curve, spread, walk) within rounding', () => {
    const s = world();
    for (const v of s.villages) {
      const m = villageMarket(s, v.id)!;
      for (const k of TRADE_KEYS) {
        for (const n of [1, 5, 20]) {
          expect(Math.abs(offerValue(v, k, n, 0, 'sell') - sellQuote(m, k, n))).toBeLessThan(1);
          if (n < m.stock[k]) expect(Math.abs(offerValue(v, k, n, 0, 'buy') - buyQuote(m, k, n))).toBeLessThan(1);
        }
      }
    }
  });

  it('counter → barter → counter never pays, any village, any pair, relation 0 or 100', () => {
    for (const seed of [9, 21]) {
      const s = world(seed);
      for (const v of s.villages) {
        const m = villageMarket(s, v.id)!;
        for (const rel of [0, 100]) {
          for (const a of TRADE_KEYS) for (const b of TRADE_KEYS) {
            if (a === b) continue;
            const n = Math.min(10, Math.floor(m.stock[a]) - 1);
            if (n < 1) continue;
            const q = maxTake(v, a, n, b, rel);
            if (q < 1) continue;
            const cost = buyQuote(m, a, n);
            const gain = sellQuote({ ...m, stock: { ...m.stock, [b]: m.stock[b] - q } }, b, q);
            expect(gain, `${v.id} rel ${rel} ${a}×${n} → ${b}×${q}`).toBeLessThanOrEqual(cost);
          }
        }
      }
    }
  });

  it('a barter cycle A → B → A ends with fewer A (relation 100)', () => {
    const s = world();
    for (const v of s.villages) {
      const n = 10;
      for (const [a, b] of [['wood', 'stone'], ['stone', 'food'], ['fiber', 'wood']] as const) {
        if (sellableAmount(v, b) < 2 || sellableAmount(v, a) < n) continue;
        const q = maxTake(v, a, n, b, 100);
        if (q < 1) continue;
        const back = maxTake(v, b, q, a, 100);
        expect(back, `${v.id} ${a}→${b}→${a}`).toBeLessThan(n);
      }
    }
  });

  it('empty, fractional, uid-only and taking-for-nothing offers are refused; a gift is fine', () => {
    const s = world();
    const v = s.villages[0]!;
    v.stock.wood = 40;
    expect(applyTrade(v, [], { give: {}, take: { wood: 3 } }, 100).ok).toBe(false); // used to pass: goods for nothing
    expect(applyTrade(v, [], { give: {}, take: {} }, 0).ok).toBe(false); // used to pass: +2 relation per confirm
    expect(applyTrade(v, [{ id: 'stone', qty: 5 }], { give: { stone: 0.5 }, take: {} }, 0).ok).toBe(false);
    expect(applyTrade(v, [{ id: 'stone', qty: 5 }], { give: { stone: 5 }, take: { wood: 0.5 } }, 0).ok).toBe(false);
    // a unique axe is not barter goods (takeItem only removes plain rows: it would be kept and paid for)
    const uidOnly = [{ id: 'axe', qty: 1, uid: 'i7', g: 2, dur: 30 }];
    expect(applyTrade(v, uidOnly, { give: { axe: 1 }, take: {} }, 0).ok).toBe(false);
    expect(applyTrade(v, [{ id: 'stone', qty: 5 }], { give: { stone: 5 }, take: {} }, 0).ok).toBe(true); // a gift
    expect(BARTER_FAIR).toBe(1);
  });
});
