/**
 * LEAD G-5: shop tiers (docs/design/GUILD-ECONOMY-1.md §0 owner decision 2: the tier is the shop's own upgrade level and each
 * upgrade also needs the owner's profession rank; no rent). Stall → Shop → Emporium: rank gate, materials from the bag, coins to
 * the village treasury (ledger: only the materials leave), more shelf rows (container cap follows, survives save and a closed
 * stall), more villagers walk in, from farther; replay applies once; only the owner, only at the stall, only an open stall.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { CONTAINER_SLOTS, migrateBuilds, slotsOf, storeOf } from '../shared/container.ts';
import { NPC_PERIOD, SHOP_TIERS, npcCeiling, ownerRank, shopOf, shopView, tickShops, tierOf, upgradeQuote, type ShopBuild } from '../shared/shops.ts';
import { STOCK_ITEM, villageMarket } from '../shared/market.ts';
import { PROF_RANK_XP } from '../shared/professions.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `t${n++}`;
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;
const setRank = (s: GameState, id: string, rank: number) => {
  s.skills ??= {} as never;
  (s.skills as Record<string, { xp?: Record<string, number> }>)[id] = { ...((s.skills as Record<string, object>)[id] ?? {}), xp: { smith: PROF_RANK_XP[rank]! } };
};
const MATS: Record<string, number> = { plank: 200, stone: 100, rope: 50, brick: 100, iron_rod: 30, cloth: 30, wood: 200 };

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
    for (const [k, q] of Object.entries(MATS)) addItem(acc(s, id).inventory, k as never, q);
  }
  const b = { uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z + 20, rot: 0, owner: 'dad', access: 'family' } as ShopBuild;
  s.builds.push(b);
  cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
  return { r, s, b, v };
}
const up = (r: RoomSim, who = 'dad', txId = tx()) => cmd(r, who, { type: 'shopUpgrade', uid: 'st1', txId });

describe('G-5 shop tiers', () => {
  it('the table: each tier has more shelves, more villagers, farther reach, a higher rank and a real cost', () => {
    expect(SHOP_TIERS.map((t) => t.key)).toEqual(['stall', 'shop', 'emporium']);
    expect(SHOP_TIERS[0]!.slots).toBe(CONTAINER_SLOTS);
    for (let i = 1; i < SHOP_TIERS.length; i++) {
      const a = SHOP_TIERS[i - 1]!;
      const t = SHOP_TIERS[i]!;
      expect(t.slots).toBeGreaterThan(a.slots);
      expect(t.foot).toBeGreaterThan(a.foot);
      expect(t.range).toBeGreaterThan(a.range);
      expect(t.rank).toBeGreaterThan(a.rank);
      expect(t.coins).toBeGreaterThan(0);
      expect(Object.keys(t.cost).length).toBeGreaterThan(0);
      expect(slotsOf({ shopLvl: i } as never)).toBe(t.slots); // the container cap is the same table
    }
  });

  it('rank gate: a novice cannot upgrade, a Journeyman builds a Shop, a Master an Emporium; then the top', () => {
    const { r, s, b } = room();
    expect(ownerRank(s, 'dad')).toBe(0);
    expect(up(r)).toBe(false);
    expect(tierOf(b)).toBe(0);
    setRank(s, 'dad', 2);
    expect(up(r)).toBe(true);
    expect(tierOf(b)).toBe(1);
    expect(up(r)).toBe(false); // Emporium needs Master
    setRank(s, 'dad', 4);
    expect(up(r)).toBe(true);
    expect(tierOf(b)).toBe(2);
    expect(upgradeQuote(s, b, 'dad')).toBeNull();
    expect(up(r)).toBe(false); // already the top tier
  });

  it('pays up front: materials leave the bag, coins go to the village treasury (nothing minted, nothing burned); replay once', () => {
    const { r, s, b, v } = room();
    setRank(s, 'dad', 2);
    const L0 = ledger(s);
    const c0 = acc(s, 'dad').coins;
    const t0 = v.stock.coins;
    const have0 = Object.fromEntries(Object.keys(SHOP_TIERS[1]!.cost).map((k) => [k, plainTotal(acc(s, 'dad').inventory, k)]));
    const id = tx();
    expect(up(r, 'dad', id)).toBe(true);
    expect(up(r, 'dad', id)).toBe(false); // the same tap twice
    const t = SHOP_TIERS[1]!;
    expect(acc(s, 'dad').coins).toBe(c0 - t.coins);
    expect(v.stock.coins).toBe(t0 + t.coins);
    for (const [k, q] of Object.entries(t.cost)) expect(plainTotal(acc(s, 'dad').inventory, k)).toBe(have0[k]! - q);
    // the ledger sees exactly the materials leave, no coin moved out of the world
    const diff = ledgerDiff(L0, ledger(s));
    expect(diff.length).toBe(Object.keys(t.cost).length);
    for (const k of Object.keys(t.cost)) expect(diff.join(' ')).toContain(k);
    expect(diff.join(' ')).not.toContain('coins');
    expect(checkInvariants(s)).toEqual([]);
    expect(tierOf(b)).toBe(1);
  });

  it('refused without the goods or coins, by another member, far away, or on a closed crate — nothing changes', () => {
    const { r, s, b } = room();
    setRank(s, 'dad', 4);
    setRank(s, 'kid', 4);
    expect(up(r, 'kid')).toBe(false); // not the owner
    acc(s, 'dad').coins = SHOP_TIERS[1]!.coins - 1;
    expect(up(r)).toBe(false); // too poor
    acc(s, 'dad').coins = 1000;
    const rope = plainTotal(acc(s, 'dad').inventory, 'rope');
    const planks = plainTotal(acc(s, 'dad').inventory, 'plank');
    acc(s, 'dad').inventory = acc(s, 'dad').inventory.filter((x) => x.id !== 'rope');
    expect(up(r)).toBe(false); // no rope
    expect(plainTotal(acc(s, 'dad').inventory, 'plank')).toBe(planks); // nothing taken on a refusal
    addItem(acc(s, 'dad').inventory, 'rope' as never, rope);
    r.place('dad', b.x + 30, b.z);
    expect(up(r)).toBe(false); // far
    r.place('dad', b.x + 1, b.z);
    cmd(r, 'dad', { type: 'shopClose', uid: 'st1', txId: tx() });
    expect(up(r)).toBe(false); // the stall is closed
    expect(tierOf(b)).toBe(0);
  });

  it('a child may upgrade her own stall with her own rank and goods', () => {
    const { r, s } = room();
    const v = s.villages[0]!;
    s.builds.push({ uid: 'kst', id: 'crate', mat: 'wood', x: v.center.x + 0.5, y: 0, z: v.center.z + 21, rot: 0, owner: 'kid', access: 'family' } as never);
    expect(cmd(r, 'kid', { type: 'shopOpen', uid: 'kst', txId: tx() })).toBe(true);
    setRank(s, 'kid', 2);
    expect(cmd(r, 'kid', { type: 'shopUpgrade', uid: 'kst', txId: tx() })).toBe(true);
    expect(tierOf(s.builds.find((x) => x.uid === 'kst'))).toBe(1);
  });

  it('more shelves: a Shop takes 16 rows, a stall only 12; the extra rows survive a save/load and a closed stall', () => {
    const { r, s, b } = room();
    // containerPut answers ok at the command layer even when the crate is full (a toast says so), so count the rows
    const put = (item: string) => {
      const k = storeOf(b).slots.length;
      cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item, qty: 1, txId: tx() });
      return storeOf(b).slots.length === k + 1;
    };
    // fill 12 distinct rows with simple goods from a wide catalog
    const goods = ['wood', 'stone', 'rope', 'plank', 'brick', 'iron_rod', 'cloth', 'fiber', 'hide', 'meat', 'scrap', 'bone', 'flour', 'bread', 'leather', 'charcoal'];
    for (const g of goods) addItem(acc(s, 'dad').inventory, g as never, 5);
    for (const g of goods.slice(0, 12)) expect(put(g)).toBe(true);
    expect(put(goods[12]!)).toBe(false); // a stall is full at 12
    setRank(s, 'dad', 2);
    expect(up(r)).toBe(true);
    for (const g of goods.slice(12, 16)) expect(put(g)).toBe(true);
    expect(storeOf(b).slots.length).toBe(16);
    migrateBuilds(s); // load path keeps the upgraded shelf
    expect(storeOf(b).slots.length).toBe(16);
    cmd(r, 'dad', { type: 'shopClose', uid: 'st1', txId: tx() });
    migrateBuilds(s);
    expect(storeOf(b).slots.length).toBe(16); // the shelves belong to the building
    expect(cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() })).toBe(true);
    expect(tierOf(b)).toBe(1); // reopened as a Shop, not a stall
  });

  it('more villagers walk in: a Shop sells 1.5x, an Emporium 2x what a stall sells in the same time; from farther away', () => {
    const sold = (lvl: number, dz = 20) => {
      const { r, s, b, v } = room();
      b.shopLvl = lvl;
      b.z = v.center.z - dz; // north of the lake village: away from the meadow village
      r.place('dad', b.x, b.z);
      cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: STOCK_ITEM.wood, qty: 100, txId: tx() });
      cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: STOCK_ITEM.wood, price: npcCeiling(villageMarket(s, v.id)!, 'wood') });
      v.stock.coins = 1e6;
      s.simTime += 0;
      tickShops(s, { events: [] });
      s.simTime += NPC_PERIOD * 8;
      tickShops(s, { events: [] });
      return shopOf(b)!.sold;
    };
    expect(sold(0)).toBe(8);
    expect(sold(1)).toBe(12);
    expect(sold(2)).toBe(16);
    const { v } = room();
    const far = v.radius + SHOP_TIERS[0]!.range + 10; // beyond a stall's reach, inside a Shop's
    expect(sold(0, far)).toBe(0);
    expect(sold(1, far)).toBe(12);
  });

  it('the window read model: tier, shelf count, the next step with what is still missing (owner only)', () => {
    const { s, b } = room();
    const mine = shopView(s, 'dad', 'st1')!;
    expect(mine).toMatchObject({ tier: 0, tierKey: 'stall', slots: 12, foot: 1 });
    expect(mine.upgrade).toMatchObject({ tier: 1, key: 'shop', rank: 2, haveRank: 0, ok: false });
    expect(mine.upgrade!.items.every((x) => x.have >= x.need)).toBe(true);
    expect(shopView(s, 'kid', 'st1')!.upgrade).toBeNull();
    setRank(s, 'dad', 2);
    expect(shopView(s, 'dad', 'st1')!.upgrade!.ok).toBe(true);
    expect(tierOf(b)).toBe(0);
  });
});
