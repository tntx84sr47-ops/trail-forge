/**
 * LEAD G-3: player stalls (shared/shops.ts). Owner opens a crate as a stall; price band; a second member buys (stale price,
 * poor, far, self, bag-full guards change nothing); the till is claimed in person; walk-in villagers pay from the village
 * treasury into the village stock (never above the catalog price, offline catch-up, empty treasury / full village stop it);
 * closing returns the till; the ledger stays exact; a child may own a stall.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { storeOf } from '../shared/container.ts';
import { SHOP_MAX_PER_MEMBER, npcCeiling, npcMax, rowFair, rowBand, rowKey, rowPrice, MAX_CATCHUP, NPC_PERIOD, fairPrice, priceBand, shopOf, shopView, tickShops, type ShopBuild } from '../shared/shops.ts';
import { STOCK_ITEM, TRADE_KEYS, buyQuote, villageMarket } from '../shared/market.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `s${n++}`;
function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const [i, id] of (['dad', 'kid'] as const).entries()) {
    r.place(id, v.center.x + i * 0.5, v.center.z + 20);
    acc(s, id).coins = 500;
    addItem(acc(s, id).inventory, 'wood' as never, 100);
    addItem(acc(s, id).inventory, 'rope' as never, 20);
  }
  const b = { uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z + 20, rot: 0, owner: 'dad', access: 'family' } as ShopBuild;
  s.builds.push(b);
  return { r, s, b, v };
}
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;

describe('G-3 player stall', () => {
  it('only the owner opens it; the shelf is the crate; price band holds; rename', () => {
    const { r, s, b } = room();
    expect(cmd(r, 'kid', { type: 'shopOpen', uid: 'st1' })).toBe(false); // not the owner
    expect(cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', name: '  <b>Dad</b>  stall ', txId: tx() })).toBe(true);
    expect(shopOf(b)!.name).toBe('bDad/b stall'); // < > stripped, spaces folded
    expect(cmd(r, 'dad', { type: 'shopOpen', uid: 'st1' })).toBe(false); // already open
    expect(cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 40, txId: tx() })).toBe(true);
    expect(storeOf(b).slots).toEqual([{ id: 'wood', qty: 40 }]);
    const { lo, hi } = priceBand('wood');
    expect(lo).toBeLessThan(fairPrice('wood'));
    expect(hi).toBeGreaterThan(fairPrice('wood'));
    expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'wood', price: lo - 1 })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'wood', price: hi + 1 })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'wood', price: 1.5 })).toBe(false);
    expect(cmd(r, 'kid', { type: 'shopPrice', uid: 'st1', item: 'wood', price: hi })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'wood', price: hi })).toBe(true);
    expect(shopOf(b)!.prices.wood).toBe(hi);
    expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'wood', price: 0 })).toBe(true);
    expect(shopOf(b)!.prices.wood).toBeUndefined();
    expect(cmd(r, 'dad', { type: 'shopRename', uid: 'st1', name: 'Wood Co' })).toBe(true);
    expect(shopView(s, 'kid', 'st1')).toMatchObject({ name: 'Wood Co', mine: false, rows: [{ item: 'wood', qty: 40, price: fairPrice('wood') }] });
  });

  it('a member buys: coins to the till, goods to the bag; guards change nothing; the till is claimed in person; ledger exact', () => {
    const { r, s, b } = room();
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 40, txId: tx() });
    const price = fairPrice('wood');
    const L0 = ledger(s);
    const buy = (who: string, extra: Record<string, unknown> = {}) => cmd(r, who, { type: 'shopBuy', uid: 'st1', item: 'wood', qty: 5, price, txId: tx(), ...extra });
    expect(buy('dad')).toBe(false); // self
    expect(buy('kid', { price: price + 1 })).toBe(false); // stale price
    expect(buy('kid', { qty: 41 })).toBe(false); // not enough on the shelf
    acc(s, 'kid').coins = price * 5 - 1;
    expect(buy('kid')).toBe(false); // too poor
    expect(shopOf(b)!.till).toBe(0);
    acc(s, 'kid').coins = 500;
    const woodBefore = itemQty(acc(s, 'kid').inventory, 'wood' as never);
    const t = `b${n++}`;
    expect(buy('kid', { txId: t })).toBe(true);
    expect(buy('kid', { txId: t })).toBe(false); // replay applies once
    expect(acc(s, 'kid').coins).toBe(500 - price * 5);
    expect(itemQty(acc(s, 'kid').inventory, 'wood' as never)).toBe(woodBefore + 5);
    expect(shopOf(b)).toMatchObject({ till: price * 5, sold: 5 });
    expect(storeOf(b).slots[0]!.qty).toBe(35);
    expect(cmd(r, 'kid', { type: 'shopTill', uid: 'st1', txId: tx() })).toBe(false); // not the owner
    const dadCoins = acc(s, 'dad').coins;
    expect(cmd(r, 'dad', { type: 'shopTill', uid: 'st1', txId: tx() })).toBe(true);
    expect(acc(s, 'dad').coins).toBe(dadCoins + price * 5);
    expect(shopOf(b)!.till).toBe(0);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('too far from the stall: nothing moves', () => {
    const { r, s, b } = room();
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 10, txId: tx() });
    r.place('kid', b.x + 30, b.z);
    expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'wood', qty: 1, price: fairPrice('wood'), txId: tx() })).toBe(false);
    expect(shopOf(b)!.sold).toBe(0);
    expect(acc(s, 'kid').coins).toBe(500);
  });

  it('a child may own a stall; at most SHOP_MAX_PER_MEMBER per member', () => {
    const { r, s } = room();
    for (let i = 0; i < SHOP_MAX_PER_MEMBER + 1; i++) s.builds.push({ uid: `k${i}`, id: 'crate', mat: 'wood', x: acc(s, 'kid').player.position.x, y: 0, z: acc(s, 'kid').player.position.z, rot: 0, owner: 'kid' } as never);
    const res = Array.from({ length: SHOP_MAX_PER_MEMBER + 1 }, (_, i) => cmd(r, 'kid', { type: 'shopOpen', uid: `k${i}`, txId: tx() }));
    expect(res).toEqual([true, true, true, false]);
  });

  it('walk-in villagers pay from the village treasury into its stock; never above the catalog price; offline catch-up; empty treasury stops it', () => {
    const { r, s, b, v } = room();
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
    const wood = STOCK_ITEM.wood;
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: wood, qty: 40, txId: tx() });
    const L0 = ledger(s);
    const price = npcCeiling(villageMarket(s, v.id)!, 'wood');
    cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: wood, price });
    const tickFor = (sec: number) => { s.simTime += sec; tickShops(s, { events: [] }); };
    tickFor(0); // first tick only starts the clock
    const w0 = v.stock.wood;
    const c0 = v.stock.coins;
    tickFor(NPC_PERIOD * 4);
    const sold = shopOf(b)!.sold;
    expect(sold).toBe(4); // one per period at the catalog price
    expect(v.stock.wood).toBe(w0 + 4);
    expect(v.stock.coins).toBe(c0 - 4 * price);
    expect(shopOf(b)!.till).toBe(4 * price);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    // above the catalog price: no walk-in sales at all
    cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: wood, price: price + 1 });
    tickFor(NPC_PERIOD * 10);
    expect(shopOf(b)!.sold).toBe(sold);
    // cheaper sells faster (half price = x1.5)
    cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: wood, price: priceBand(wood).lo });
    const ratio = priceBand(wood).lo / price;
    v.stock.coins = 1000; // (the village starts with only a few coins)
    v.stock.wood = 5;
    const before = shopOf(b)!.sold;
    tickFor(NPC_PERIOD * 6);
    expect(shopOf(b)!.sold - before).toBe(Math.floor((6 * (2 - ratio)) + 1e-9));
    // empty treasury: nothing sells, nothing is minted
    v.stock.coins = 0;
    const s1 = shopOf(b)!.sold;
    tickFor(NPC_PERIOD * 20);
    expect(shopOf(b)!.sold).toBe(s1);
    expect(shopOf(b)!.acc[wood]!).toBeLessThanOrEqual(2); // a blocked shelf saves no burst
    // a long offline gap is capped per tick
    v.stock.coins = 1e6;
    const s2 = shopOf(b)!.sold;
    tickFor(MAX_CATCHUP * 50);
    expect(shopOf(b)!.sold - s2).toBeLessThanOrEqual(Math.ceil((MAX_CATCHUP * 1.5) / NPC_PERIOD) + 2);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('villagers only buy the seven village goods, only near a village', () => {
    const { r, s, b } = room();
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'rope', qty: 10, txId: tx() });
    s.simTime += 5000;
    tickShops(s, { events: [] });
    expect(shopOf(b)!.sold).toBe(0); // rope is not a village trade good in v1
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 10, txId: tx() });
    b.x += 5000; // far from every village
    s.simTime += 5000;
    tickShops(s, { events: [] });
    expect(shopOf(b)!.sold).toBe(0);
  });

  it('closing a stall brings the till home and keeps the goods; a replay of open is refused', () => {
    const { r, s, b } = room();
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 10, txId: tx() });
    cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'wood', qty: 2, price: fairPrice('wood'), txId: tx() });
    const till = shopOf(b)!.till;
    const dad = acc(s, 'dad').coins;
    const L0 = ledger(s);
    expect(cmd(r, 'kid', { type: 'shopClose', uid: 'st1', txId: tx() })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopClose', uid: 'st1', txId: tx() })).toBe(true);
    expect(acc(s, 'dad').coins).toBe(dad + till);
    expect(shopOf(b)).toBeUndefined();
    expect(storeOf(b).slots[0]!.qty).toBe(8);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });

  it('no loop: a village never pays a stall more than its own counter charges (or the catalog price)', () => {
    const { s } = room();
    for (const v of s.villages) {
      const m = villageMarket(s, v.id)!;
      for (const key of TRADE_KEYS) {
        if ((m.stock[key] ?? 0) < 1) continue;
        expect(npcCeiling(m, key), `${v.id}:${key}`).toBeLessThanOrEqual(buyQuote(m, key, 1));
        expect(npcCeiling(m, key), `${v.id}:${key}`).toBeLessThanOrEqual(fairPrice(STOCK_ITEM[key]));
      }
    }
  });

  it('soak: 100 sim hours of restocking, repricing, buying and walk-ins keeps every coin and item (ledger exact, no minting)', () => {
    const { r, s, b } = room();
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
    const L0 = ledger(s);
    let seed = 7;
    const R = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    for (let h = 0; h < 100; h++) {
      cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: ['wood', 'stone', 'rope'][Math.floor(R() * 3)]!, qty: 1 + Math.floor(R() * 10), txId: tx() });
      cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: ['wood', 'stone'][Math.floor(R() * 2)]!, price: Math.max(1, Math.round(fairPrice('wood') * (0.4 + R() * 1.8))) });
      const item = ['wood', 'stone', 'rope'][Math.floor(R() * 3)]!;
      cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item, qty: 1 + Math.floor(R() * 3), price: shopOf(b)!.prices[item] ?? fairPrice(item), txId: tx() });
      for (let k = 0; k < 6; k++) { s.simTime += 600; tickShops(s, { events: [] }); } // an hour of play / offline
      if (R() < 0.3) cmd(r, 'dad', { type: 'shopTill', uid: 'st1', txId: tx() });
    }
    // shelf, till, village stock, bags and coins are all inside the ledger: every unit and coin is conserved
    expect(checkInvariants(s)).toEqual([]);
    expect(shopOf(b)!.sold).toBeGreaterThan(5);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });

  describe('G-3b graded and unique goods', () => {
    const AXE = { id: 'axe', qty: 1, uid: 'u-axe-1', g: 3, dur: 40, by: 'dad' } as never;
    function withAxe() {
      const x = room();
      acc(x.s, 'dad').inventory.push({ ...(AXE as object) } as never);
      cmd(x.r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
      expect(cmd(x.r, 'dad', { type: 'containerPut', uid: 'st1', item: 'axe', qty: 1, itemUid: 'u-axe-1', txId: tx() })).toBe(true);
      return x;
    }

    it('the catalog value grows with the grade and shrinks with wear; the band follows it', () => {
      const a = (g: number, dur?: number) => rowFair({ id: 'axe', g: g as never, dur, uid: 'x' });
      expect(a(3, 200)).toBeGreaterThan(a(0, 200));
      expect(a(2, 5)).toBeLessThan(a(2, 200));
      expect(a(2, 0)).toBeGreaterThanOrEqual(1);
      const { lo, hi } = rowBand({ id: 'axe', g: 3, dur: 40, uid: 'x' });
      expect(lo).toBeLessThan(hi);
      expect(rowKey({ id: 'axe', uid: 'x' })).toBe('u:x');
      expect(rowKey({ id: 'vegetables', g: 2 })).toBe('vegetables@2');
      expect(rowKey({ id: 'wood' })).toBe('wood');
    });

    it('a unique piece is sold as itself: uid, grade, wear and maker survive; the price key is dropped; ledger exact; replay once', () => {
      const { r, s, b } = withAxe();
      const row = storeOf(b).slots.find((x) => x.uid === 'u-axe-1')!;
      expect(row).toMatchObject({ g: 3, dur: 40, by: 'dad' });
      const price = rowPrice(shopOf(b)!, row);
      expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'axe', itemUid: 'u-axe-1', price: rowBand(row).hi })).toBe(true);
      expect(shopOf(b)!.prices['u:u-axe-1']).toBe(rowBand(row).hi);
      expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'axe', itemUid: 'nope', price: 5 })).toBe(false);
      expect(cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'axe', itemUid: 'u-axe-1', price: rowBand(row).hi + 1 })).toBe(false);
      expect(shopView(s, 'kid', 'st1')!.rows[0]).toMatchObject({ k: 'u:u-axe-1', u: 'u-axe-1', g: 3, price: rowBand(row).hi });
      acc(s, 'kid').coins = 500;
      const L0 = ledger(s);
      const buy = (extra: Record<string, unknown>) => cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'axe', itemUid: 'u-axe-1', qty: 1, txId: tx(), ...extra });
      expect(buy({ price })).toBe(false); // stale: the owner raised it
      expect(buy({ price: rowBand(row).hi, qty: 2 })).toBe(false); // one piece only
      const t = `u${n++}`;
      expect(buy({ price: rowBand(row).hi, txId: t })).toBe(true);
      expect(buy({ price: rowBand(row).hi, txId: t })).toBe(false); // replay
      expect(buy({ price: rowBand(row).hi })).toBe(false); // gone from the shelf
      const got = acc(s, 'kid').inventory.find((x) => x.uid === 'u-axe-1');
      expect(got).toMatchObject({ id: 'axe', g: 3, dur: 40, by: 'dad', qty: 1 });
      expect(storeOf(b).slots.some((x) => x.uid === 'u-axe-1')).toBe(false);
      expect(shopOf(b)).toMatchObject({ till: rowBand(row).hi, sold: 1 });
      expect(shopOf(b)!.prices['u:u-axe-1']).toBeUndefined();
      expect(acc(s, 'kid').coins).toBe(500 - rowBand(row).hi);
      expect(ledgerDiff(L0, ledger(s))).toEqual([]);
      expect(checkInvariants(s)).toEqual([]);
    });

    it('a graded stack (a good crop) sells at its grade value, arrives graded; a stale price changes nothing', () => {
      const { r, s, b } = room();
      acc(s, 'dad').inventory.push({ id: 'vegetables', qty: 6, g: 2 } as never);
      cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
      expect(cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'vegetables', qty: 6, g: 2, txId: tx() })).toBe(true);
      const row = storeOf(b).slots.find((x) => x.id === 'vegetables')!;
      expect(row).toMatchObject({ g: 2, qty: 6 });
      const price = rowPrice(shopOf(b)!, row);
      expect(price).toBe(rowFair({ id: 'vegetables', g: 2 }));
      acc(s, 'kid').coins = 500;
      const L0 = ledger(s);
      const k = acc(s, 'kid');
      expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'vegetables', g: 2, qty: 2, price: price + 1, txId: tx() })).toBe(false);
      expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'vegetables', g: 2, qty: 2, price, txId: tx() })).toBe(true);
      expect(k.inventory.find((x) => x.id === 'vegetables' && x.g === 2)).toMatchObject({ qty: 2 });
      expect(storeOf(b).slots.find((x) => x.id === 'vegetables')!.qty).toBe(4);
      expect(shopOf(b)!.till).toBeGreaterThanOrEqual(price * 2);
      expect(ledgerDiff(L0, ledger(s))).toEqual([]);
      expect(checkInvariants(s)).toEqual([]);
    });

    it('villagers still buy only plain trade goods, never a unique piece', () => {
      const { s, b } = withAxe();
      s.simTime += 5000;
      tickShops(s, { events: [] });
      expect(shopOf(b)!.sold).toBe(0);
      expect(storeOf(b).slots.some((x) => x.uid === 'u-axe-1')).toBe(true);
    });
  });
});
