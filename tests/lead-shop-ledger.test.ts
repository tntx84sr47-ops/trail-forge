/**
 * LEAD G-9: the shop Ledger (docs/design/GUILD-ECONOMY-1.md §4.9 "one tap Ledger screen shows income, costs and goods sold in
 * plain language"). The book counts what villagers and the family paid, the shopkeeper's share, upgrade coins and materials,
 * and units per item; `shopLedger` sums every shop of a member; counters never move a coin (ledger exact).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { NPC_PERIOD, SHOP_TIERS, fairPrice, npcCeiling, shopLedger, shopOf, tickShops, type ShopBuild } from '../shared/shops.ts';
import { STOCK_ITEM, villageMarket } from '../shared/market.ts';
import { PROF_RANK_XP } from '../shared/professions.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `l${n++}`;
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const [i, id] of (['dad', 'kid'] as const).entries()) {
    r.place(id, v.center.x + i * 0.5, v.center.z + 20);
    acc(s, id).coins = 1000;
    for (const [k, q] of Object.entries({ wood: 200, plank: 100, stone: 50, rope: 20 })) addItem(acc(s, id).inventory, k as never, q);
  }
  const b = { uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z + 20, rot: 0, owner: 'dad', access: 'family' } as ShopBuild;
  s.builds.push(b);
  cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
  return { r, s, b, v };
}

describe('G-9 shop ledger', () => {
  it('counts family buys, villager buys, the keeper share and the upgrade; sums match the till and coins; nothing moves', () => {
    const { r, s, b, v } = room();
    (s.skills as Record<string, unknown>)['dad'] = { xp: { smith: PROF_RANK_XP[2]! } };
    expect(cmd(r, 'dad', { type: 'shopUpgrade', uid: 'st1', txId: tx() })).toBe(true);
    expect(cmd(r, 'dad', { type: 'shopHire', uid: 'st1', txId: tx() })).toBe(true);
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: STOCK_ITEM.wood, qty: 100, txId: tx() });
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'rope', qty: 10, txId: tx() });
    const price = fairPrice('rope');
    expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'rope', qty: 3, price, txId: tx() })).toBe(true);
    cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: STOCK_ITEM.wood, price: npcCeiling(villageMarket(s, v.id)!, 'wood') });
    v.stock.coins = 1e6;
    v.stock.wood = 0;
    tickShops(s, { events: [] });
    const L0 = ledger(s);
    s.simTime += NPC_PERIOD * 10;
    tickShops(s, { events: [] });
    expect(ledgerDiff(L0, ledger(s))).toEqual([]); // the book is only counters
    const d = shopLedger(s, 'dad');
    const sh = shopOf(b)!;
    expect(d.fam).toBe(3 * price);
    expect(d.famN).toBe(3);
    expect(d.npcN).toBeGreaterThan(0);
    expect(d.cut).toBeGreaterThan(0);
    expect(d.income).toBe(d.npc + d.fam);
    expect(d.till).toBe(sh.till);
    expect(d.income).toBe(sh.till); // nothing taken from the till yet: everything earned is still there
    expect(d.sold).toBe(d.npcN + d.famN);
    expect(d.earlier).toBe(0);
    expect(d.up).toBe(SHOP_TIERS[1]!.coins);
    expect(d.upMat).toEqual(SHOP_TIERS[1]!.cost);
    expect(d.net).toBe(d.income - d.up);
    expect(d.top[0]).toEqual({ item: STOCK_ITEM.wood, n: d.npcN });
    expect(d.top[1]).toEqual({ item: 'rope', n: 3 });
    expect(shopLedger(s, 'kid').shops).toEqual([]); // the kid owns no shop
  });

  it('sums every shop of the owner; a shop from before the book shows its old sales as "earlier"', () => {
    const { r, s, b, v } = room();
    s.builds.push({ uid: 'st2', id: 'crate', mat: 'wood', x: v.center.x + 2, y: 0, z: v.center.z + 20, rot: 0, owner: 'dad', access: 'family' } as never);
    cmd(r, 'dad', { type: 'shopOpen', uid: 'st2', txId: tx() });
    shopOf(b)!.sold = 7; // an old save: sold, but no book
    shopOf(b)!.till = 30;
    const d = shopLedger(s, 'dad');
    expect(d.shops.map((x) => x.uid).sort()).toEqual(['st1', 'st2']);
    expect(d.earlier).toBe(7);
    expect(d.till).toBe(30);
  });
});
