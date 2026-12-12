/**
 * ITEMS IQ4a — the exchange goods come from a catalog (data/economy.json `book`), not a hard-coded wood / stone / ingot:
 *  - the catalog lists the 10 plain goods; every one is a real item; the caravan load / cap come from it;
 *  - after a minute every hub quotes asks AND bids for every catalog good (I-A1 covers that too) and a buyer gets a fill;
 *  - no buy → craft → sell loop against the caravan: for every recipe made only of exchange goods, buying the inputs at
 *    the caravan ask (fees included) costs at least what selling the output at the caravan bid pays — hour after hour;
 *  - fiber / hide also trade at the village counter: the caravan never quotes inside the counter's own prices;
 *  - conservation: everything the caravans hold is an explicit mint (carMint), nothing appears from nowhere.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { ITEMS } from '../shared/data.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import economyJson from '../data/economy.json';
import { BOOK_ITEMS, BOOK_RECIPES, CAR_PREFIX, CARAVAN, ensureBook, exchangeHubs, feeOn } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';

function room(seed = 31): RoomSim {
  const r = new RoomSim({ seed });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === exchangeHubs(s)[0])!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 50_000;
  return r;
}
const quotes = (s: GameState, v: string, item: string) => {
  const o = ensureBook(s).orders.filter((x) => x.pid === CAR_PREFIX + v && x.item === item);
  const asks = o.filter((x) => x.side === 'sell').map((x) => x.price);
  const bids = o.filter((x) => x.side === 'buy' && x.qty > 0).map((x) => x.price);
  return { ask: asks.length ? Math.min(...asks) : null, bid: bids.length ? Math.max(...bids) : null };
};

describe('IQ4a catalog-driven exchange goods', () => {
  it('catalog: 10 plain goods, all real items, caravan load / cap from data/economy.json', () => {
    const book = (economyJson as unknown as { book: Record<string, unknown> }).book;
    const ids = Object.keys(book).filter((k) => !k.startsWith('_'));
    expect([...BOOK_ITEMS]).toEqual(ids);
    expect(BOOK_ITEMS).toEqual(expect.arrayContaining(['wood', 'stone', 'ingot', 'plank', 'fiber', 'hide', 'leather', 'rope', 'cloth', 'charcoal']));
    for (const id of BOOK_ITEMS) {
      expect(ITEMS[id as keyof typeof ITEMS], id).toBeTruthy();
      const [load, cap] = book[id] as [number, number];
      expect(CARAVAN.load[id]).toBe(load);
      expect(CARAVAN.cap[id]).toBe(cap);
      expect(cap).toBeGreaterThanOrEqual(load);
    }
    // the old three goods keep their caravan purse per good (100 / 200)
    expect(CARAVAN.coins).toBe(100 * BOOK_ITEMS.length);
    expect(BOOK_RECIPES.map((r) => r.id).sort()).toEqual(expect.arrayContaining(['craft_plank', 'craft_rope', 'craft_leather', 'craft_charcoal', 'craft_cloth']));
  });

  it('every hub quotes every good; a buyer of plank gets a fill', () => {
    const r = room();
    const s = r.game.state;
    for (let i = 0; i < 60 * 20; i++) r.advance(0.05);
    for (const v of exchangeHubs(s)) for (const item of BOOK_ITEMS) {
      const q = quotes(s, v, item);
      expect(q.ask, `${v} ${item} ask`).not.toBeNull();
      expect(q.bid, `${v} ${item} bid`).not.toBeNull();
      expect(q.bid!, `${v} ${item}`).toBeLessThan(q.ask!);
    }
    const hub = exchangeHubs(s)[0]!;
    const before = itemQty(s.inventory, 'plank' as never);
    expect(r.command('dad', { type: 'orderPlace', villageId: hub, side: 'buy', item: 'plank', qty: 4, price: 500, ioc: true, txId: 'iq4a-1' } as never)).toMatchObject({ ok: true });
    const box = ensureBook(s).box[s.activeId]?.[hub]?.plank ?? 0;
    expect(box + itemQty(s.inventory, 'plank' as never) - before).toBe(4);
  });

  it('no buy → craft → sell loop against the caravan (fees included), over 4 h of a living world, every hub', () => {
    const r = room(7);
    const s = r.game.state;
    let checked = 0;
    for (let h = 0; h < 4; h++) {
      for (let i = 0; i < 60 * 20; i++) r.advance(0.05 * 60); // one sim hour per outer step
      for (const v of exchangeHubs(s)) {
        for (const rec of BOOK_RECIPES) {
          let cost = 0;
          let ok = true;
          for (const [k, n] of Object.entries(rec.cost)) {
            const a = quotes(s, v, k).ask;
            if (a === null) ok = false;
            else cost += a * (n as number);
          }
          const b = quotes(s, v, rec.output).bid;
          if (!ok || b === null) continue;
          const pay = cost + feeOn(cost);
          const get = b * rec.qty - feeOn(b * rec.qty);
          checked++;
          expect(get, `h${h} ${v} ${rec.id}: inputs ${pay}, output sells ${get}`).toBeLessThanOrEqual(pay);
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(4 * 2 * 5);
  });

  it('fiber / hide: the caravan never quotes inside the village counter (no loop between them)', async () => {
    const { villageMarket, midAt, SPREAD, MAX_MARKET_BONUS } = await import('../shared/market.ts');
    // I-H10: one poor world (seed 9) hid it — the village's fiber stock swings fast and a caravan quote from a minute ago sat
    // inside the counter on 7 of 14 seeds. Several worlds, checked all along the run (advance() takes at most 0.5 s a call).
    for (const seed of [3, 6, 9, 10, 12]) {
      const r = room(seed);
      const s = r.game.state;
      for (let i = 0; i < 60 * 20; i++) {
        r.advance(0.5);
        if (i % 100 !== 99) continue;
        for (const v of exchangeHubs(s)) {
          const m = villageMarket(s, v)!;
          const vil = s.villages.find((x) => x.id === v)!;
          for (const k of ['fiber', 'hide'] as const) {
            const mid = midAt(m, k, vil.stock[k]);
            const q = quotes(s, v, k);
            // counter sells at ≥ mid × (1 + spread − bonus) at the very best, buys at ≤ mid × (1 − spread + bonus)
            if (q.ask !== null) expect(q.ask, `seed ${seed} t${Math.round(s.simTime)} ${v} ${k} ask`).toBeGreaterThanOrEqual(Math.floor(mid * (1 + SPREAD - MAX_MARKET_BONUS)));
            if (q.bid !== null) expect(q.bid, `seed ${seed} t${Math.round(s.simTime)} ${v} ${k} bid`).toBeLessThanOrEqual(Math.ceil(mid * (1 - SPREAD + MAX_MARKET_BONUS)));
          }
        }
      }
    }
  }, 120_000);

  it('conservation: caravan goods on hand + on the book never exceed what was minted', () => {
    const r = room(5);
    const s = r.game.state;
    addItem(s.inventory, 'rope' as never, 50);
    for (let i = 0; i < 60 * 20; i++) r.advance(0.05 * 30);
    r.command('dad', { type: 'orderPlace', villageId: exchangeHubs(s)[0]!, side: 'sell', item: 'rope', qty: 10, price: 1, ioc: true, txId: 'iq4a-2' } as never);
    const b = ensureBook(s);
    for (const item of BOOK_ITEMS) {
      let held = 0;
      for (const v of exchangeHubs(s)) {
        held += b.car?.[v]?.goods[item] ?? 0;
        held += b.orders.filter((o) => o.pid === CAR_PREFIX + v && o.item === item && o.side === 'sell').reduce((a, o) => a + o.qty, 0);
      }
      const minted = b.carMint?.goods[item] ?? 0;
      const bought = item === 'rope' ? 10 : 0;
      // WORLD W21: once the villages really produce (the sim no longer freezes them), a village may sell surplus into a
      // caravan bid at the same price (stale-quote cross): a paid, recorded fill, not goods from nowhere.
      const fromVillages = b.fills.filter((f) => f.item === item && f.buyer.startsWith(CAR_PREFIX) && f.seller.startsWith('npc:')).reduce((a, f) => a + f.qty, 0);
      expect(held, item).toBeLessThanOrEqual(minted + bought + fromVillages + 1e-9);
    }
  });
});
