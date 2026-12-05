/**
 * ITEMS E0/I2 (owner P0): a village pays sales and pack deliveries from its own treasury (`stock.coins`).
 * Checked BEFORE any mutation: an unfunded request changes nothing (player coins, goods, pack, village stock/coins, relations, tx),
 * the same txId succeeds after the village earns money, exact funds pass, a duplicate replay applies once,
 * and coins are conserved (nothing minted). Pack route hints mark unfunded destinations and rank funded ones first.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { createGame } from '../shared/index.ts';
import { PACK_UNITS, packPayout, packRoutes, sellQuote, villageMarket, marketBonus, type TradeKey } from '../shared/market.ts';
import { skillEffects } from '../shared/skills.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 5 });
  expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
  return r;
}
const st = (r: RoomSim) => r.game.state;
const village = (r: RoomSim, i: number) => st(r).villages[i]!;
const goto = (r: RoomSim, i: number) => {
  st(r).player.position.x = village(r, i).center.x;
  st(r).player.position.z = village(r, i).center.z;
};
const qty = (r: RoomSim, item: string) => st(r).inventory.filter((x) => x.id === item && x.uid === undefined).reduce((a, x) => a + x.qty, 0);
const setWood = (r: RoomSim, n: number) => {
  st(r).inventory = st(r).inventory.filter((x) => x.id !== 'wood');
  if (n) st(r).inventory.push({ id: 'wood', qty: n });
};
/** Everything a failed request must leave untouched. */
const snap = (r: RoomSim, i: number) =>
  JSON.stringify({ coins: st(r).coins, wood: qty(r, 'wood'), stock: village(r, i).stock, rel: village(r, i).relations, seen: st(r).market.seen, packs: st(r).market.packs });

describe('E0 funded village sale', () => {
  it('unfunded: rejected with no mutation at all; same txId works after funding; replay applies once; coins conserved', () => {
    const r = room();
    goto(r, 0);
    setWood(r, 10);
    const v = village(r, 0);
    v.stock.wood = 10;
    const m = villageMarket(st(r), v.id)!;
    const gain = sellQuote(m, 'wood', 10, marketBonus(st(r)));
    expect(gain).toBeGreaterThan(1);
    v.stock.coins = gain - 1; // one coin short
    const before = snap(r, 0);
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, txId: 's1' });
    expect(snap(r, 0)).toBe(before);

    v.stock.coins = gain; // exactly enough
    const total0 = st(r).coins + v.stock.coins;
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, txId: 's1' }); // same txId retried
    expect(qty(r, 'wood')).toBe(0);
    expect(v.stock.coins).toBe(0);
    expect(st(r).coins + v.stock.coins).toBe(total0); // nothing minted
    const after = snap(r, 0);
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'wood', amount: 10, txId: 's1' }); // replay
    expect(snap(r, 0)).toBe(after);
  });

  it('a village that cannot pay never goes below zero, whatever the player sells', () => {
    const g = createGame({ seed: 7 });
    const v = g.state.villages[0]!;
    g.state.player.position.x = v.center.x;
    g.state.player.position.z = v.center.z;
    const total0 = g.state.coins + g.state.villages.reduce((a, x) => a + x.stock.coins, 0);
    for (const key of ['wood', 'stone', 'fiber', 'hide'] as TradeKey[]) {
      g.state.inventory.push({ id: key === 'wood' ? 'wood' : key, qty: 50 } as never);
      for (let i = 0; i < 6; i++) g.command({ type: 'villageTrade', villageId: v.id, side: 'sell', key, amount: 8, txId: `${key}${i}` });
    }
    expect(v.stock.coins).toBeGreaterThanOrEqual(0);
    const total1 = g.state.coins + g.state.villages.reduce((a, x) => a + x.stock.coins, 0);
    expect(Math.abs(total1 - total0)).toBeLessThan(1e-9);
  });
});

describe('E0 funded pack delivery', () => {
  function pair(r: RoomSim) {
    const vs = st(r).villages;
    for (let f = 0; f < vs.length; f++) for (let t = 0; t < vs.length; t++) {
      if (f !== t && Math.hypot(vs[f]!.center.x - vs[t]!.center.x, vs[f]!.center.z - vs[t]!.center.z) > 60) return { f, t };
    }
    throw new Error('no pair');
  }
  it('unfunded: the pack stays, nothing changes; after funding the same txId delivers once; exact funds pass', () => {
    const r = room();
    const { f, t } = pair(r);
    village(r, f).stock.wood = 60;
    village(r, t).stock.wood = 10;
    st(r).coins = 500;
    // G141: buy is refused unless some destination can pay — fund others, then drain `t` for the delivery check
    for (const v of st(r).villages) if (v !== village(r, f) && v !== village(r, t)) v.stock.coins = 50_000;
    village(r, t).stock.coins = 50_000;
    goto(r, f);
    r.command('dad', { type: 'packBuy', villageId: village(r, f).id, key: 'wood', txId: 'pb' });
    const pack = st(r).market.packs.dad!;
    expect(pack.qty).toBe(PACK_UNITS);
    goto(r, t);
    const from = villageMarket(st(r), village(r, f).id)!;
    const to = villageMarket(st(r), village(r, t).id)!;
    const bonus = Math.min(0.5, skillEffects(st(r)).price);
    const pay = Math.floor(packPayout(from, to, 'wood', PACK_UNITS) * (1 + bonus));
    village(r, t).stock.coins = pay - 1;
    const before = snap(r, t);
    r.command('dad', { type: 'packDeliver', txId: 'd1' });
    expect(snap(r, t)).toBe(before);
    expect(st(r).market.packs.dad).toBeDefined();

    village(r, t).stock.coins = pay;
    const coins0 = st(r).coins;
    r.command('dad', { type: 'packDeliver', txId: 'd1' });
    expect(st(r).market.packs.dad).toBeUndefined();
    expect(st(r).coins - coins0).toBe(pay);
    expect(village(r, t).stock.coins).toBe(0);
    const after = snap(r, t);
    r.command('dad', { type: 'packDeliver', txId: 'd1' });
    expect(snap(r, t)).toBe(after);
  });

  it('route hints: each route says whether the destination can pay; funded routes rank first', () => {
    const g = createGame({ seed: 11 });
    for (const v of g.state.villages) v.stock.coins = 0;
    const all = packRoutes(g.state, undefined, 50);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((x) => x.funded === false)).toBe(true);
    const rich = g.state.villages[g.state.villages.length - 1]!;
    rich.stock.coins = 10_000;
    const ranked = packRoutes(g.state, undefined, 50);
    const firstUnfunded = ranked.findIndex((x) => !x.funded);
    const lastFunded = ranked.map((x) => x.funded).lastIndexOf(true);
    expect(ranked.some((x) => x.funded && x.to === rich.id)).toBe(true);
    if (firstUnfunded >= 0) expect(lastFunded).toBeLessThan(firstUnfunded);
  });
});
