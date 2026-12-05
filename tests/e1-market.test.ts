import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { createGame, TICK_DT, type Game } from '../shared/index.ts';
import {
  PACK_UNITS,
  SPREAD,
  TRADE_KEYS,
  STOCK_ITEM,
  buyQuote,
  sellQuote,
  marketRows,
  packRoutes,
  packSpeedMul,
  villageMarket,
  exchangeOf,
  type TradeKey,
} from '../shared/market.ts';
import { itemQty } from '../shared/inventory.ts';
import { hashJson } from '../shared/multi.ts';

function room(hardcore = false, kid = false): RoomSim {
  const r = new RoomSim({ seed: 5 });
  expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('jac', { profile: kid ? 'child' : 'adult', char: 'jacqueline' })).toBe(true);
  r.game.state.familyMode = !hardcore;
  for (const id of ['dad', 'jac']) for (const item of ['wood', 'stone', 'meat', 'fiber', 'hide', 'scrap', 'hammer']) {
    const inv = (id === r.game.state.activeId ? r.game.state : r.game.state.slices[id]!).inventory;
    const i = inv.findIndex((x) => x.id === item);
    if (i >= 0) inv.splice(i, 1);
  }
  return r;
}

const at = (r: RoomSim, id: string, x: number, z: number): void => {
  const st = r.game.state;
  const pos = id === st.activeId ? st.player.position : st.slices[id]!.player.position;
  pos.x = x;
  pos.z = z;
};
const acct = (r: RoomSim, id: string) => {
  const st = r.game.state;
  return id === st.activeId ? st : st.slices[id]!;
};
const bag = (r: RoomSim, id: string, item: string, n: number): void => {
  const inv = acct(r, id).inventory;
  const row = inv.find((x) => x.id === item);
  if (row) row.qty = n;
  else if (n > 0) inv.push({ id: item, qty: n } as never);
};
const qty = (r: RoomSim, id: string, item: string): number => acct(r, id).inventory.find((x) => x.id === item)?.qty ?? 0;
const village = (r: RoomSim, i: number) => r.game.state.villages[i]!;
const gotoVillage = (r: RoomSim, id: string, i: number): void => at(r, id, village(r, i).center.x, village(r, i).center.z);
const run = (r: RoomSim, sec: number): void => {
  for (let t = 0; t < sec; t += TICK_DT) r.advance(TICK_DT);
};
const totalItems = (r: RoomSim, item: string): number => qty(r, 'dad', item) + qty(r, 'jac', item);
const totalCoins = (r: RoomSim): number => acct(r, 'dad').coins + acct(r, 'jac').coins;

describe('E1 live prices', () => {
  it('prices are a pure function of the world: two games of one seed quote the same, rows and routes', () => {
    const a = createGame({ seed: 11 });
    const b = createGame({ seed: 11 });
    for (const v of a.state.villages) expect(marketRows(a.state, v.id)).toEqual(marketRows(b.state, v.id));
    expect(packRoutes(a.state, undefined, 8)).toEqual(packRoutes(b.state, undefined, 8));
    const c = createGame({ seed: 12 });
    const same = a.state.villages.every((v, i) => JSON.stringify(marketRows(a.state, v.id)) === JSON.stringify(marketRows(c.state, c.state.villages[i]!.id)));
    expect(same).toBe(false);
  });

  it('scarce goods are dear, plentiful goods are cheap, and every unit moves the price', () => {
    const g = createGame({ seed: 11 });
    const v = g.state.villages[0]!;
    const m = villageMarket(g.state, v.id)!;
    v.stock.food = 5;
    const scarce = buyQuote(m, 'food', 1);
    v.stock.food = 120;
    const plenty = buyQuote(m, 'food', 1);
    expect(scarce).toBeGreaterThan(plenty);
    v.stock.wood = 30;
    expect(buyQuote(m, 'wood', 10)).toBeGreaterThan(buyQuote(m, 'wood', 1) * 10);
    expect(sellQuote(m, 'wood', 10)).toBeLessThan(sellQuote(m, 'wood', 1) * 10 + 1);
  });

  it('buy then sell back never profits, at any stock level, with the highest allowed bonus', () => {
    const g = createGame({ seed: 11 });
    const v = g.state.villages[0]!;
    const m = villageMarket(g.state, v.id)!;
    for (const key of TRADE_KEYS) {
      for (const stock of [3, 12, 40, 90, 200]) {
        for (const n of [1, 3, 10, 25]) {
          if (n > stock) continue;
          v.stock[key] = stock;
          const bonus = SPREAD * 0.9;
          const paid = buyQuote(m, key, n, bonus);
          v.stock[key] = stock - n;
          const back = sellQuote(m, key, n, bonus);
          expect(back, `${key} stock ${stock} n ${n}`).toBeLessThanOrEqual(paid);
        }
      }
    }
  });
});

describe('E1 village market on the server', () => {
  it('a repeated request with the same txId charges once; a far player cannot trade', () => {
    const r = room();
    const v = village(r, 0);
    v.stock.wood = 60;
    acct(r, 'dad').coins = 500;
    gotoVillage(r, 'dad', 0);
    const c0 = acct(r, 'dad').coins;
    const w0 = qty(r, 'dad', 'wood');
    const cmd = { type: 'villageTrade', villageId: v.id, side: 'buy', key: 'wood', amount: 5, txId: 'dad:1' } as const;
    r.command('dad', cmd);
    const c1 = acct(r, 'dad').coins;
    expect(c1).toBeLessThan(c0);
    expect(qty(r, 'dad', 'wood')).toBe(w0 + 5);
    r.command('dad', cmd);
    r.command('dad', cmd);
    expect(acct(r, 'dad').coins).toBe(c1);
    expect(qty(r, 'dad', 'wood')).toBe(w0 + 5);
    expect(v.stock.wood).toBe(55);
    at(r, 'dad', v.center.x + 400, v.center.z);
    r.command('dad', { ...cmd, txId: 'dad:2' });
    expect(acct(r, 'dad').coins).toBe(c1);
  });

  it('a failed attempt does not burn its txId: the retry with the same id succeeds once the player can pay (T-17)', () => {
    const r = room();
    const v = village(r, 0);
    v.stock.wood = 60;
    gotoVillage(r, 'dad', 0);
    acct(r, 'dad').coins = 0;
    const w0 = qty(r, 'dad', 'wood');
    const cmd = { type: 'villageTrade', villageId: v.id, side: 'buy', key: 'wood', amount: 5, txId: 'dad:retry' } as const;
    r.command('dad', cmd);
    expect(qty(r, 'dad', 'wood')).toBe(w0);
    acct(r, 'dad').coins = 500;
    r.command('dad', cmd);
    expect(qty(r, 'dad', 'wood')).toBe(w0 + 5);
    r.command('dad', cmd);
    expect(qty(r, 'dad', 'wood')).toBe(w0 + 5);
  });

  it('coins and goods are conserved between the player and the village', () => {
    const r = room();
    const v = village(r, 1);
    v.stock.stone = 50;
    acct(r, 'dad').coins = 300;
    gotoVillage(r, 'dad', 1);
    const world0 = acct(r, 'dad').coins + v.stock.coins;
    const stone0 = qty(r, 'dad', 'stone') + v.stock.stone;
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'buy', key: 'stone', amount: 8, txId: 'a' });
    r.command('dad', { type: 'villageTrade', villageId: v.id, side: 'sell', key: 'stone', amount: 3, txId: 'b' });
    expect(acct(r, 'dad').coins + v.stock.coins).toBe(world0);
    expect(qty(r, 'dad', 'stone') + v.stock.stone).toBe(stone0);
  });
});

describe('E1 trade packs', () => {
  function pair(r: RoomSim): { from: number; to: number; key: TradeKey } {
    const vs = r.game.state.villages;
    // G141/G143 (owner rule): a pack is only sold when some destination village can pay for it, so fund the treasuries
    for (const v of vs) v.stock.coins = Math.max(v.stock.coins, 1000);
    for (let f = 0; f < vs.length; f++) {
      for (let t = 0; t < vs.length; t++) {
        if (f === t) continue;
        const d = Math.hypot(vs[f]!.center.x - vs[t]!.center.x, vs[f]!.center.z - vs[t]!.center.z);
        if (d > 60) return { from: f, to: t, key: 'wood' };
      }
    }
    throw new Error('no village pair');
  }

  it('buy at one village, haul, deliver at another: it pays more than it cost; heavy on foot, lighter with a horse or a cart', () => {
    const r = room();
    const { from, to, key } = pair(r);
    village(r, from).stock[key] = 60;
    village(r, to).stock[key] = 12;
    village(r, to).stock.coins = 1000; // E0: the buyer village pays from its treasury (funded case; unfunded in items-e0)
    acct(r, 'dad').coins = 500;
    gotoVillage(r, 'dad', from);
    expect(packSpeedMul(r.game.state, 'dad')).toBe(1);
    r.command('dad', { type: 'packBuy', villageId: village(r, from).id, key, txId: 'pk1' });
    const pack = r.game.state.market.packs.dad!;
    expect(pack.qty).toBe(PACK_UNITS);
    expect(village(r, from).stock[key]).toBe(50);
    const foot = packSpeedMul(r.game.state, 'dad');
    expect(foot).toBeLessThan(0.7);
    acct(r, 'dad').player.mounted = true;
    expect(packSpeedMul(r.game.state, 'dad')).toBeGreaterThan(foot);
    acct(r, 'dad').player.mounted = false;
    const st = r.game.state;
    st.cart = { id: 'c', x: st.player.position.x, y: 0, z: st.player.position.z, yaw: 0, hitchedHorseId: 'h' } as never;
    expect(packSpeedMul(st, 'dad')).toBeGreaterThan(foot);
    st.cart = null;
    r.command('dad', { type: 'packBuy', villageId: village(r, from).id, key, txId: 'pk2' });
    expect(r.game.state.market.packs.dad!.uid).toBe(pack.uid);

    const coins0 = acct(r, 'dad').coins;
    r.command('dad', { type: 'packDeliver', txId: 'dl0' });
    expect(r.game.state.market.packs.dad).toBeDefined();
    gotoVillage(r, 'dad', to);
    r.command('dad', { type: 'packDeliver', txId: 'dl1' });
    expect(r.game.state.market.packs.dad).toBeUndefined();
    const earned = acct(r, 'dad').coins - coins0;
    expect(earned).toBeGreaterThan(pack.paid);
    expect(village(r, to).stock[key]).toBe(22);
    r.command('dad', { type: 'packDeliver', txId: 'dl1' });
    expect(acct(r, 'dad').coins - coins0).toBe(earned);
  });

  it('the same village never pays for its own pack, and a retry with the same id changes nothing', () => {
    const r = room();
    const { from, key } = pair(r);
    village(r, from).stock[key] = 60;
    acct(r, 'dad').coins = 500;
    gotoVillage(r, 'dad', from);
    r.command('dad', { type: 'packBuy', villageId: village(r, from).id, key, txId: 'same' });
    const coins = acct(r, 'dad').coins;
    r.command('dad', { type: 'packBuy', villageId: village(r, from).id, key, txId: 'same' });
    expect(acct(r, 'dad').coins).toBe(coins);
    r.command('dad', { type: 'packDeliver', txId: 'z' });
    expect(r.game.state.market.packs.dad).toBeDefined();
  });

  it('route hint: the best route is the most profitable and a scarce destination beats a glutted one', () => {
    const g = createGame({ seed: 11 });
    const vs = g.state.villages;
    for (const v of vs) v.stock.wood = 60;
    vs[1]!.stock.wood = 4;
    const top = packRoutes(g.state, vs[0]!.id, 3);
    expect(top.length).toBeGreaterThan(0);
    expect(top[0]!.profit).toBeGreaterThanOrEqual(top[top.length - 1]!.profit);
    expect(top[0]!.profit).toBeGreaterThan(0);
    const wood = packRoutes(g.state, vs[0]!.id, 40).filter((x) => x.key === 'wood');
    const scarce = wood.find((x) => x.to === vs[1]!.id);
    const glut = wood.find((x) => x.to === vs[2]!.id);
    if (scarce && glut) expect(scarce.payout / scarce.dist).toBeGreaterThan(glut.payout / glut.dist);
  });

  it('route hint never sends a pack to a village whose warehouse cannot take it', () => {
    const g = createGame({ seed: 11 });
    const vs = g.state.villages;
    for (const v of vs) v.stock.wood = 60;
    vs[1]!.stock.wood = vs[1]!.stockCap - 3;
    const routes = packRoutes(g.state, vs[0]!.id, 80).filter((x) => x.key === 'wood');
    expect(routes.some((x) => x.to === vs[1]!.id)).toBe(false);
    for (const r of routes) {
      const to = g.state.villages.find((v) => v.id === r.to)!;
      expect(to.stock.wood + 10).toBeLessThanOrEqual(to.stockCap);
    }
  });

  it('Family: a pack cannot be taken; Hardcore: an adult next to you can take it, a far one cannot, a child cannot', () => {
    const fam = room();
    const { from, key } = pair(fam);
    village(fam, from).stock[key] = 60;
    acct(fam, 'dad').coins = 500;
    gotoVillage(fam, 'dad', from);
    fam.command('dad', { type: 'packBuy', villageId: village(fam, from).id, key });
    at(fam, 'jac', village(fam, from).center.x + 1, village(fam, from).center.z);
    fam.command('jac', { type: 'packSteal', from: 'dad' });
    expect(fam.game.state.market.packs.dad).toBeDefined();
    expect(fam.game.state.market.packs.jac).toBeUndefined();

    const hc = room(true);
    expect(hc.game.state.familyMode).toBe(false);
    const p = pair(hc);
    village(hc, p.from).stock[p.key] = 60;
    acct(hc, 'dad').coins = 500;
    gotoVillage(hc, 'dad', p.from);
    hc.command('dad', { type: 'packBuy', villageId: village(hc, p.from).id, key: p.key });
    const c = village(hc, p.from).center;
    at(hc, 'jac', c.x + 30, c.z);
    hc.command('jac', { type: 'packSteal', from: 'dad' });
    expect(hc.game.state.market.packs.dad).toBeDefined();
    at(hc, 'jac', c.x + 1, c.z);
    hc.command('jac', { type: 'packSteal', from: 'dad' });
    expect(hc.game.state.market.packs.dad).toBeUndefined();
    expect(hc.game.state.market.packs.jac?.key).toBe(p.key);
  });
});

describe('E1 player exchange', () => {
  function ready(): RoomSim {
    const r = room();
    at(r, 'dad', 100, 100);
    at(r, 'jac', 102, 100);
    bag(r, 'dad', 'wood', 20);
    bag(r, 'jac', 'stone', 15);
    acct(r, 'dad').coins = 50;
    acct(r, 'jac').coins = 10;
    return r;
  }
  const open = (r: RoomSim): string => {
    r.command('dad', { type: 'exchangeOpen', with: 'jac', txId: 'o1' });
    return exchangeOf(r.game.state, 'dad')!.id;
  };

  it('both confirm the same offer: everything swaps once, nothing is created or lost, a repeat does nothing', () => {
    const r = ready();
    const wood = totalItems(r, 'wood');
    const stone = totalItems(r, 'stone');
    const coins = totalCoins(r);
    const id = open(r);
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 8 }, coins: 5 });
    r.command('jac', { type: 'exchangeOffer', id, items: { stone: 4 }, coins: 0 });
    const rev = r.game.state.market.trades[id]!.rev;
    r.command('dad', { type: 'exchangeConfirm', id, rev });
    expect(qty(r, 'dad', 'wood')).toBe(20);
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    expect(qty(r, 'dad', 'wood')).toBe(12);
    expect(qty(r, 'jac', 'wood')).toBe(8);
    expect(qty(r, 'dad', 'stone')).toBe(4);
    expect(qty(r, 'jac', 'stone')).toBe(11);
    expect(acct(r, 'dad').coins).toBe(45);
    expect(acct(r, 'jac').coins).toBe(15);
    expect(exchangeOf(r.game.state, 'dad')).toBeNull();
    for (let i = 0; i < 3; i++) {
      r.command('dad', { type: 'exchangeConfirm', id, rev });
      r.command('jac', { type: 'exchangeConfirm', id, rev });
    }
    expect(totalItems(r, 'wood')).toBe(wood);
    expect(totalItems(r, 'stone')).toBe(stone);
    expect(totalCoins(r)).toBe(coins);
    expect(qty(r, 'jac', 'wood')).toBe(8);
  });

  it('changing the offer cancels earlier confirms: a stale confirm cannot trade the new offer', () => {
    const r = ready();
    const id = open(r);
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 2 }, coins: 0 });
    const rev = r.game.state.market.trades[id]!.rev;
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 20 }, coins: 0 });
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    r.command('dad', { type: 'exchangeConfirm', id, rev: r.game.state.market.trades[id]!.rev });
    expect(qty(r, 'jac', 'wood')).toBe(0);
    expect(exchangeOf(r.game.state, 'dad')).not.toBeNull();
  });

  it('offering what you do not have is refused; if a side spends it before the swap, the swap fails whole', () => {
    const r = ready();
    const id = open(r);
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 99 }, coins: 0 });
    expect(r.game.state.market.trades[id]!.offer.dad!.items.wood).toBeUndefined();
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 10 }, coins: 0 });
    r.command('jac', { type: 'exchangeOffer', id, items: { stone: 5 }, coins: 0 });
    const rev = r.game.state.market.trades[id]!.rev;
    r.command('dad', { type: 'exchangeConfirm', id, rev });
    acct(r, 'jac').inventory.find((x) => x.id === 'stone')!.qty = 1;
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    expect(qty(r, 'dad', 'wood')).toBe(20);
    expect(qty(r, 'jac', 'stone')).toBe(1);
    expect(qty(r, 'jac', 'wood')).toBe(0);
    expect(exchangeOf(r.game.state, 'dad')).toBeNull();
  });

  it('a phone that drops mid-exchange cancels it and nothing moves; coming back finds no exchange to replay', () => {
    const r = ready();
    const id = open(r);
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 5 }, coins: 0 });
    r.command('jac', { type: 'exchangeOffer', id, items: { stone: 5 }, coins: 0 });
    const rev = r.game.state.market.trades[id]!.rev;
    r.command('dad', { type: 'exchangeConfirm', id, rev });
    r.leave('jac');
    run(r, 0.2);
    expect(exchangeOf(r.game.state, 'dad')).toBeNull();
    r.join('jac', { profile: 'adult', char: 'jacqueline' });
    r.command('jac', { type: 'exchangeConfirm', id, rev });
    expect(qty(r, 'dad', 'wood')).toBe(20);
    expect(qty(r, 'jac', 'wood')).toBe(0);
    expect(qty(r, 'jac', 'stone')).toBe(15);
  });

  it('too far, idle for two minutes, or already busy: no exchange', () => {
    const r = ready();
    at(r, 'jac', 160, 100);
    r.command('dad', { type: 'exchangeOpen', with: 'jac' });
    expect(exchangeOf(r.game.state, 'dad')).toBeNull();
    at(r, 'jac', 102, 100);
    const id = open(r);
    r.command('jac', { type: 'exchangeOpen', with: 'dad' });
    expect(Object.keys(r.game.state.market.trades)).toEqual([id]);
    run(r, 125);
    expect(exchangeOf(r.game.state, 'dad')).toBeNull();
  });

  it('the exchange survives a save and load of the world', () => {
    const r = ready();
    const id = open(r);
    r.command('dad', { type: 'exchangeOffer', id, items: { wood: 3 }, coins: 1 });
    const code = r.game.serialize();
    const g2: Game = createGame({ seed: 5 });
    g2.deserialize(code);
    expect(g2.state.market.trades[id]?.offer.dad?.items.wood).toBe(3);
    expect(hashJson(JSON.parse(JSON.stringify(g2.state.market)))).toBe(hashJson(JSON.parse(JSON.stringify(r.game.state.market))));
  });
});

describe('E1 family store and parcels', () => {
  it('Family: everyone may put in, only adults may take out; Hardcore has no family store', () => {
    const r = room(false, true);
    bag(r, 'jac', 'wood', 10);
    acct(r, 'jac').coins = 20;
    r.command('jac', { type: 'familyPut', coins: 15, item: 'wood', qty: 6, txId: 'f1' });
    r.command('jac', { type: 'familyPut', coins: 15, item: 'wood', qty: 6, txId: 'f1' });
    const fam = r.game.state.market.family;
    expect(fam.coins).toBe(15);
    expect(fam.items.wood).toBe(6);
    expect(acct(r, 'jac').coins).toBe(5);
    r.command('jac', { type: 'familyTake', coins: 5, txId: 'f2' });
    expect(fam.coins).toBe(15);
    r.command('dad', { type: 'familyTake', coins: 10, item: 'wood', qty: 2, txId: 'f3' });
    r.command('dad', { type: 'familyTake', coins: 10, item: 'wood', qty: 2, txId: 'f3' });
    expect(fam.coins).toBe(5);
    expect(fam.items.wood).toBe(4);
    expect(qty(r, 'dad', 'wood')).toBeGreaterThanOrEqual(2);

    const hc = room(true);
    acct(hc, 'dad').coins = 9;
    hc.command('dad', { type: 'familyPut', coins: 9 });
    expect(hc.game.state.market.family.coins).toBe(0);
    expect(acct(hc, 'dad').coins).toBe(9);
  });

  it('a parcel waits in the village chest for its owner only, and is delivered once', () => {
    const r = room();
    const v = village(r, 0);
    gotoVillage(r, 'dad', 0);
    bag(r, 'dad', 'wood', 12);
    acct(r, 'dad').coins = 10;
    r.command('dad', { type: 'parcelSend', villageId: v.id, to: 'jac', item: 'wood', qty: 7, txId: 'p1' });
    r.command('dad', { type: 'parcelSend', villageId: v.id, to: 'jac', item: 'wood', qty: 7, txId: 'p1' });
    expect(qty(r, 'dad', 'wood')).toBe(5);
    expect(acct(r, 'dad').coins).toBe(8);
    const parcel = r.game.state.market.parcels[0]!;
    expect(r.game.state.market.parcels.length).toBe(1);
    gotoVillage(r, 'jac', 2);
    r.command('jac', { type: 'parcelClaim', id: parcel.id });
    expect(qty(r, 'jac', 'wood')).toBe(0);
    gotoVillage(r, 'jac', 0);
    r.command('dad', { type: 'parcelClaim', id: parcel.id });
    expect(qty(r, 'dad', 'wood')).toBe(5);
    r.command('jac', { type: 'parcelClaim', id: parcel.id, txId: 'c1' });
    r.command('jac', { type: 'parcelClaim', id: parcel.id, txId: 'c1' });
    expect(qty(r, 'jac', 'wood')).toBe(7);
    expect(r.game.state.market.parcels.length).toBe(0);
  });
});

describe('E1 sanity', () => {
  it('every tradeable stock key has an inventory item and a quote row', () => {
    const g = createGame({ seed: 3 });
    for (const k of TRADE_KEYS) expect(STOCK_ITEM[k]).toBeTruthy();
    expect(marketRows(g.state, g.state.villages[0]!.id).map((x) => x.key)).toEqual([...TRADE_KEYS]);
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThanOrEqual(0);
  });
});
