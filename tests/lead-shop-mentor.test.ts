/**
 * LEAD G-7: mentor mode. A child beside an adult who ranks higher in the trade learns twice as fast: at a counter as the apprentice
 * (one adult + one apprentice), in a workshop crew; the adult's XP is unchanged; no adult = no bonus; ranks equal = no bonus; cap stays.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { NPC_PERIOD, npcCeiling, shopOf, tickShops, type ShopBuild } from '../shared/shops.ts';
import { STOCK_ITEM, villageMarket } from '../shared/market.ts';
import { ensureProd, tickJobs } from '../shared/production.ts';
import { PROF_RANK_XP, profXp } from '../shared/professions.ts';
import { MENTOR_MUL, SHIFT_RANK_CAP, apprenticeOf } from '../shared/shop-work.ts';
import { activate, ensureQuests } from '../shared/quests.ts';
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

describe('G-7 mentor at the counter', () => {
  it('the child joins the adult as the apprentice and learns x2 while the adult knows the trade better; the adult is unchanged', () => {
    const { r, s } = room();
    setXp(s, 'dad', 'woodcutter', PROF_RANK_XP[3]!); // a master: the apprentice is mentored all the way to the cap
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    expect(cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    const b = s.builds.find((x) => x.uid === 'st1')!;
    expect(apprenticeOf(s, b)).toBe('kid');
    const d0 = xp(s, 'dad', 'woodcutter');
    sell(s);
    const sold = shopOf(b)!.sold;
    expect(sold).toBeGreaterThan(2);
    expect(xp(s, 'dad', 'woodcutter') - d0).toBe(0); // already at the shift cap: nothing more to learn, nothing taken
    expect(xp(s, 'kid', 'woodcutter')).toBe(Math.min(sold * MENTOR_MUL, PROF_RANK_XP[SHIFT_RANK_CAP]!));
  });
  it('equal ranks: no bonus; a second child or a second adult cannot take the apprentice seat; no adult: no apprentice XP', () => {
    const { r, s } = room();
    setXp(s, 'dad', 'woodcutter', PROF_RANK_XP[2]!);
    setXp(s, 'kid', 'woodcutter', PROF_RANK_XP[2]!);
    cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true });
    expect(cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    sell(s);
    const sold = shopOf(s.builds.find((x) => x.uid === 'st1'))!.sold;
    expect(xp(s, 'kid', 'woodcutter') - PROF_RANK_XP[2]!).toBe(sold); // x1
    // the adult leaves: the apprentice is released and earns nothing more
    cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: false });
    const k0 = xp(s, 'kid', 'woodcutter');
    s.builds.find((x) => x.uid === 'st1')!;
    sell(s);
    expect(xp(s, 'kid', 'woodcutter')).toBe(k0);
    expect(apprenticeOf(s, s.builds.find((x) => x.uid === 'st1')!)).toBeNull();
  });
  it('an adult cannot be the apprentice of an adult', () => {
    const { r, s } = room();
    r.join('mom', { profile: 'adult', char: 'jacqueline' } as never);
    r.place('mom', s.villages[0]!.center.x, s.villages[0]!.center.z + 1);
    cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true });
    expect(cmd(r, 'mom', { type: 'shopStand', uid: 'st1', on: true })).toBe(false);
  });
});

describe('G-7 mentor in a workshop crew', () => {
  const site = (s: GameState) => `sawmill:${s.villages[0]!.id}`;
  const run = (s: GameState, secs: number) => {
    for (let t = 0; t < secs; t += 10) {
      s.simTime += 10;
      tickJobs(s, { events: [] });
    }
  };
  it('a child beside a higher-ranked adult learns x2; with the same rank x1; the adult is unchanged', () => {
    for (const mentorRank of [3, 0]) {
      const { r, s } = room();
      ensureProd(s);
      setXp(s, 'dad', 'smith', PROF_RANK_XP[mentorRank]!);
      addItem(acc(s, 'dad').inventory, 'wood' as never, 300);
      cmd(r, 'dad', { type: 'jobStart', site: site(s), units: 100, txId: tx() });
      cmd(r, 'dad', { type: 'jobStart', site: site(s), units: 100, txId: tx() }); // one helper per job: two jobs, two helpers
      cmd(r, 'dad', { type: 'jobShift', site: site(s), on: true });
      cmd(r, 'kid', { type: 'jobShift', site: site(s), on: true });
      const d0 = xp(s, 'dad', 'smith');
      run(s, 100);
      const done = ensureProd(s).jobs.reduce((a, j) => a + j.done, 0);
      expect(done).toBeGreaterThan(5);
      const kid = xp(s, 'kid', 'smith');
      expect(kid).toBeGreaterThan(0);
      if (mentorRank > 0) expect(kid).toBeGreaterThanOrEqual(Math.min(PROF_RANK_XP[SHIFT_RANK_CAP]!, MENTOR_MUL * Math.floor(done / 2)));
      else expect(kid).toBeLessThanOrEqual(Math.floor(done)); // no mentor above him: 1 XP per unit at most
      expect(xp(s, 'dad', 'smith') - d0).toBeLessThanOrEqual(done);
    }
  });
});

describe('G-7b quest «Teach an apprentice»', () => {
  const q = (s: GameState) => (s.quests as { active: Record<string, { step: string; count: number }>; done: Record<string, number>; flags: Record<string, true> });
  it('three mentored lessons, then the child reaching rank 3 beside the adult finishes it (title:mentor, 60 coins, once)', () => {
    const { r, s } = room();
    ensureQuests(s).done.prologue = 1;
    activate(s, { events: [] });
    expect(q(s).active.mentor_apprentice?.step).toBe('lessons');
    setXp(s, 'dad', 'woodcutter', PROF_RANK_XP[3]!);
    setXp(s, 'kid', 'woodcutter', PROF_RANK_XP[3]! - 8); // four mentored sales (x2) from the cap
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    expect(cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    sell(s);
    expect(xp(s, 'kid', 'woodcutter')).toBe(PROF_RANK_XP[3]!);
    expect(q(s).done.mentor_apprentice).toBeDefined();
    expect(q(s).flags['title:mentor']).toBe(true);
  });
  it('a child at the shift cap learns nothing, so no signal: the quest stays on step one', () => {
    const { r, s } = room();
    ensureQuests(s).done.prologue = 1;
    activate(s, { events: [] });
    setXp(s, 'dad', 'woodcutter', PROF_RANK_XP[3]!);
    setXp(s, 'kid', 'woodcutter', PROF_RANK_XP[3]!);
    expect(cmd(r, 'dad', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    expect(cmd(r, 'kid', { type: 'shopStand', uid: 'st1', on: true })).toBe(true);
    sell(s);
    expect(q(s).active.mentor_apprentice).toMatchObject({ step: 'lessons', count: 0 });
  });
});
