/**
 * ITEMS E06: exchange read/write DTO over the E05 book. Two members (two clients) see the same depth, revision and stats and each
 * sees their own orders / escrow / box; the DTO is a pure function of replicated state (a JSON copy gives the same view); a quote
 * carries rev + expiry and an order sent from it is refused ('stale', nothing changes) once the book moved or the quote aged;
 * a large order sweeping many levels is charged exactly the quoted net; volume / OHLC / last fills / stale / no-liquidity are right;
 * the DTO stays small and JSON-safe with a full book.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { CANDLE, ensureBook, exchangeHubs, exchangeView, orderFromQuote, QUOTE_TTL, STALE_SEC } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';

const IDS = ['dad', 'mom'] as const;
const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(seed = 6): RoomSim {
  const r = new RoomSim({ seed });
  for (const id of IDS) r.join(id, { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  ensureBook(s).npcOff = true; // players-only book here; villages on the book are tests/items-e07
  const v = s.villages.find((x) => x.id === exchangeHubs(s)[0])!;
  for (const [i, id] of IDS.entries()) {
    r.place(id, v.center.x + i, v.center.z);
    acc(s, id).coins = 500_000;
    addItem(acc(s, id).inventory, 'wood' as never, 5000);
  }
  return r;
}
const hub = (r: RoomSim) => exchangeHubs(r.game.state)[0]!;
let n = 0;
const sell = (r: RoomSim, who: string, qty: number, price: number) =>
  r.command(who, { type: 'orderPlace', villageId: hub(r), side: 'sell', item: 'wood', qty, price, txId: `s${n++}` } as never);

describe('E06 exchange DTO', () => {
  it('two clients: same book / rev / stats, own orders and flags each; pure over replicated state; small and JSON-safe', () => {
    const r = room();
    const s = r.game.state;
    for (let i = 0; i < 10; i++) sell(r, 'mom', 50, 10 + i);
    r.command('dad', { type: 'orderPlace', villageId: hub(r), side: 'buy', item: 'wood', qty: 30, price: 8, txId: 'b1' } as never);
    r.command('dad', { type: 'orderPlace', villageId: hub(r), side: 'buy', item: 'wood', qty: 20, price: 11, txId: 'b2' } as never); // fills 20 @10
    const vd = exchangeView(s, 'dad', hub(r), 'wood');
    const vm = exchangeView(s, 'mom', hub(r), 'wood');
    expect(vd.rev).toBe(vm.rev);
    expect(vd.depth).toEqual(vm.depth);
    expect(vd.depth.asks[0]).toEqual({ price: 10, qty: 30 });
    expect(vd.depth.bids[0]).toEqual({ price: 8, qty: 30 });
    expect(vd.stats.volume).toBe(20);
    expect(vd.stats.lastPrice).toBe(10);
    expect(vd.last[0]).toMatchObject({ price: 10, qty: 20, side: 'buy', mine: true });
    expect(vm.last[0]!.mine).toBe(true);
    expect(vd.me.orders.map((o) => [o.side, o.price, o.qty])).toEqual([['buy', 8, 30]]);
    expect(vd.me.box.wood).toBe(20);
    expect(vd.me.escrowCoins).toBe(30 * 8 + Math.ceil(240 / 100));
    expect(vm.me.orders.length).toBe(10);
    expect(vm.me.escrowGoods).toBe(480);
    expect(vd.hub).toMatchObject({ id: hub(r), isHub: true, near: true });
    // pure: the same view from a JSON copy (what a client replica holds)
    const copy = JSON.parse(JSON.stringify(s)) as GameState;
    expect(exchangeView(copy, 'mom', hub(r), 'wood')).toEqual(exchangeView(s, 'mom', hub(r), 'wood'));
    expect(JSON.stringify(vd).length).toBeLessThan(12_000);
  });

  it('a quote binds rev + expiry: valid → executes at exactly the quoted net; book moved or quote old → stale, nothing changes', () => {
    const r = room();
    const s = r.game.state;
    for (let i = 0; i < 5; i++) sell(r, 'mom', 20, 10 + i);
    const v = exchangeView(s, 'dad', hub(r), 'wood', { side: 'buy', qty: 50 });
    expect(v.quote).toMatchObject({ filled: 50, gross: 20 * 10 + 20 * 11 + 10 * 12, best: 10 });
    const c0 = acc(s, 'dad').coins;
    r.command('dad', orderFromQuote(v, 12, 'q1')! as never);
    expect(c0 - acc(s, 'dad').coins).toBe(v.quote!.net);

    // book moves after the quote → refused, nothing changes
    const v2 = exchangeView(s, 'dad', hub(r), 'wood', { side: 'buy', qty: 10 });
    sell(r, 'mom', 5, 9);
    const before = JSON.stringify([ledger(s), ensureBook(s), acc(s, 'dad').coins]);
    r.command('dad', orderFromQuote(v2, 13, 'q2')! as never);
    expect(JSON.stringify([ledger(s), ensureBook(s), acc(s, 'dad').coins])).toBe(before);
    // old quote → refused
    const v3 = exchangeView(s, 'dad', hub(r), 'wood', { side: 'buy', qty: 1 });
    for (let i = 0; i < (QUOTE_TTL + 2) * 20; i++) r.advance(0.05);
    const before3 = JSON.stringify(ensureBook(s).orders);
    r.command('dad', orderFromQuote(v3, 13, 'q3')! as never);
    expect(JSON.stringify(ensureBook(s).orders)).toBe(before3);
    expect(orderFromQuote(exchangeView(s, 'dad', hub(r), 'wood'), 10, 'x')).toBeNull(); // no quote asked
  });

  it('large order: 999 sweeping 10 levels is charged exactly the quote; OHLC / volume; no-liquidity and stale flags', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    for (let i = 0; i < 10; i++) sell(r, 'mom', 100, 100 + i * 3); // 10 open orders is the per-member cap
    const v = exchangeView(s, 'dad', hub(r), 'wood', { side: 'buy', qty: 999 });
    expect(v.quote!.filled).toBe(999);
    expect(v.quote!.slippage).toBeGreaterThan(0.1);
    const c0 = acc(s, 'dad').coins;
    r.command('dad', orderFromQuote(v, 200, 'big')! as never);
    expect(c0 - acc(s, 'dad').coins).toBe(v.quote!.net);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    const after = exchangeView(s, 'dad', hub(r), 'wood');
    expect(after.depth.asks).toEqual([{ price: 127, qty: 1 }]);
    expect(after.stats.volume).toBe(999);
    expect(after.stats.candles.length).toBe(1);
    expect(after.stats.candles[0]).toMatchObject({ o: 100, h: 127, l: 100, c: 127, vol: 999 });
    expect(after.stats.stale).toBe(false);
    expect(after.noLiquidity).toEqual({ buy: false, sell: true });
    // time passes: no trades → stale; a new candle starts on the next trade
    s.simTime += STALE_SEC + CANDLE;
    expect(exchangeView(s, 'dad', hub(r), 'wood').stats.stale).toBe(true);
    r.command('dad', { type: 'orderPlace', villageId: hub(r), side: 'buy', item: 'wood', qty: 1, price: 127, txId: 'last' } as never);
    const v4 = exchangeView(s, 'dad', hub(r), 'wood');
    expect(v4.stats.stale).toBe(false);
    expect(v4.noLiquidity.buy).toBe(true);
  });

  it('far from the hub the DTO says so and an order is refused', () => {
    const r = room();
    const s = r.game.state;
    const other = s.villages.find((x) => x.id === exchangeHubs(s)[1])!;
    r.place('dad', other.center.x, other.center.z);
    const v = exchangeView(s, 'dad', hub(r), 'wood');
    expect(v.hub.near).toBe(false);
    expect(v.hub.dist).toBeGreaterThan(30);
    r.command('dad', { type: 'orderPlace', villageId: hub(r), side: 'buy', item: 'wood', qty: 1, price: 5, txId: 'far' } as never);
    expect(ensureBook(s).orders.length).toBe(0);
  });
});
