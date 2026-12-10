/**
 * ITEMS I-G6 — feed the village: bread (hunger 45 = 3 stock food) from the bag or my workshop boxes goes into the village
 * food store; the village pays from its treasury (min of its food sell price and the bread's usual value after the spread);
 * meat stays a counter good; cap, distance and an empty treasury change nothing; a hungry crew works at full speed again.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { ensureProd, jobView } from '../shared/production.ts';
import { feedQuote, feedUnits } from '../shared/village-feed.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { itemPrice } from '../shared/economy.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 17 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === 'lakeside')!;
  r.place('dad', v.center.x, v.center.z);
  return r;
}
const vil = (s: GameState) => s.villages.find((x) => x.id === 'lakeside')!;

describe('I-G6 feed the village', () => {
  it('food units from hunger; meat is not fed (it is the counter good)', () => {
    expect(feedUnits('bread')).toBe(3);
    expect(feedUnits('vegetables')).toBe(2);
    expect(feedUnits('meat')).toBe(0);
    expect(feedUnits('wood')).toBe(0);
  });

  it('bread from the bag: food stock up, the village pays from its treasury, coins conserved', () => {
    const r = room();
    const s = r.game.state;
    const v = vil(s);
    v.stock.food = 0;
    v.stock.coins = 500;
    addItem(s.inventory, 'bread' as never, 5);
    const q = feedQuote(s, v.id, 'bread', 4);
    expect(q).toMatchObject({ ok: true, qty: 4, food: 12 });
    expect(q.pay).toBeGreaterThan(0);
    expect(q.pay).toBeLessThanOrEqual(Math.floor(itemPrice('bread') * 4 * 0.85));
    const L0 = ledger(s);
    const c0 = s.coins;
    expect(r.command('dad', { type: 'feedVillage', villageId: v.id, item: 'bread', qty: 4, txId: 'f1' } as never).ok).toBe(true);
    expect(v.stock.food).toBe(12);
    expect(s.coins).toBe(c0 + q.pay);
    expect(v.stock.coins).toBe(500 - q.pay);
    expect(plainTotal(s.inventory, 'bread' as never)).toBe(1);
    // the bread becomes village food (counted as meat in the ledger); every coin is somewhere
    expect(ledgerDiff(L0, ledger(s), { allow: ['bread', 'meat'] })).toEqual([]);
    expect(r.command('dad', { type: 'feedVillage', villageId: v.id, item: 'bread', qty: 1, txId: 'f1' } as never).ok).toBe(false); // dup
  });

  it('from my boxes there (bakery output, nothing carried); a hungry crew is fed again', () => {
    const r = room();
    const s = r.game.state;
    const v = vil(s);
    v.stock.food = 0;
    v.stock.coins = 500;
    ((ensureProd(s).box.dad ??= {})[`bakery:${v.id}`] ??= {}).bread = 3;
    expect(jobView(s, 'dad', `sawmill:${v.id}`).fed.ok).toBe(false);
    expect(r.command('dad', { type: 'feedVillage', villageId: v.id, item: 'bread', qty: 3, src: 'box', txId: 'b1' } as never).ok).toBe(true);
    expect(ensureProd(s).box.dad?.[`bakery:${v.id}`]?.bread ?? 0).toBe(0);
    expect(v.stock.food).toBe(9);
    expect(jobView(s, 'dad', `sawmill:${v.id}`).fed.ok).toBe(true);
  });

  it('refused without change: far, cap, poor village, not enough, bad input', () => {
    const r = room();
    const s = r.game.state;
    const v = vil(s);
    addItem(s.inventory, 'bread' as never, 10);
    v.stock.coins = 0;
    v.stock.food = 0;
    expect(feedQuote(s, v.id, 'bread', 2).reason).toBe('poor');
    v.stock.coins = 500;
    v.stock.food = v.stockCap - 2; // room for no whole bread
    expect(feedQuote(s, v.id, 'bread', 2).reason).toBe('full');
    v.stock.food = v.stockCap - 7; // room for 2 breads: the delivery takes 2 of 5
    expect(feedQuote(s, v.id, 'bread', 5)).toMatchObject({ ok: true, qty: 2, food: 6 });
    v.stock.food = 0;
    expect(feedQuote(s, v.id, 'bread', 50).reason).toBe('need');
    expect(feedQuote(s, v.id, 'meat', 1).reason).toBe('bad');
    expect(feedQuote(s, v.id, 'bread', 1.5).reason).toBe('bad');
    expect(feedQuote(s, v.id, 'bread', 1, 'far' as never).reason).toBe('bad');
    const other = s.villages.find((x) => x.id !== v.id)!;
    expect(feedQuote(s, other.id, 'bread', 1).reason).toBe('far');
    const L0 = ledger(s);
    expect(r.command('dad', { type: 'feedVillage', villageId: other.id, item: 'bread', qty: 1, txId: 'x1' } as never).ok).toBe(false);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });
});
