/**
 * LEAD G-5b: the hired shopkeeper (docs/design/GUILD-ECONOMY-1.md §4.7). An adult villager (never a child, an elder or a guard)
 * stands at a Shop or an Emporium (not a stall): ×1.5 walk-ins; his wage is 10 % of what villagers pay, which simply stays with
 * his village (the till never pays out, nothing minted: ledger exact). He works no production shift, gets no council task, walks
 * to the counter; he leaves when the shop closes / he is knocked out; only the owner hires and lets go.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ledger, ledgerDiff, checkInvariants } from '../shared/invariants.ts';
import { KEEPER_CUT, KEEPER_FOOT, NPC_PERIOD, keeperCandidate, npcCeiling, shopOf, shopView, tickShops, type ShopBuild } from '../shared/shops.ts';
import { isKeeper, keeperSpot, keeperStep } from '../shared/shop-keeper.ts';
import { canWork } from '../shared/production.ts';
import { STOCK_ITEM, villageMarket } from '../shared/market.ts';
import type { GameState, NpcState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `k${n++}`;
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;

function room(lvl = 1) {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const [i, id] of (['dad', 'kid'] as const).entries()) {
    r.place(id, v.center.x + i * 0.5, v.center.z + 20);
    acc(s, id).coins = 500;
    addItem(acc(s, id).inventory, 'wood' as never, 200);
  }
  const b = { uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z + 20, rot: 0, owner: 'dad', access: 'family', shopLvl: lvl } as ShopBuild;
  s.builds.push(b);
  cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
  return { r, s, b, v };
}
const hire = (r: RoomSim, who = 'dad', txId = tx()) => cmd(r, who, { type: 'shopHire', uid: 'st1', txId });
const npc = (s: GameState, id: string | undefined) => s.npcs.find((x) => x.id === id) as NpcState;

describe('G-5b shopkeeper', () => {
  it('hire: only the owner, only a Shop or better, an adult of the village (a trader first); once per tap', () => {
    const stall = room(0);
    expect(hire(stall.r)).toBe(false); // a plain stall has no counter
    const { r, s, b, v } = room(1);
    expect(hire(r, 'kid')).toBe(false); // not the owner
    const id = tx();
    expect(hire(r, 'dad', id)).toBe(true);
    expect(hire(r, 'dad', id)).toBe(false); // replay
    const k = npc(s, shopOf(b)!.keeper);
    expect(k.villageId).toBe(v.id);
    expect(['child', 'elder', 'guard']).not.toContain(k.profession);
    expect(k.role).not.toBe('child');
    if (s.npcs.some((x) => x.villageId === v.id && x.profession === 'trader' && x.hiredT <= 0)) expect(k.profession).toBe('trader');
    expect(isKeeper(k)).toBe(true);
    expect(hire(r)).toBe(false); // already has one
  });

  it('a keeper works one job: no production crew, and the next shop gets someone else', () => {
    const { r, s, b, v } = room(1);
    hire(r);
    const k = npc(s, shopOf(b)!.keeper);
    expect(canWork(k)).toBe(false);
    const b2 = { ...b, uid: 'st2', x: b.x + 2, shop: undefined } as ShopBuild;
    delete (b2 as { shop?: unknown }).shop;
    s.builds.push(b2);
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st2', txId: tx() });
    const other = keeperCandidate(s, b2);
    expect(other?.id).not.toBe(k.id);
    expect(other?.villageId).toBe(v.id);
  });

  it('more walk-ins (×1.5) and his 10% stays with his village: the till never pays out; ledger exact', () => {
    const sold = (withKeeper: boolean) => {
      const { r, s, b, v } = room(1);
      if (withKeeper) expect(hire(r)).toBe(true);
      cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: STOCK_ITEM.wood, qty: 150, txId: tx() });
      const price = npcCeiling(villageMarket(s, v.id)!, 'wood');
      cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: STOCK_ITEM.wood, price });
      v.stock.coins = 1e6;
      v.stock.wood = 0; // room in the village for everything the stall can sell
      const L0 = ledger(s);
      tickShops(s, { events: [] });
      const c0 = v.stock.coins;
      s.simTime += NPC_PERIOD * 8;
      tickShops(s, { events: [] });
      expect(ledgerDiff(L0, ledger(s))).toEqual([]);
      expect(checkInvariants(s)).toEqual([]);
      const sh = shopOf(b)!;
      return { sold: sh.sold, till: sh.till, paid: c0 - v.stock.coins, price };
    };
    const a = sold(false);
    const k = sold(true);
    expect(a.sold).toBe(12); // a Shop alone: ×1.5
    expect(k.sold).toBe(Math.round(12 * KEEPER_FOOT)); // with the keeper: ×1.5 more
    expect(a.till).toBe(a.sold * a.price);
    const gross = k.sold * k.price;
    expect(k.till).toBe(gross - Math.floor(gross * KEEPER_CUT)); // his share never reaches the till
    expect(k.paid).toBe(k.till); // the village pays only what the till got: the share stays home
    expect(k.till).toBeGreaterThan(a.till); // still worth it for the owner
  });

  it('he walks to the counter and stands facing the street; the village sim leaves him alone', () => {
    const { r, s, b } = room(1);
    hire(r);
    const k = npc(s, shopOf(b)!.keeper);
    k.x = b.x + 15;
    k.z = b.z + 5;
    for (let i = 0; i < 400; i++) keeperStep(s, k, 0.05, () => 0);
    const spot = keeperSpot(b);
    expect(Math.hypot(k.x - spot.x, k.z - spot.z)).toBeLessThan(0.4);
    expect(['idle', 'work']).toContain(k.anim);
    // the room's own tick keeps him there too (create-game hook + sim skip)
    r.advance(6);
    expect(Math.hypot(k.x - spot.x, k.z - spot.z)).toBeLessThan(0.6);
    expect(keeperStep(s, s.npcs.find((x) => !isKeeper(x))!, 0.1, () => 0)).toBe(false);
  });

  it('let go / shop closed / knocked out: he goes home and the flag is gone; the owner is told when he had to leave', () => {
    const { r, s, b } = room(1);
    hire(r);
    let k = npc(s, shopOf(b)!.keeper);
    expect(cmd(r, 'kid', { type: 'shopFire', uid: 'st1', txId: tx() })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopFire', uid: 'st1', txId: tx() })).toBe(true);
    expect(isKeeper(k)).toBe(false);
    expect(shopOf(b)!.keeper).toBeUndefined();
    hire(r);
    k = npc(s, shopOf(b)!.keeper);
    k.knockedOutT = 5;
    const ev: { type: string; key?: string; pid?: string }[] = [];
    tickShops(s, { events: ev as never });
    expect(shopOf(b)!.keeper).toBeUndefined();
    expect(isKeeper(k)).toBe(false);
    expect(ev.some((e) => e.key === 'toast.shop_keeper_left' && e.pid === 'dad')).toBe(true);
    k.knockedOutT = 0;
    hire(r);
    k = npc(s, shopOf(b)!.keeper);
    cmd(r, 'dad', { type: 'shopClose', uid: 'st1', txId: tx() });
    expect(isKeeper(k)).toBe(false);
    // a stale flag on an NPC with no shop behind it is cleared on the next tick
    (k as NpcState & { shopKeep?: string }).shopKeep = 'nope';
    tickShops(s, { events: [] });
    expect(isKeeper(k)).toBe(false);
  });

  it('the window read model: the owner sees the keeper and whether someone is free', () => {
    const { r, s } = room(1);
    expect(shopView(s, 'dad', 'st1')).toMatchObject({ keeper: null, canHire: true });
    hire(r);
    const v = shopView(s, 'dad', 'st1')!;
    expect(v.keeper?.profession).toBeTruthy();
    expect(v.foot).toBe(1.5 * KEEPER_FOOT);
    expect(shopView(s, 'kid', 'st1')!.canHire).toBe(false);
  });
});
