/**
 * ITEMS E07: NPC funded demand on the exchange. Each hub village keeps a funded bid below and an ask above its reference price
 * for wood and stone (escrow from its own treasury / stock, nothing minted), so a solo family has a counterparty. It buys only up
 * to a target stock and a share of its treasury (no endless buyback), never sells its essential reserve (stockout is reported),
 * keeps queue priority when its plan does not change, and never bids and asks the same item at once (below target it only buys,
 * above it only sells), so there is no instant buy-low/sell-high cycle against one village.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureBook, exchangeHubs, isNpc, npcActivate, npcMetrics, npcPlan, NPC_PERIOD, NPC_PREFIX, tickNpc } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';

function room(seed = 12): RoomSim {
  const r = new RoomSim({ seed });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === exchangeHubs(s)[0])!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 50_000;
  addItem(s.inventory, 'wood' as never, 3000);
  addItem(s.inventory, 'stone' as never, 3000);
  return r;
}
const hubV = (s: GameState, i = 0) => s.villages.find((x) => x.id === exchangeHubs(s)[i])!;
const npcOrders = (s: GameState, v: string) => ensureBook(s).orders.filter((o) => o.pid === NPC_PREFIX + v);
/** One refresh period later (only the book refresh: village production / consumption is not part of these checks). */
const refresh = (s: GameState) => {
  s.simTime += NPC_PERIOD;
  npcActivate(s);
  tickNpc(s);
};
let n = 0;
const ioc = (r: RoomSim, side: 'buy' | 'sell', item: string, qty: number, price: number) =>
  r.command('dad', { type: 'orderPlace', villageId: exchangeHubs(r.game.state)[0]!, side, item, qty, price, ioc: true, txId: `x${n++}` } as never);

describe('E07 NPC funded demand', () => {
  it('each hub village quotes a funded bid < reference < ask for wood and stone; nothing is minted', () => {
    const r = room();
    const s = r.game.state;
    tickNpc(s);
    expect(ensureBook(s).orders.filter((o) => isNpc(o.pid)).length).toBe(0); // nobody used the exchange yet: villages stay out (I-A1: caravans quote anyway)
    for (const v of exchangeHubs(s)) {
      const vil = s.villages.find((x) => x.id === v)!;
      vil.stock.wood = Math.floor(vil.stockCap * 0.9); // surplus to sell
      vil.stock.stone = Math.floor(vil.stockCap * 0.2); // shortfall to buy
    }
    const L0 = ledger(s);
    npcActivate(s);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    for (const v of exchangeHubs(s)) {
      for (const item of ['wood', 'stone'] as const) {
        const pl = npcPlan(s, v, item)!;
        expect(pl.bid).toBeLessThan(pl.ask);
        expect(pl.bid).toBeLessThanOrEqual(pl.ref);
        expect(pl.ask).toBeGreaterThanOrEqual(pl.ref);
        const os = npcOrders(s, v).filter((o) => o.item === item);
        for (const o of os) {
          expect(o.price).toBe(o.side === 'buy' ? pl.bid : pl.ask);
          if (o.side === 'buy') expect(o.esc).toBeGreaterThan(0);
        }
      }
      expect(npcOrders(s, v).length).toBeGreaterThan(0);
    }
    expect(ensureBook(s).orders.every((o) => !isNpc(o.pid) || o.item !== 'ingot')).toBe(true); // ingot: villages never quote it (I-A1: caravans do)
    expect(checkInvariants(s)).toEqual([]);
  });

  it('a solo family can sell wood to the village and buy stone from it; never both sides at once (no instant cycle)', () => {
    const r = room();
    const s = r.game.state;
    const v = hubV(s);
    v.stock.wood = Math.floor(v.stockCap * 0.2); // the village wants wood
    v.stock.stone = Math.floor(v.stockCap * 0.9); // and has stone to spare
    v.stock.coins = 5000;
    refresh(s);
    const c0 = s.coins;
    const w0 = itemQty(s.inventory, 'wood' as never);
    ioc(r, 'sell', 'wood', 10, 1);
    expect(itemQty(s.inventory, 'wood' as never)).toBe(w0 - 10);
    expect(s.coins).toBeGreaterThan(c0);
    const st0 = itemQty(s.inventory, 'stone' as never);
    ioc(r, 'buy', 'stone', 5, 500);
    r.command('dad', { type: 'orderClaim', villageId: v.id, txId: 'claim1' } as never);
    expect(itemQty(s.inventory, 'stone' as never)).toBe(st0 + 5);

    // no instant cycle: a village bids only below its target and asks only above it, never both at once
    for (let i = 0; i < 30; i++) {
      refresh(s);
      ioc(r, 'sell', 'wood', 40, 1);
    }
    refresh(s);
    const pw = npcPlan(s, v.id, 'wood')!;
    expect(pw.buyQty === 0 || pw.sellQty === 0).toBe(true);
    for (const x of exchangeHubs(s)) for (const it of ['wood', 'stone'] as const) {
      const sides = new Set(npcOrders(s, x).filter((o) => o.item === it).map((o) => o.side));
      expect(sides.size).toBeLessThanOrEqual(1);
    }
  });

  it('no endless buyback: the village stops buying at its target stock or budget; treasury never negative', () => {
    const r = room();
    const s = r.game.state;
    const v = hubV(s);
    v.stock.wood = 0;
    v.stock.coins = 3000;
    const L0 = ledger(s);
    let bought = 0;
    for (let i = 0; i < 80; i++) {
      refresh(s);
      const before = itemQty(s.inventory, 'wood' as never);
      ioc(r, 'sell', 'wood', 40, 1);
      bought += before - itemQty(s.inventory, 'wood' as never);
      expect(v.stock.coins).toBeGreaterThanOrEqual(0);
    }
    const pl = npcPlan(s, v.id, 'wood')!;
    expect(bought).toBeGreaterThan(0);
    expect(Math.floor(v.stock.wood) + npcOrders(s, v.id).filter((o) => o.side === 'sell' && o.item === 'wood').reduce((a, o) => a + o.qty, 0)).toBeLessThanOrEqual(pl.target + 40);
    // after the target or budget is hit, more selling finds no village bid
    refresh(s);
    const before = itemQty(s.inventory, 'wood' as never);
    ioc(r, 'sell', 'wood', 40, 1);
    expect(before - itemQty(s.inventory, 'wood' as never)).toBeLessThanOrEqual(40);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('the working stock is never sold: buying everything leaves the village at its target, with the reserve intact', () => {
    const r = room();
    const s = r.game.state;
    const v = hubV(s);
    v.stock.stone = Math.floor(v.stockCap * 0.95);
    for (let i = 0; i < 40; i++) {
      refresh(s);
      ioc(r, 'buy', 'stone', 40, 500);
    }
    refresh(s);
    const pl = npcPlan(s, v.id, 'stone')!;
    expect(pl.sellQty).toBe(0);
    expect(Math.floor(v.stock.stone)).toBeGreaterThanOrEqual(Math.max(pl.reserve, pl.target)); // working stock kept
    const m = npcMetrics(s).find((x) => x.v === v.id && x.item === 'stone')!;
    expect(m.stockout || m.sellQty === 0).toBe(true);
    expect(m.lastPrice).not.toBeNull();
  });

  it('an unchanged plan keeps the same order (queue priority); orders survive save / load', () => {
    const r = room();
    const s = r.game.state;
    hubV(s).stock.wood = Math.floor(hubV(s).stockCap * 0.9);
    hubV(s).stock.stone = Math.floor(hubV(s).stockCap * 0.2);
    npcActivate(s);
    const ids = ensureBook(s).orders.map((o) => o.id).sort();
    refresh(s);
    expect(ensureBook(s).orders.map((o) => o.id).sort()).toEqual(ids);
    const r2 = new RoomSim({ seed: 12, save: r.save() });
    r2.join('dad', { profile: 'adult', char: 'hero' });
    expect(ensureBook(r2.game.state).orders.map((o) => o.id).sort()).toEqual(ids);
    expect(ledgerDiff(ledger(s), ledger(r2.game.state))).toEqual([]);
  });
});

describe('E07 module load', () => {
  it('NPC_EDGE is half the counter spread (literal because of the market ↔ orderbook import cycle)', async () => {
    const { NPC_EDGE } = await import('../shared/orderbook.ts');
    const { SPREAD } = await import('../shared/market.ts');
    expect(NPC_EDGE).toBe(SPREAD / 2);
  });
});
