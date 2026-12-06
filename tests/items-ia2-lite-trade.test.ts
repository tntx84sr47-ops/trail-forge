/**
 * ITEMS I-A2 — LITE trade window. A phone player sees one buy and one sell price per item instead of the order-book depth,
 * but every tap goes through the same book: IOC order bound to the quote + claim. These tests hold the "same economy rules":
 * the LITE price equals the FULL quote, the trade lands in the bag in one tap, nothing is minted, and a moved book is refused.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { exchangeHubs, exchangeView, NPC_PERIOD, tickBook } from '../shared/orderbook.ts';
import { liteQuote, liteTradeCmds } from '../shared/lite-trade.ts';
import type { GameState } from '../shared/types.ts';

function room(coins = 400): RoomSim {
  const r = new RoomSim({ seed: 12 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === exchangeHubs(s)[0])!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = coins;
  s.inventory = [];
  s.simTime += NPC_PERIOD;
  tickBook(s, { events: [] }); // the caravans quote
  return r;
}
const hub = (s: GameState) => exchangeHubs(s)[0]!;
let n = 0;
const tx = () => `lt${n++}`;
const run = (r: RoomSim, cmds: unknown[] | null) => (cmds ?? []).map((c) => r.command('dad', c as never));

describe('I-A2 LITE trade window', () => {
  it('shows one buy and one sell price per item, equal to the FULL quote (same book, no depth)', () => {
    const r = room();
    const s = r.game.state;
    for (const item of ['wood', 'stone', 'ingot'] as const) {
      const lq = liteQuote(s, s.activeId, hub(s), item, 1);
      const vb = exchangeView(s, s.activeId, hub(s), item, { side: 'buy', qty: 1 });
      const vs = exchangeView(s, s.activeId, hub(s), item, { side: 'sell', qty: 1 });
      expect(lq.buy.unit).toBe(vb.depth.asks[0]!.price);
      expect(lq.sell.unit).toBe(vs.depth.bids[0]!.price);
      expect(lq.buy.total).toBe(Math.round(vb.quote!.net));
      expect(lq.buy.unit).toBeGreaterThan(lq.sell.unit);
      expect(lq.buy.ok).toBe(true);
      expect(lq.sell.why).toBe('goods'); // nothing in the bag yet
    }
  });

  it('one tap buys into the bag (IOC + claim); never pays more than the shown total; nothing minted', () => {
    const r = room();
    const s = r.game.state;
    const lq = liteQuote(s, s.activeId, hub(s), 'wood', 10);
    const L0 = ledger(s);
    const c0 = s.coins;
    const out = run(r, liteTradeCmds(s, s.activeId, hub(s), 'wood', 'buy', 10, tx));
    expect(out.every((x) => (x as { ok?: boolean }).ok !== false)).toBe(true);
    expect(itemQty(s.inventory, 'wood' as never)).toBe(lq.buy.filled);
    // never more than shown (the first order also wakes the village's own quotes, which can only be cheaper)
    expect(c0 - s.coins).toBeLessThanOrEqual(lq.buy.total);
    expect(c0 - s.coins).toBeGreaterThan(0);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('one tap sells from the bag; never gets less than the shown total', () => {
    const r = room();
    const s = r.game.state;
    addItem(s.inventory, 'stone' as never, 20);
    const lq = liteQuote(s, s.activeId, hub(s), 'stone', 10);
    expect(lq.sell.ok).toBe(true);
    const c0 = s.coins;
    run(r, liteTradeCmds(s, s.activeId, hub(s), 'stone', 'sell', 10, tx));
    expect(itemQty(s.inventory, 'stone' as never)).toBe(20 - lq.sell.filled);
    expect(s.coins - c0).toBeGreaterThanOrEqual(lq.sell.total); // never less than shown
    expect(checkInvariants(s)).toEqual([]);
  });

  it('says why a side is not possible: not enough coins, too far, empty book', () => {
    const r = room(1);
    const s = r.game.state;
    expect(liteQuote(s, s.activeId, hub(s), 'ingot', 1).buy.why).toBe('coins');
    s.coins = 50_000;
    // buy the ingot out
    for (let k = 0; k < 10; k++) run(r, liteTradeCmds(s, s.activeId, hub(s), 'ingot', 'buy', 50, tx));
    const empty = liteQuote(s, s.activeId, hub(s), 'ingot', 1);
    expect(empty.buy.why).toBe('empty');
    expect(empty.restockSec).toBeGreaterThan(0);
    s.player.position.x += 5000;
    expect(liteQuote(s, s.activeId, hub(s), 'wood', 1).buy.why).toBe('far');
  });

  it('a book that moved after the quote is refused (stale), never filled at a worse price', () => {
    const r = room();
    const s = r.game.state;
    const cmds = liteTradeCmds(s, s.activeId, hub(s), 'wood', 'buy', 5, tx)!;
    // someone else takes the top of the book first
    const other = liteTradeCmds(s, s.activeId, hub(s), 'wood', 'buy', 5, tx)!;
    run(r, other);
    const c0 = s.coins;
    const res = r.command('dad', cmds[0] as never) as { ok: boolean; reason?: string };
    expect(res.ok).toBe(false);
    expect(s.coins).toBe(c0);
  });
});
