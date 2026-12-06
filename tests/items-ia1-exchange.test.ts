/**
 * ITEMS I-A1 (owner: "the exchange must be usable from the first minute"). Before, an early world's book had no asks (villages
 * sell only surplus above their target stock, and they joined the book only after a first player order), so a buyer saw
 * "No liquidity". Now each hub has a caravan that quotes from the first world tick (villages still join on first use): a limited load at a premium and
 * funded bids at a discount, refilled every few minutes (never infinite), never better than the village's own quotes, and
 * every unit / coin it brings is an explicit source in the ledger.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { BOOK_ITEMS, CAR_PREFIX, CARAVAN, ensureBook, exchangeHubs, exchangeView, npcPlan, NPC_PERIOD, NPC_PREFIX, tickBook } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';

function room(seed = 12): RoomSim {
  const r = new RoomSim({ seed });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === exchangeHubs(s)[0])!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 50_000;
  addItem(s.inventory, 'wood' as never, 300);
  return r;
}
const hub = (s: GameState) => exchangeHubs(s)[0]!;
/** Only the book clock (village production / consumption is not part of these checks). */
const book = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += NPC_PERIOD) {
    s.simTime += NPC_PERIOD;
    tickBook(s, { events: [] });
  }
};
let n = 0;
const ioc = (r: RoomSim, side: 'buy' | 'sell', item: string, qty: number, price: number) =>
  r.command('dad', { type: 'orderPlace', villageId: hub(r.game.state), side, item, qty, price, ioc: true, txId: `a${n++}` } as never);
const car = (s: GameState, v: string, item: string, side: 'buy' | 'sell') => ensureBook(s).orders.filter((o) => o.pid === CAR_PREFIX + v && o.item === item && o.side === side);

describe('I-A1 exchange usable from minute one', () => {
  it('a fresh world: after its first minute every hub has asks AND bids for wood, stone and ingot — a buyer gets a fill', () => {
    const r = room();
    const s = r.game.state;
    for (let i = 0; i < 60 * 20; i++) r.advance(0.05); // the first real minute, nobody touched the exchange
    for (const v of exchangeHubs(s)) {
      for (const item of BOOK_ITEMS) {
        const d = exchangeView(s, s.activeId, v, item).depth;
        expect(d.asks.length, `${v} ${item} asks`).toBeGreaterThan(0);
        expect(d.bids.length, `${v} ${item} bids`).toBeGreaterThan(0);
      }
    }
    const q = exchangeView(s, s.activeId, hub(s), 'wood', { side: 'buy', qty: 5 }).quote!;
    expect(q.noLiquidity).toBe(false);
    expect(q.filled).toBe(5);
    const before = itemQty(s.inventory, 'stone' as never);
    expect(ioc(r, 'buy', 'stone', 3, 200)).toMatchObject({ ok: true });
    const box = ensureBook(s).box[s.activeId]?.[hub(s)]?.stone ?? 0;
    expect(box + itemQty(s.inventory, 'stone' as never) - before).toBe(3);
  });

  it('never infinite: buying the caravan out empties it; the UI gets "next caravan in N s"; the next one refills up to the cap', () => {
    const r = room();
    const s = r.game.state;
    book(s, NPC_PERIOD);
    const v = hub(s);
    const vil = s.villages.find((x) => x.id === v)!;
    (vil.stock as unknown as Record<string, number>).ingot = 0;
    for (let k = 0; k < 10 && car(s, v, 'ingot', 'sell').length; k++) expect(ioc(r, 'buy', 'ingot', 50, 200)).toMatchObject({ ok: true });
    expect(car(s, v, 'ingot', 'sell').length).toBe(0);
    expect(ensureBook(s).car![v]!.goods.ingot ?? 0).toBe(0);
    const view = exchangeView(s, s.activeId, v, 'ingot');
    expect(view.noLiquidity.buy).toBe(true); // ingot: only the caravan sells it
    expect(view.restock.inSec).toBeGreaterThan(0);
    expect(view.restock.inSec).toBeLessThanOrEqual(CARAVAN.every);
    book(s, CARAVAN.every + NPC_PERIOD);
    const held = (ensureBook(s).car![v]!.goods.ingot ?? 0) + car(s, v, 'ingot', 'sell').reduce((a, o) => a + o.qty, 0);
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThanOrEqual(CARAVAN.cap.ingot);
    book(s, CARAVAN.every * 20); // a long idle world never piles up more than the cap (arrivals alone)
    for (const item of BOOK_ITEMS) {
      const h = (ensureBook(s).car![v]!.goods[item] ?? 0) + car(s, v, item, 'sell').reduce((a, o) => a + o.qty, 0);
      expect(h, item).toBeLessThanOrEqual(CARAVAN.cap[item]);
    }
  });

  it('never better than the village: caravan ask ≥ village ask, caravan bid ≤ village bid (no loop between them)', () => {
    const r = room();
    const s = r.game.state;
    for (const v of exchangeHubs(s)) {
      const vil = s.villages.find((x) => x.id === v)!;
      vil.stock.wood = Math.floor(vil.stockCap * 0.9);
      vil.stock.stone = Math.floor(vil.stockCap * 0.1);
    }
    book(s, NPC_PERIOD * 3);
    for (const v of exchangeHubs(s)) {
      for (const item of ['wood', 'stone'] as const) {
        const pl = npcPlan(s, v, item)!;
        for (const o of car(s, v, item, 'sell')) expect(o.price, `${v} ${item} ask`).toBeGreaterThanOrEqual(pl.ask);
        for (const o of car(s, v, item, 'buy')) expect(o.price, `${v} ${item} bid`).toBeLessThanOrEqual(pl.bid);
      }
      // the caravan never traded with its own village
      expect(ensureBook(s).fills.filter((f) => (f.buyer === CAR_PREFIX + v && f.seller === NPC_PREFIX + v) || (f.seller === CAR_PREFIX + v && f.buyer === NPC_PREFIX + v))).toEqual([]);
    }
  });

  it('conservation: an hour of caravans and player trades — what caravans brought is the only change; invariants hold', () => {
    const r = room();
    const s = r.game.state;
    book(s, NPC_PERIOD);
    const L0 = ledger(s);
    for (let i = 0; i < 12; i++) {
      ioc(r, 'buy', 'wood', 7, 200);
      ioc(r, 'sell', 'wood', 5, 1);
      ioc(r, 'buy', 'ingot', 2, 200);
      book(s, CARAVAN.every);
    }
    const mine = ensureBook(s).fills.filter((f) => f.buyer === s.activeId || f.seller === s.activeId);
    expect(mine.filter((f) => f.buyer === s.activeId).length).toBeGreaterThan(5); // real buys and sells happened
    expect(mine.filter((f) => f.seller === s.activeId).length).toBeGreaterThan(5);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
    for (const c of Object.values(ensureBook(s).car!)) expect(c.coins).toBeGreaterThanOrEqual(0);
  });

  it('caravans and their pools survive save / load', () => {
    const r = room();
    const s = r.game.state;
    book(s, NPC_PERIOD);
    const r2 = new RoomSim({ seed: 12, save: r.save() });
    r2.join('dad', { profile: 'adult', char: 'hero' });
    expect(ensureBook(r2.game.state).car).toEqual(ensureBook(s).car);
    expect(ensureBook(r2.game.state).carMint).toEqual(ensureBook(s).carMint);
    expect(ledgerDiff(ledger(s), ledger(r2.game.state))).toEqual([]);
  });

  it('selling works from minute one, but the caravan never takes more than twice its cap', () => {
    const r = room();
    const s = r.game.state;
    addItem(s.inventory, 'stone' as never, 900);
    book(s, NPC_PERIOD);
    const v = hub(s);
    const coins0 = s.coins;
    expect(ioc(r, 'sell', 'stone', 5, 1)).toMatchObject({ ok: true });
    expect(s.coins).toBeGreaterThan(coins0); // somebody bought
    for (let i = 0; i < 40; i++) {
      ioc(r, 'sell', 'stone', 30, 1);
      book(s, NPC_PERIOD);
    }
    const held = (ensureBook(s).car![v]!.goods.stone ?? 0) + car(s, v, 'stone', 'sell').reduce((a, o) => a + o.qty, 0);
    expect(held).toBeLessThanOrEqual(2 * CARAVAN.cap.stone);
  });
});

