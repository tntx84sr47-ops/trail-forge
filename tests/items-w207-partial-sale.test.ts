/**
 * ITEMS W2-07 stage 2 — a sale «up to» what the village treasury can pay (the first-hour receipt: Meadow's 80 coins could
 * not pay for 10 wood, so the whole batch was refused). With `upTo: true` (the market window sends it):
 *  - the village buys the largest part of the batch whose price fits its treasury, paid coin for coin, and says
 *    «paid for k of n»; the rest stays in the bag; nothing is minted and the treasury never goes below zero;
 *  - a treasury that cannot pay for even one unit refuses with no change at all (E0 contract);
 *  - a replayed txId pays nothing; without `upTo` the old all-or-nothing rule is unchanged (items-e0).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { marketBonus, sellFit, sellQuote, villageMarket } from '../shared/market.ts';
import type { GameEvent } from '../shared/types.ts';

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  const v = s.villages[0]!;
  s.player.position.x = v.center.x;
  s.player.position.z = v.center.z;
  s.inventory = s.inventory.filter((x) => x.id !== 'wood');
  s.inventory.push({ id: 'wood', qty: 24 });
  v.stock.wood = 4;
  v.stock.coins = 80;
  return { r, s, v, m: villageMarket(s, v.id)! };
}
const wood = (s: RoomSim['game']['state']) => s.inventory.filter((x) => x.id === 'wood').reduce((a, x) => a + x.qty, 0);
const toasts = (r: RoomSim) => {
  const o = r.takeEvents();
  return [...o.world, ...Object.values(o.byPlayer).flat()].filter((e: GameEvent) => e.type === 'toast') as Array<{ key: string; args?: Record<string, number> }>;
};

describe('W2-07 partial sale up to the treasury', () => {
  it('sellFit: the largest batch whose price fits the treasury', () => {
    const { s, m } = room();
    const b = marketBonus(s);
    const k = sellFit(m, 'wood', 10, b);
    expect(k).toBeGreaterThan(0);
    expect(k).toBeLessThan(10);
    expect(sellQuote(m, 'wood', k, b)).toBeLessThanOrEqual(m.stock.coins);
    expect(sellQuote(m, 'wood', k + 1, b)).toBeGreaterThan(m.stock.coins);
    expect(sellFit(m, 'wood', 3, b)).toBe(3);
    m.stock.coins = 0;
    expect(sellFit(m, 'wood', 10, b)).toBe(0);
  });

  it('up to: sells the part it can pay, coin for coin, says so; the rest stays; replay pays nothing', () => {
    const { r, s, v, m } = room();
    const k = sellFit(m, 'wood', 10, marketBonus(s));
    const total0 = s.coins + s.villages.reduce((a, x) => a + x.stock.coins, 0);
    const c0 = s.coins;
    toasts(r);
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, upTo: true, txId: 'p1' } as never);
    expect(wood(s)).toBe(24 - k);
    expect(v.stock.wood).toBe(4 + k);
    expect(s.coins - c0).toBe(80 - v.stock.coins);
    expect(v.stock.coins).toBeGreaterThanOrEqual(0);
    expect(s.coins + s.villages.reduce((a, x) => a + x.stock.coins, 0)).toBeCloseTo(total0, 9);
    const t = toasts(r).find((x) => x.key === 'toast.market_sold_part');
    expect(t?.args).toMatchObject({ n: k, of: 10, coins: s.coins - c0 });
    const snap = JSON.stringify([s.coins, wood(s), v.stock]);
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, upTo: true, txId: 'p1' } as never);
    expect(JSON.stringify([s.coins, wood(s), v.stock])).toBe(snap);
  });

  it('a whole batch that fits sells whole with the usual toast', () => {
    const { r, s, v } = room();
    toasts(r);
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 3, upTo: true, txId: 'w1' } as never);
    expect(wood(s)).toBe(21);
    expect(toasts(r).map((x) => x.key)).toContain('toast.market_sold');
  });

  it('not even one unit: refused, nothing changes; without upTo the old all-or-nothing rule', () => {
    const { r, s, v } = room();
    v.stock.coins = 5;
    const snap = JSON.stringify([s.coins, wood(s), v.stock, v.relations]);
    toasts(r);
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, upTo: true, txId: 'z1' } as never);
    expect(JSON.stringify([s.coins, wood(s), v.stock, v.relations])).toBe(snap);
    expect(toasts(r).map((x) => x.key)).toContain('toast.market_no_coins');
    v.stock.coins = 80;
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, txId: 'z2' } as never);
    expect(wood(s)).toBe(24); // no upTo: 10 wood cost more than 80, refused whole
  });
});
