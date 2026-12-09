/**
 * LEAD G-5c: work shifts. A member at a counter calls villagers in (keeper-like) and learns the trade of the goods sold; a member in a
 * workshop crew speeds a job and learns the recipe's trade; shifts stop at rank 3, need the member online and close, end each other,
 * and never move a coin or an item beyond normal production (ledger exact).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { NPC_PERIOD, fairPrice, npcCeiling, shopOf, tickShops, type ShopBuild } from '../shared/shops.ts';
import { STOCK_ITEM, villageMarket } from '../shared/market.ts';
import { ensureProd, tickJobs } from '../shared/production.ts';
import { PROF_RANK_XP, profXp } from '../shared/professions.ts';
import { SHIFT_RANK_CAP, itemProf, standerOf } from '../shared/shop-work.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `w${n++}`;
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;
/** Skills are keyed by character: dad plays 'hero', kid plays 'jacqueline'. */
const CH: Record<string, string> = { dad: 'hero', kid: 'jacqueline' };
const xp = (s: GameState, pid: string, p: string) => (profXp(s, CH[pid]!) as Record<string, number>)[p] ?? 0;

function room() {
  const r = new RoomSim({ seed: 4 });
  for (const id of ['dad', 'kid']) r.join(id, { profile: id === 'kid' ? 'child' : 'adult', char: CH[id] } as never);
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const n of s.npcs) if (n.villageId === v.id && n.profession === 'lumberjack') n.profession = 'mason' as never;
  for (const [i, id] of (['dad', 'kid'] as const).entries()) {
    r.place(id, v.center.x + i * 0.5, v.center.z);
    acc(s, id).coins = 1000;
    addItem(acc(s, id).inventory, 'wood' as never, 300);
    addItem(acc(s, id).inventory, 'rope' as never, 20);
  }
  s.builds.push({ uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z, rot: 0, owner: 'dad', access: 'family' } as ShopBuild);
  cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
  return { r, s, v };
}
const stock = (r: RoomSim, s: GameState, v: { id: string }, qty: number) => {
  cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: STOCK_ITEM.wood, qty, txId: tx() });
  cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: STOCK_ITEM.wood, price: npcCeiling(villageMarket(s, v.id)!, 'wood') });
  const m = villageMarket(s, v.id)!;
  m.stock.coins = 1e6;
  m.stock.wood = 0;
};
const run = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += 30) {
    s.simTime += Math.min(30, sec - t);
    tickShops(s, { events: [] });
  }
};

describe('G-5c counter shift', () => {
  it('standing at the counter trains the trade of what sells and calls more villagers than an empty counter', () => {
    const a = room();
    stock(a.r, a.s, a.v, 200);
    run(a.s, 0); // settle the clock
    tickShops(a.s, { events: [] });
    const L0 = ledger(a.s);
    expect(cmd(a.r, 'dad', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    expect(standerOf(a.s, a.s.builds.find((b) => b.uid === 'st1')!)).toBe('dad');
    run(a.s, NPC_PERIOD * 20);
    const soldStand = shopOf(a.s.builds.find((b) => b.uid === 'st1'))!.sold;
    expect(ledgerDiff(L0, ledger(a.s))).toEqual([]);
    expect(soldStand).toBeGreaterThan(0);
    expect(itemProf('wood')).toBe('woodcutter');
    expect(xp(a.s, 'dad', 'woodcutter')).toBe(soldStand);

    const b = room();
    stock(b.r, b.s, b.v, 200);
    tickShops(b.s, { events: [] });
    run(b.s, NPC_PERIOD * 20);
    const soldEmpty = shopOf(b.s.builds.find((x) => x.uid === 'st1'))!.sold;
    expect(soldStand).toBeGreaterThan(soldEmpty);
    expect(xp(b.s, 'dad', 'woodcutter')).toBe(0);
  });
  it('a family buyer served by the member at the counter trains him, never the buyer; offline or away earns nothing', () => {
    const { r, s } = room();
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'rope', qty: 10, txId: tx() });
    expect(cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(true); // the kid stands at dad's shop (family access)
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true })).toBe(false); // taken
    const price = fairPrice('rope');
    // the kid cannot buy at the shop he serves in this test, so the owner's family buyer is a second kid-less member: dad stands, kid buys instead
    cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: false });
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'rope', qty: 3, price, txId: tx() })).toBe(true);
    const prof = itemProf('rope');
    expect(prof).toBeTruthy();
    expect(xp(s, 'dad', prof!)).toBe(3);
    expect(xp(s, 'kid', prof!) ?? 0).toBe(0);
    r.place('dad', s.builds.find((b) => b.uid === 'st1')!.x + 30, s.builds.find((b) => b.uid === 'st1')!.z); // walked away
    expect(cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'rope', qty: 1, price, txId: tx() })).toBe(true);
    expect(xp(s, 'dad', prof!)).toBe(3);
  });
  it('stops at the cap rank; bad input is refused; a far member cannot stand', () => {
    const { r, s } = room();
    (s.skills as Record<string, { xp?: Record<string, number> }>)['hero']!.xp = { woodcutter: PROF_RANK_XP[SHIFT_RANK_CAP]! - 1 };
    cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true });
    cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 20, txId: tx() });
    cmd(r, 'kid', { type: 'shopBuy', uid: 'st1', item: 'wood', qty: 10, price: fairPrice('wood'), txId: tx() });
    expect(xp(s, 'dad', 'woodcutter')).toBe(PROF_RANK_XP[SHIFT_RANK_CAP]!);
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'nope', on: true })).toBe(false);
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: 'yes' })).toBe(false);
    r.place('kid', s.builds[0]!.x + 30, s.builds[0]!.z);
    expect(cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(false);
  });
});

describe('G-5c workshop shift', () => {
  const site = (s: GameState) => `sawmill:${s.villages[0]!.id}`;
  const work = (s: GameState, sec: number) => {
    for (let t = 0; t < sec; t += 10) {
      s.simTime += Math.min(10, sec - t);
      tickJobs(s, { events: [] });
    }
  };
  it('a helper speeds the job and learns the trade; leaving or going offline stops it; one post at a time', () => {
    const base = room();
    ensureProd(base.s);
    expect(cmd(base.r, 'dad', { type: 'jobStart', site: site(base.s), units: 150, txId: tx() })).toBe(true);
    work(base.s, 100);
    const done0 = ensureProd(base.s).jobs[0]!.done;

    const h = room();
    ensureProd(h.s);
    expect(cmd(h.r, 'dad', { type: 'jobStart', site: site(h.s), units: 150, txId: tx() })).toBe(true);
    const L0 = ledger(h.s);
    expect(cmd(h.r, 'kid', { type: 'jobShift', site: site(h.s), on: true })).toBe(true);
    work(h.s, 100);
    const j = ensureProd(h.s).jobs[0]!;
    expect(j.done).toBeGreaterThan(done0);
    expect(xp(h.s, 'kid', 'smith')).toBe(Math.min(j.done, PROF_RANK_XP[SHIFT_RANK_CAP]!));
    expect(ledgerDiff(L0, ledger(h.s)).filter((d) => !/plank|wood/.test(JSON.stringify(d)))).toEqual([]); // coins exact; planks are made from the reserved wood
    // a counter shift ends the workshop shift and the other way round
    expect(cmd(h.r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    expect(ensureProd(h.s).shift?.['kid']).toBeUndefined();
    const before = ensureProd(h.s).jobs[0]!.done;
    const x0 = xp(h.s, 'kid', 'smith');
    work(h.s, 60);
    const withoutHelp = ensureProd(h.s).jobs[0]!.done - before;
    expect(xp(h.s, 'kid', 'smith')).toBe(x0);
    expect(withoutHelp).toBeLessThan(j.done); // no helper: slower than the helped 100 s
    // going offline drops the post
    expect(cmd(h.r, 'kid', { type: 'jobShift', site: site(h.s), on: true })).toBe(true);
    h.s.players['kid']!.online = false;
    work(h.s, 20);
    expect(ensureProd(h.s).shift?.['kid']).toBeUndefined();
  });
  it('far from the village or an unknown site is refused; XP stops at the cap', () => {
    const { r, s } = room();
    ensureProd(s);
    expect(cmd(r, 'kid', { type: 'jobShift', site: 'sawmill:nowhere', on: true })).toBe(false);
    (s.skills as Record<string, { xp?: Record<string, number> }>)['jacqueline']!.xp = { smith: PROF_RANK_XP[SHIFT_RANK_CAP]! };
    cmd(r, 'dad', { type: 'jobStart', site: site(s), units: 10, txId: tx() });
    expect(cmd(r, 'kid', { type: 'jobShift', site: site(s), on: true })).toBe(true);
    work(s, 200);
    expect(xp(s, 'kid', 'smith')).toBe(PROF_RANK_XP[SHIFT_RANK_CAP]!);
    r.place('kid', s.villages[0]!.center.x + 5000, s.villages[0]!.center.z);
    expect(cmd(r, 'kid', { type: 'jobShift', site: site(s), on: true })).toBe(false);
  });
});
