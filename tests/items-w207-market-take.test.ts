/**
 * ITEMS W2-07 stage 3 — a village market takes like-new Common tools (unique rows) as well as plain units.
 * Before: the start hammer and every crafted hammer carry a uid + durability, the trade counted plain rows only, so the «tools»
 * row could never buy a hammer a player made. Graded, refitted, worn and in-hand tools are still never sold for the plain price.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { likeNew, tradeQty, takeTrade } from '../shared/market-take.ts';
import { itemMax } from '../shared/repair.ts';
import { villageMarket, sellQuote } from '../shared/market.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { InvStack } from '../shared/types.ts';

const FULL = itemMax('hammer', 0);

describe('W2-07 s3 market take rules', () => {
  it('counts plain units and like-new Common rows, never graded / worn / refitted / in hand', () => {
    const inv: InvStack[] = [
      { id: 'hammer', qty: 2 },
      { id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'a' },
      { id: 'hammer', qty: 1, g: 2, dur: itemMax('hammer', 2), uid: 'b' },
      { id: 'hammer', qty: 1, g: 0, dur: FULL - 1, uid: 'c' },
      { id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'd', eq: 1 },
      { id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'e', sg: 'light' as never },
      { id: 'wood', qty: 9 },
    ];
    expect(inv.map(likeNew)).toEqual([false, true, false, false, false, false, false]);
    expect(tradeQty(inv, 'hammer')).toBe(3);
    expect(tradeQty(inv, 'wood')).toBe(9);
  });

  it('takes plain first, then the newest like-new row; all or nothing', () => {
    const inv: InvStack[] = [
      { id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'start' },
      { id: 'hammer', qty: 1 },
      { id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'made' },
    ];
    expect(takeTrade(inv, 'hammer', 4)).toBe(false);
    expect(inv.length).toBe(3);
    expect(takeTrade(inv, 'hammer', 2)).toBe(true);
    expect(inv).toEqual([{ id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'start' }]);
  });

  it('in the game: a crafted hammer sells to a funded village; a Fine one is refused and stays', () => {
    const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    g.tick(0.1);
    const s = g.state;
    const v = s.villages.find((o) => o.id === 'lakeside')!;
    s.player.position.x = v.center.x;
    s.player.position.z = v.center.z;
    const m = villageMarket(s, v.id)!;
    s.inventory = s.inventory.filter((r) => r.id !== 'hammer');
    s.inventory.push({ id: 'hammer', qty: 1, g: 2, dur: itemMax('hammer', 2), uid: 'fine' });
    const c0 = s.coins;
    g.command({ type: 'villageTrade', villageId: v.id, side: 'sell', key: 'tools', amount: 1, txId: 't1' } as never);
    expect(s.coins).toBe(c0);
    expect(s.inventory.some((r) => r.uid === 'fine')).toBe(true);
    s.inventory.push({ id: 'hammer', qty: 1, g: 0, dur: FULL, uid: 'made', by: s.activeId });
    const quote = sellQuote(m, 'tools', 1);
    const tre = m.stock.coins;
    const L0 = ledger(s);
    g.command({ type: 'villageTrade', villageId: v.id, side: 'sell', key: 'tools', amount: 1, txId: 't2' } as never);
    // a sale, not a loss: the hammer is now one plain unit of village stock, its uid on the market's sold list
    expect(s.market.uidOut).toEqual(['made']);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(ledgerDiff(L0, { ...ledger(s), sold: undefined })).toEqual(['uid made: hammer|0|' + s.activeId + ' → ∅']);
    expect(s.coins - c0).toBe(quote);
    expect(tre - m.stock.coins).toBe(quote);
    expect(s.inventory.some((r) => r.uid === 'made')).toBe(false);
    expect(s.inventory.some((r) => r.uid === 'fine')).toBe(true);
  });
});
