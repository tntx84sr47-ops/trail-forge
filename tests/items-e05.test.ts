/**
 * ITEMS E05: funded order book core (wood / stone / ingot, two regional hubs). Escrow at placement, price-time priority,
 * trade at the resting price, price improvement released, partial fill, cancel refunds only the rest, IOC, 1 % + 1 % fees as an
 * explicit sink rounded per order, self-match cancels the newer order, expiry, restart, txId replay, hub box claim, bounded
 * inputs, and a seeded fuzz: every coin and unit conserved (wallets + escrow + boxes + treasuries + sunk), book never crossed.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { BOOK_ITEMS, buyReserve, bookDepth, ensureBook, exchangeHubs, feeOn, isNpc, quoteMarket, type Book } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';
import { addItem } from '../shared/inventory.ts';

const IDS = ['dad', 'mom'] as const;
type Pid = (typeof IDS)[number];

function room(seed = 4): RoomSim {
  const r = new RoomSim({ seed });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('mom', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  ensureBook(s).npcOff = true; // players-only book here; villages on the book are tests/items-e07
  const hub = exchangeHubs(s)[0]!;
  const v = s.villages.find((x) => x.id === hub)!;
  for (const [i, id] of IDS.entries()) {
    r.place(id, v.center.x + i, v.center.z);
    const a = acc(s, id);
    a.coins = 10_000;
    addItem(a.inventory, 'wood' as never, 500);
    addItem(a.inventory, 'stone' as never, 500);
    addItem(a.inventory, 'ingot' as never, 100);
  }
  return r;
}
const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const qty = (s: GameState, id: string, item: string) => acc(s, id).inventory.filter((x) => x.id === item && x.uid === undefined).reduce((a, x) => a + x.qty, 0);
const hub = (r: RoomSim, i = 0) => exchangeHubs(r.game.state)[i]!;
let tx = 0;
const place = (r: RoomSim, who: Pid, side: 'buy' | 'sell', n: number, price: number, extra: Record<string, unknown> = {}) =>
  r.command(who, { type: 'orderPlace', villageId: hub(r), side, item: 'wood', qty: n, price, txId: `t${tx++}`, ...extra } as never);
const book = (r: RoomSim): Book => ensureBook(r.game.state);

describe('E05 order book', () => {
  it('two hubs in distinct regions; only hubs, book items and bounded integer inputs are accepted, with no change on reject', () => {
    const r = room();
    const s = r.game.state;
    expect(exchangeHubs(s).length).toBe(2);
    expect(BOOK_ITEMS.slice(0, 3)).toEqual(['wood', 'stone', 'ingot']); // IQ4a: + plank, fiber, hide … from data/economy.json `book`
    expect(BOOK_ITEMS).not.toContain('food');
    const before = JSON.stringify([ledger(s), book(r).orders]);
    const nonHub = s.villages.find((v) => !exchangeHubs(s).includes(v.id))?.id ?? 'nope';
    for (const c of [
      { villageId: nonHub, side: 'buy', item: 'wood', qty: 1, price: 1 },
      { villageId: hub(r), side: 'buy', item: 'food', qty: 1, price: 1 }, // not a book good (hide is one since IQ4a)
      { villageId: hub(r), side: 'buy', item: 'wood', qty: 0, price: 1 },
      { villageId: hub(r), side: 'buy', item: 'wood', qty: 1000, price: 1 },
      { villageId: hub(r), side: 'buy', item: 'wood', qty: 1, price: 1.5 },
      { villageId: hub(r), side: 'hold', item: 'wood', qty: 1, price: 1 },
      { villageId: hub(r), side: 'buy', item: 'wood', qty: 999, price: 9999 }, // not funded
    ])
      r.command('dad', { type: 'orderPlace', ...c, txId: `bad${tx++}` } as never);
    expect(JSON.stringify([ledger(s), book(r).orders])).toBe(before);
  });

  it('escrow at placement; price-time priority; trade at the maker price; price improvement released; fees 1 % each side', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    const mw = qty(s, 'mom', 'wood');
    place(r, 'mom', 'sell', 10, 5); // O1
    place(r, 'mom', 'sell', 10, 5); // O2 (same price, later)
    place(r, 'mom', 'sell', 4, 4); // O3 best price
    expect(qty(s, 'mom', 'wood')).toBe(mw - 24);
    expect(bookDepth(s, hub(r), 'wood').asks).toEqual([{ price: 4, qty: 4 }, { price: 5, qty: 20 }]);
    const coins0 = acc(s, 'dad').coins;
    const momCoins0 = acc(s, 'mom').coins;
    place(r, 'dad', 'buy', 10, 9); // crosses: 4 @4 (O3), then 6 @5 from O1 (earlier than O2)
    const b = book(r);
    const fills = b.fills.slice(-2);
    expect(fills.map((f) => [f.price, f.qty, f.maker])).toEqual([[4, 4, 'sell'], [5, 6, 'sell']]);
    const gross = 4 * 4 + 6 * 5;
    // buyer pays gross + one fee on the whole order (rounded once), improvement 9→4/5 refunded at once
    expect(coins0 - acc(s, 'dad').coins).toBe(gross + feeOn(gross));
    expect(b.orders.find((o) => o.id === 'O1')!.qty).toBe(4);
    expect(b.orders.some((o) => o.id === 'O3')).toBe(false);
    // seller: per order rounding — O3 gross 16 → fee 1; O1 gross 30 → fee 1
    expect(acc(s, 'mom').coins - momCoins0).toBe(16 - feeOn(16) + 30 - feeOn(30));
    expect(b.box.dad?.[hub(r)]?.wood).toBe(10);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('the spec example: 600 against 4.30×480 + 4.35×1500 costs 2586.00 before fees, VWAP 4.31 (prices in hundredths)', () => {
    const r = room();
    const s = r.game.state;
    addItem(acc(s, 'mom').inventory, 'stone' as never, 2000);
    acc(s, 'dad').coins = 400_000;
    r.command('mom', { type: 'orderPlace', villageId: hub(r), side: 'sell', item: 'stone', qty: 480, price: 430, txId: 'a' } as never);
    for (let i = 0; i < 2; i++) r.command('mom', { type: 'orderPlace', villageId: hub(r), side: 'sell', item: 'stone', qty: 750, price: 435, txId: `b${i}` } as never);
    const q = quoteMarket(s, hub(r), 'stone', 'buy', 600);
    expect(q.gross).toBe(258_600);
    expect(Math.round(q.vwap)).toBe(431);
    expect(q.best).toBe(430);
    const c0 = acc(s, 'dad').coins;
    r.command('dad', { type: 'orderPlace', villageId: hub(r), side: 'buy', item: 'stone', qty: 600, price: 435, ioc: true, txId: 'm' } as never);
    expect(c0 - acc(s, 'dad').coins).toBe(258_600 + feeOn(258_600));
  });

  it('partial fill rests; cancel refunds only the unfilled rest; IOC never rests; replay applies once', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    place(r, 'mom', 'sell', 3, 7);
    place(r, 'dad', 'buy', 10, 8); // 3 filled at 7, 7 rest at 8
    const rest = book(r).orders.find((o) => o.pid === 'dad')!;
    expect(rest.qty).toBe(7);
    expect(rest.esc).toBe(7 * 8 + feeOn(21 + 56) - feeOn(21)); // improvement 8→7 already back
    const c0 = acc(s, 'dad').coins;
    const esc = rest.esc;
    r.command('dad', { type: 'orderCancel', id: rest.id, txId: 'c1' } as never);
    expect(acc(s, 'dad').coins - c0).toBe(esc);
    r.command('dad', { type: 'orderCancel', id: rest.id, txId: 'c1' } as never);
    expect(book(r).orders.length).toBe(0);

    const w0 = qty(s, 'mom', 'wood');
    r.command('mom', { type: 'orderPlace', villageId: hub(r), side: 'sell', item: 'wood', qty: 5, price: 3, ioc: true, txId: 'i1' } as never);
    expect(book(r).orders.length).toBe(0);
    expect(qty(s, 'mom', 'wood')).toBe(w0); // nothing bought it: back in the bag
    const snap = JSON.stringify(s.market);
    r.command('mom', { type: 'orderPlace', villageId: hub(r), side: 'sell', item: 'wood', qty: 5, price: 3, ioc: true, txId: 'i1' } as never);
    expect(JSON.stringify(s.market)).toBe(snap);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });

  it('self-match: an order that would trade with the same member is cancelled before executing; the resting one stays', () => {
    const r = room();
    const s = r.game.state;
    place(r, 'dad', 'sell', 5, 5);
    const c0 = acc(s, 'dad').coins;
    place(r, 'dad', 'buy', 5, 6);
    expect(book(r).fills.length).toBe(0);
    expect(book(r).orders.map((o) => [o.pid, o.side, o.qty])).toEqual([['dad', 'sell', 5]]);
    expect(acc(s, 'dad').coins).toBe(c0);
  });

  it('expiry refunds; bought goods wait in the hub box and are claimed only at that hub; restart keeps the book', () => {
    const r = room();
    const s = r.game.state;
    place(r, 'mom', 'sell', 4, 2, { ttl: 60 });
    place(r, 'dad', 'buy', 2, 2);
    expect(book(r).box.dad?.[hub(r)]?.wood).toBe(2);
    const L1 = ledger(s);
    const r2 = new RoomSim({ seed: 4, save: r.save() });
    for (const id of IDS) r2.join(id, { profile: 'adult', char: 'hero' });
    const s2 = r2.game.state;
    expect(ledgerDiff(L1, ledger(s2))).toEqual([]);
    expect(ensureBook(s2).orders.filter((o) => !isNpc(o.pid)).length).toBe(1);
    const w0 = qty(s2, 'mom', 'wood');
    const players = () => ensureBook(s2).orders.filter((o) => !isNpc(o.pid)); // E07: villages keep their own orders on the book
    for (let i = 0; i < 70 * 20 && players().length; i++) r2.advance(0.05);
    expect(players().length).toBe(0);
    expect(ensureBook(s2).box.mom?.[hub(r2)]?.wood).toBe(2); // expired rest is owned at the hub
    expect(qty(s2, 'mom', 'wood')).toBe(w0);
    // claim: far away is refused, at the hub it lands in the bag
    const far = s2.villages.find((v) => v.id === hub(r2, 1))!;
    r2.place('dad', far.center.x, far.center.z);
    r2.command('dad', { type: 'orderClaim', villageId: hub(r2), txId: 'k1' } as never);
    expect(ensureBook(s2).box.dad?.[hub(r2)]?.wood).toBe(2);
    const v0 = s2.villages.find((v) => v.id === hub(r2))!;
    r2.place('dad', v0.center.x, v0.center.z);
    const d0 = qty(s2, 'dad', 'wood');
    r2.command('dad', { type: 'orderClaim', villageId: hub(r2), txId: 'k2' } as never);
    expect(qty(s2, 'dad', 'wood') - d0).toBe(2);
    expect(ensureBook(s2).box.dad).toBeUndefined();
    expect(checkInvariants(s2)).toEqual([]);
  });

  it('fees never exceed the reserve, however an order is split', () => {
    for (const [n, p] of [[999, 9999], [7, 13], [101, 99], [1, 1]] as const) {
      let paid = 0;
      let gross = 0;
      for (let i = 0; i < n; i++) {
        gross += p;
        const f = feeOn(gross) - paid;
        paid += f;
        expect(f).toBeGreaterThanOrEqual(0);
      }
      expect(n * p + paid).toBeLessThanOrEqual(buyReserve(n, p));
    }
  });

  it('seeded fuzz (20 seeds): both hubs, both items sides, place / IOC / cancel / claim / expiry / replay keep every coin and unit; book never crossed', async () => {
    for (let seed = 1; seed <= 20; seed++) {
      await new Promise((res) => setTimeout(res, 0)); // yield: never block the vitest worker for long
      let a = seed * 2654435761;
      const R = () => ((a = (Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
      const r = room(seed);
      const s = r.game.state;
      let L0 = ledger(s);
      const used: string[] = [];
      for (let step = 0; step < 300; step++) {
        const who = IDS[Math.floor(R() * 2)]!;
        const h = exchangeHubs(s)[Math.floor(R() * 2)]!;
        const v = s.villages.find((x) => x.id === h)!;
        const k = R();
        if (k < 0.05) r.place(who, v.center.x + (who === 'dad' ? 0 : 1), v.center.z);
        else if (k < 0.1) {
          r.advance(0.5 + R() * 3); // villages produce / consume while time passes: new baseline (expiry refunds are checked structurally)
          L0 = ledger(s);
        }
        else if (k < 0.15 && used.length) r.command(who, { type: 'orderPlace', villageId: h, side: 'buy', item: 'wood', qty: 1, price: 1, txId: used[Math.floor(R() * used.length)] } as never);
        else if (k < 0.25) {
          const mine = ensureBook(s).orders.filter((o) => o.pid === who);
          const o = mine[Math.floor(R() * mine.length)];
          if (o) r.command(who, { type: 'orderCancel', id: o.id, txId: `c${seed}-${step}` } as never);
        } else if (k < 0.3) r.command(who, { type: 'orderClaim', villageId: h, txId: `k${seed}-${step}` } as never);
        else {
          const t = `p${seed}-${step}`;
          used.push(t);
          r.command(who, {
            type: 'orderPlace', villageId: h, side: R() < 0.5 ? 'buy' : 'sell', item: BOOK_ITEMS[Math.floor(R() * 3)], qty: 1 + Math.floor(R() * 40),
            price: 5 + Math.floor(R() * 10), ioc: R() < 0.15, ttl: 60 + Math.floor(R() * 600), txId: t,
          } as never);
        }
        const d = ledgerDiff(L0, ledger(s));
        if (d.length) throw new Error(`seed ${seed} step ${step}: ${d.join(', ')}`);
        const iss = checkInvariants(s);
        if (iss.length) throw new Error(`seed ${seed} step ${step}: ${JSON.stringify(iss[0])}`);
        for (const hh of exchangeHubs(s)) for (const it of BOOK_ITEMS) {
          const dp = bookDepth(s, hh, it, 1);
          // crossed only allowed between one member's own orders (never matched with themselves)
          if (dp.bids[0] && dp.asks[0] && dp.bids[0].price >= dp.asks[0].price) {
            const o = ensureBook(s).orders.filter((x) => x.v === hh && x.item === it);
            const bidOwners = new Set(o.filter((x) => x.side === 'buy' && x.price >= dp.asks[0]!.price).map((x) => x.pid));
            const askOwners = new Set(o.filter((x) => x.side === 'sell' && x.price <= dp.bids[0]!.price).map((x) => x.pid));
            if ([...bidOwners].some((p) => [...askOwners].some((q) => q !== p))) throw new Error(`seed ${seed} step ${step}: book crossed between members`);
          }
        }
      }
    }
  }, 60_000);
});
