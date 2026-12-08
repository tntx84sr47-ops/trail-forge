/**
 * LEAD G-4: village needs board (shared/village-needs.ts). Each village wishes for goods it cannot make, pays a premium from
 * its own treasury, the wishes change every period (deterministic), only the progress is saved; stalls near the village sell
 * wished-for goods to villagers; coins are conserved (treasury -> players / tills), goods are used up by the village.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { NEED_COUNT, NEED_PERIOD, NEED_RELATION, needPool, needsView, villageNeeds } from '../shared/village-needs.ts';
import { shopOf, tickShops, type ShopBuild } from '../shared/shops.ts';
import { itemPrice } from '../shared/economy.ts';
import productionJson from '../data/production.json';
import { RECIPES } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const plain = (s: GameState, id: string, item: string) => acc(s, id).inventory.reduce((a, r) => a + (r.id === item && r.uid === undefined && r.g === undefined && r.dur === undefined ? r.qty : 0), 0);
let n = 0;
const tx = () => `n${n++}`;
function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  const v = s.villages[0]!;
  for (const id of ['dad', 'kid']) r.place(id, v.center.x, v.center.z);
  v.stock.coins = 2000;
  const w = villageNeeds(s, v.id)[0]!;
  addItem(acc(s, 'kid').inventory, w.item as never, 100);
  return { r, s, v, w };
}
const totalCoins = (s: GameState) => ['dad', 'kid'].reduce((a, id) => a + acc(s, id).coins, 0) + s.villages.reduce((a, v) => a + v.stock.coins, 0) + s.builds.reduce((a, b) => a + (shopOf(b)?.till ?? 0), 0);
const deliver = (r: RoomSim, who: string, villageId: string, item: string, qty: number, txId = tx()) => r.command(who, { type: 'needDeliver', villageId, item, qty, txId } as never).ok;

describe('G-4 village needs', () => {
  it('a village wishes only for goods it has no workshop for; pools differ by village; prices carry a premium', () => {
    const sites = (productionJson as { sites: Record<string, { recipe: string; where?: string[] }> }).sites;
    const ids = ['forest', 'lakeside', 'meadow', 'ridge'];
    const pools = ids.map((id) => needPool(id));
    for (const [i, id] of ids.entries()) {
      for (const s of Object.values(sites)) {
        const out = RECIPES.find((x) => x.id === s.recipe)?.output;
        if (s.where?.includes(id) && out) expect(pools[i], `${id} makes ${out}`).not.toContain(out);
      }
      expect(pools[i]!.length).toBeGreaterThanOrEqual(NEED_COUNT);
      for (const t of ['wood', 'stone', 'fiber', 'meat', 'hide', 'hammer']) expect(pools[i], `${id}: no trade good (counter loop)`).not.toContain(t);
    }
    expect(new Set(pools.map((p) => p.join())).size).toBeGreaterThan(1);
    const { s, v } = room();
    const list = villageNeeds(s, v.id);
    expect(list).toHaveLength(NEED_COUNT);
    expect(new Set(list.map((x) => x.item)).size).toBe(NEED_COUNT);
    for (const w of list) {
      expect(w.pay).toBeGreaterThan(w.fair);
      expect(w.fair).toBe(Math.max(1, Math.round(itemPrice(w.item))));
      expect(w.qty).toBeGreaterThanOrEqual(3);
    }
  });

  it('the list is stable inside a period and changes over periods (deterministic, nothing saved but progress)', () => {
    const { s, v } = room();
    const a = villageNeeds(s, v.id).map((x) => x.item).join();
    expect(villageNeeds(s, v.id, s.simTime + 10).map((x) => x.item).join()).toBe(a);
    const later = Array.from({ length: 8 }, (_, i) => villageNeeds(s, v.id, (i + 1) * NEED_PERIOD + 1).map((x) => x.item).join());
    expect(later.some((x) => x !== a)).toBe(true);
    expect((s.market as { needs?: unknown }).needs).toBeUndefined();
  });

  it('delivering pays from the treasury, uses the goods, fills the wish, raises the relation once; guards change nothing; coins conserved', () => {
    const { r, s, v, w } = room();
    const c0 = totalCoins(s);
    const rel0 = v.relations.player ?? 0;
    const kid0 = acc(s, 'kid').coins;
    expect(deliver(r, 'kid', v.id, 'axe', 1)).toBe(false); // not wished for
    expect(deliver(r, 'kid', v.id, w.item, w.qty + 1)).toBe(false); // more than wished
    v.stock.coins = w.pay - 1;
    expect(deliver(r, 'kid', v.id, w.item, 1)).toBe(false); // the village cannot pay
    expect(acc(s, 'kid').coins).toBe(kid0);
    v.stock.coins = 2000;
    const t = tx();
    expect(deliver(r, 'kid', v.id, w.item, 2, t)).toBe(true);
    expect(deliver(r, 'kid', v.id, w.item, 2, t)).toBe(false); // replay applies once
    expect(acc(s, 'kid').coins).toBe(kid0 + 2 * w.pay);
    expect(plain(s, 'kid', w.item)).toBe(98);
    expect(needsView(s, 'kid', v.id).needs.find((x) => x.item === w.item)).toMatchObject({ got: 2, have: 98, done: false });
    expect(deliver(r, 'kid', v.id, w.item, w.qty - 2)).toBe(true);
    expect(v.relations.player).toBe(Math.min(100, rel0 + NEED_RELATION));
    expect(deliver(r, 'kid', v.id, w.item, 1)).toBe(false); // filled
    expect(v.relations.player).toBe(Math.min(100, rel0 + NEED_RELATION));
    expect(totalCoins(s)).toBe(c0); // treasury -> kid only
    expect(checkInvariants(s)).toEqual([]);
    // far from the village: nothing moves
    r.place('kid', v.center.x + 900, v.center.z);
    const w2 = villageNeeds(s, v.id)[1]!;
    addItem(acc(s, 'kid').inventory, w2.item as never, 5);
    expect(deliver(r, 'kid', v.id, w2.item, 1)).toBe(false);
  });

  it('progress belongs to its period: a new period starts fresh', () => {
    const { r, s, v, w } = room();
    expect(deliver(r, 'kid', v.id, w.item, 1)).toBe(true);
    expect(villageNeeds(s, v.id)[0]!.got).toBe(1);
    s.simTime += NEED_PERIOD;
    expect(villageNeeds(s, v.id).every((x) => x.got === 0)).toBe(true);
  });

  it('a stall near the village sells a wished-for good to villagers at up to the wish price; stops at the wished amount', () => {
    const { r, s, v } = room();
    const w = villageNeeds(s, v.id)[0]!;
    expect(w).toBeTruthy();
    const b = { uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z, rot: 0, owner: 'dad', access: 'family' } as ShopBuild;
    s.builds.push(b);
    addItem(acc(s, 'dad').inventory, w.item as never, w.qty + 10);
    expect(r.command('dad', { type: 'shopOpen', uid: 'st1', txId: tx() } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'containerPut', uid: 'st1', item: w.item, qty: w.qty + 10, txId: tx() } as never).ok).toBe(true);
    expect(r.command('dad', { type: 'shopPrice', uid: 'st1', item: w.item, price: Math.min(w.pay, Math.round(w.fair * 2)) } as never).ok).toBe(true);
    const c0 = totalCoins(s);
    tickShops(s, { events: [] });
    for (let i = 0; i < 400; i++) {
      s.simTime += 60;
      if (s.simTime % NEED_PERIOD < 60) s.simTime += 60; // stay inside one period for the check
      tickShops(s, { events: [] });
      if (villageNeeds(s, v.id).find((x) => x.item === w.item)?.got === w.qty) break;
    }
    const now = villageNeeds(s, v.id).find((x) => x.item === w.item);
    if (now) expect(now.got).toBeLessThanOrEqual(w.qty);
    expect(shopOf(b)!.sold).toBeGreaterThan(0);
    expect(totalCoins(s)).toBe(c0);
    expect(checkInvariants(s)).toEqual([]);
  });
});

import { COUNCIL_LEVEL, PAY_MUL, standingOf } from '../shared/standing.ts';

describe('G-6 standing and the council seat', () => {
  const rel = (s: GameState, id: string, n: number) => { s.villages.find((v) => v.id === id)!.relations.player = n; };
  const council = (r: RoomSim, who: string, villageId: string, item: string, txId = tx()) => r.command(who, { type: 'needCouncil', villageId, item, txId } as never).ok;

  it('standing names the relation: 20 / 40 / 60 / 80; pay +10 % at Friend, +20 % at Trusted, a 4th wish at Trusted', () => {
    const { s, v } = room();
    const at = (n: number) => { rel(s, v.id, n); return standingOf(s, v.id); };
    expect([0, 19, 20, 39, 40, 59, 60, 79, 80, 100].map((n) => at(n).level)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(at(100).next).toBeNull();
    expect(at(10).next).toBe(20);
    rel(s, v.id, 0);
    const base = villageNeeds(s, v.id);
    expect(base).toHaveLength(NEED_COUNT);
    rel(s, v.id, 40);
    const friend = villageNeeds(s, v.id);
    expect(friend).toHaveLength(NEED_COUNT);
    expect(friend[0]!.pay).toBeGreaterThanOrEqual(base[0]!.pay);
    rel(s, v.id, 60);
    const trusted = villageNeeds(s, v.id);
    expect(trusted).toHaveLength(NEED_COUNT + 1);
    expect(trusted[0]!.pay).toBe(Math.max(trusted[0]!.fair + 1, Math.round(trusted[0]!.fair * 1.5 * PAY_MUL[3])));
  });

  it('only an Elder\'s friend sits on the council: chooses the first wish once per period; a stranger and a bad item are refused', () => {
    const { r, s, v } = room();
    const pool = needPool(v.id);
    const pick = pool[pool.length - 1]!;
    rel(s, v.id, COUNCIL_LEVEL * 20 - 1);
    expect(council(r, 'dad', v.id, pick)).toBe(false); // not yet
    rel(s, v.id, 80);
    expect(council(r, 'dad', v.id, 'axe')).toBe(false); // not in the pool
    const t = tx();
    expect(council(r, 'dad', v.id, pick, t)).toBe(true);
    expect(council(r, 'dad', v.id, pick, t)).toBe(false); // replay
    expect(council(r, 'dad', v.id, pool[0]!)).toBe(false); // once per period
    expect(villageNeeds(s, v.id)[0]!.item).toBe(pick);
    expect(needsView(s, 'dad', v.id).chosen).toBe(pick);
    // next period: the choice is gone, a new one can be made
    s.simTime += NEED_PERIOD;
    expect(needsView(s, 'dad', v.id).chosen).toBeNull();
    expect(council(r, 'dad', v.id, pool[0]!)).toBe(true);
    // the village loses standing: the council choice no longer applies (the list is the plain one again)
    const withSeat = villageNeeds(s, v.id).map((x) => x.item).join();
    rel(s, v.id, 10);
    expect(villageNeeds(s, v.id).map((x) => x.item).join()).not.toBe(withSeat);
  });
});
