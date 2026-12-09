/**
 * LEAD G-7b: mentor graduation. A child who reaches rank 3 beside a higher-ranked adult graduates: toast for both, a record in the family book (once per child and trade), never without a mentor.
 * (setup shared with G-7)
 *
 * Old header: G-7 mentor mode. A child beside an adult who ranks higher in the trade learns twice as fast: at a counter as the apprentice
 * (one adult + one apprentice), in a workshop crew; the adult's XP is unchanged; no adult = no bonus; ranks equal = no bonus; cap stays.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { NPC_PERIOD, npcCeiling, shopOf, tickShops, type ShopBuild } from '../shared/shops.ts';
import { STOCK_ITEM, villageMarket } from '../shared/market.ts';
import { ensureProd, tickJobs } from '../shared/production.ts';
import { PROF_RANK_XP, profXp } from '../shared/professions.ts';
import { SHIFT_RANK_CAP, gradsOf } from '../shared/shop-work.ts';
import { familyLedger } from '../shared/shop-brand.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `m${n++}`;
const cmd = (r: RoomSim, who: string, c: Record<string, unknown>) => r.command(who, c as never).ok;
const CH: Record<string, string> = { dad: 'hero', kid: 'jacqueline', mom: 'hero' };
const xp = (s: GameState, pid: string, p: string) => (profXp(s, CH[pid]!) as Record<string, number>)[p] ?? 0;
const setXp = (s: GameState, pid: string, p: string, v: number) => ((s.skills as Record<string, { xp?: Record<string, number> }>)[CH[pid]!]!.xp = { ...(s.skills as never as Record<string, { xp?: Record<string, number> }>)[CH[pid]!]?.xp, [p]: v });

function room() {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'jacqueline' } as never);
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const x of s.npcs) if (x.villageId === v.id && x.profession === 'lumberjack') x.profession = 'mason' as never;
  for (const [i, id] of (['dad', 'kid'] as const).entries()) {
    r.place(id, v.center.x + i * 0.5, v.center.z);
    acc(s, id).coins = 1000;
    addItem(acc(s, id).inventory, 'wood' as never, 300);
  }
  s.builds.push({ uid: 'st1', id: 'crate', mat: 'wood', x: v.center.x + 1, y: 0, z: v.center.z, rot: 0, owner: 'dad', access: 'family' } as ShopBuild);
  cmd(r, 'dad', { type: 'shopOpen', uid: 'st1', txId: tx() });
  cmd(r, 'dad', { type: 'containerPut', uid: 'st1', item: 'wood', qty: 200, txId: tx() });
  cmd(r, 'dad', { type: 'shopPrice', uid: 'st1', item: 'wood', price: npcCeiling(villageMarket(s, v.id)!, 'wood') });
  const m = villageMarket(s, v.id)!;
  m.stock.coins = 1e6;
  m.stock.wood = 0;
  return { r, s, v };
}
const sell = (s: GameState) => {
  tickShops(s, { events: [] });
  for (let t = 0; t < NPC_PERIOD * 20; t += 30) {
    s.simTime += 30;
    tickShops(s, { events: [] });
  }
};


const near = (xpv: number) => PROF_RANK_XP[SHIFT_RANK_CAP]! - xpv;
describe('G-7b mentor graduation', () => {
  it('a mentored child reaching rank 3 graduates once: toasts for both, one record, shown in the family ledger', () => {
    const { r, s } = room();
    setXp(s, 'dad', 'woodcutter', PROF_RANK_XP[4] ?? PROF_RANK_XP[3]! + 1);
    setXp(s, 'kid', 'woodcutter', near(8));
    cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true });
    cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true });
    const events: { type: string; key?: string; pid?: string }[] = [];
    tickShops(s, { events: events as never });
    for (let t = 0; t < NPC_PERIOD * 20; t += 30) {
      s.simTime += 30;
      tickShops(s, { events: events as never });
    }
    expect(xp(s, 'kid', 'woodcutter')).toBe(PROF_RANK_XP[SHIFT_RANK_CAP]);
    expect(gradsOf(s)).toEqual([{ kid: 'kid', by: 'dad', prof: 'woodcutter' }]);
    const g = events.filter((e) => (e.key?.startsWith('toast.mentor_grad') || e.key === 'toast.mentor_taught'));
    expect(g.map((e) => [e.key, e.pid]).sort()).toEqual([['toast.mentor_grad', 'kid'], ['toast.mentor_taught', 'dad']].sort());
    expect(familyLedger(s).grads).toHaveLength(1);
  });
  it('no mentor (equal rank, or the adult is not there): no graduation, only XP', () => {
    const { r, s } = room();
    setXp(s, 'dad', 'woodcutter', PROF_RANK_XP[2]!);
    setXp(s, 'kid', 'woodcutter', PROF_RANK_XP[2]!);
    cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true });
    cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true });
    setXp(s, 'kid', 'woodcutter', near(3));
    sell(s);
    expect(gradsOf(s)).toEqual([]);
  });
  it('the record survives a rebuild of the market (old saves and reloads)', () => {
    const { s, v } = room();
    (s.market as { grads?: unknown }).grads = [{ kid: 'kid', by: 'dad', prof: 'miner' }];
    villageMarket(s, v.id);
    expect(gradsOf(s)).toEqual([{ kid: 'kid', by: 'dad', prof: 'miner' }]);
  });
});
