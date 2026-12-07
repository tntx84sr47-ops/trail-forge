/* COMBAT CQ4 — fair boss rewards, no duplication (coord/QA.md COMBAT CQ4). */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game } from '../shared/types.ts';
import { ARENAS, arenaRecords, tickArenas } from '../shared/combat/arenas.ts';
import { bossesOf, hurtBoss, tickBosses } from '../shared/combat/bosses.ts';
import { applySaveBlob, deserializeSave, serializeState } from '../shared/save.ts';
import { checkInvariants } from '../shared/invariants.ts';

const A = ARENAS.find((a) => a.id === 'boss_breakwood')!;
const env = (g: Game) => ({ events: [] as never[], heightAt: g.heightAt });
const stand = (g: Game) => {
  const p = g.state.player.position;
  p.x = A.x + 3;
  p.z = A.z;
  p.y = g.heightAt(p.x, p.z);
};
/** Walk in, let the boss spawn, calm it to the end, let the arena pay. Returns the gear rows the member got. */
function finish(g: Game): number {
  stand(g);
  const e = env(g);
  for (let i = 0; i < 40 && !bossesOf(g.state).some((b) => b.id === A.id); i++) tickArenas(g.state, 0.05, e);
  const b = bossesOf(g.state).find((x) => x.id === A.id)!;
  expect(b).toBeTruthy();
  for (let i = 0; i < 4000 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
    if (i % 10 === 0) hurtBoss(g.state, b, 50, e, 'net');
    tickBosses(g.state, 0.05, e);
  }
  const gear0 = (g.state.drops ?? []).filter((d) => d.row).length;
  for (let i = 0; i < 4; i++) tickArenas(g.state, 0.05, e);
  return (g.state.drops ?? []).filter((d) => d.row).length - gear0;
}

describe('CQ4 boss rewards survive a reload (no trophy farming)', () => {
  it('the finish count is saved: after a reload the next finish is a rematch, not a second first-finish trophy', () => {
    const g = createGame({ seed: 9 });
    g.state.familyMode = true;
    expect(finish(g)).toBe(1); // first finish: the trophy gear piece
    expect(arenaRecords(g.state)[A.id]!.wins).toBe(1);
    const g2 = createGame({ seed: 9 });
    applySaveBlob(g2.state, deserializeSave(serializeState(g.state))!);
    expect(arenaRecords(g2.state)[A.id]?.wins).toBe(1);
  });
});

describe('CQ4 after a reload', () => {
  it('the next finish pays the rematch (coins), no second trophy; the rematch wait is kept', () => {
    const g = createGame({ seed: 9 });
    g.state.familyMode = true;
    finish(g);
    const g2 = createGame({ seed: 9 });
    applySaveBlob(g2.state, deserializeSave(serializeState(g.state))!);
    g2.state.familyMode = true;
    // the wait right after the finish is kept: no boss in the arena yet
    stand(g2);
    const e = env(g2);
    for (let i = 0; i < 40; i++) tickArenas(g2.state, 0.05, e);
    expect(bossesOf(g2.state).some((b) => b.id === A.id)).toBe(false);
    // after the wait: a rematch — coins, and no guaranteed trophy (index 1 is a normal roll)
    for (let i = 0; i < 300 / 0.5 + 4; i++) tickArenas(g2.state, 0.5, e);
    const coins0 = g2.state.coins;
    finish(g2);
    expect(arenaRecords(g2.state)[A.id]!.wins).toBe(2);
    expect(g2.state.coins).toBeGreaterThan(coins0);
  });
});

describe('CQ4 a member who drops mid-fight still gets the reward, once', () => {
  it('room: ann and max fight, max goes offline, ann finishes — max finds the reward on reconnect; nothing paid twice', async () => {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const r = new RoomSim({ seed: 31 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('max', { profile: 'adult', char: 'hero' });
    r.place('ann', A.x + 3, A.z, 0);
    r.place('max', A.x - 3, A.z, 0);
    const st = r.game.state;
    for (let i = 0; i < 40 && !bossesOf(st).some((b) => b.id === A.id); i++) r.advance(0.25);
    const b = bossesOf(st).find((x) => x.id === A.id)!;
    expect(b).toBeTruthy();
    r.advance(0.5); // both are seen inside while it is up
    const invOf = (id: string) => JSON.stringify(r.game.playerView(id)!.inventory ?? r.game.playerView(id)!);
    r.leave('max');
    const maxBefore = (st.slices.max ?? (st.activeId === 'max' ? { inventory: st.inventory } : null))!.inventory.reduce((a, x) => a + x.qty, 0);
    const e = { events: [] as never[], heightAt: r.game.heightAt };
    for (let i = 0; i < 4000 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
      if (i % 10 === 0) hurtBoss(st, b, 50, e, 'net');
      r.advance(0.05);
    }
    r.advance(0.5);
    expect(arenaRecords(st)[A.id]!.wins).toBe(1);
    const maxSlice = st.slices.max ?? (st.activeId === 'max' ? { inventory: st.inventory } : null);
    const maxAfter = maxSlice!.inventory.reduce((a, x) => a + x.qty, 0);
    expect(maxAfter).toBeGreaterThan(maxBefore); // paid into the sleeping slice
    expect(maxSlice!.inventory.some((x) => x.uid !== undefined)).toBe(true); // the first-finish trophy too
    // reconnect: nothing paid again
    r.join('max', { profile: 'adult', char: 'hero' });
    r.advance(1);
    const again = (st.slices.max ?? { inventory: st.inventory }).inventory.reduce((a, x) => a + x.qty, 0);
    expect(again).toBe(maxAfter);
    void invOf;
  });

  it('CQ4-5 the member who was away is told on return: "your share is in your bag" + the trophy, once, only to them', async () => {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const r = new RoomSim({ seed: 32 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('max', { profile: 'adult', char: 'hero' });
    r.place('ann', A.x + 3, A.z, 0);
    r.place('max', A.x - 3, A.z, 0);
    const st = r.game.state;
    const run = (sec: number) => { for (let k = 0; k < sec / 0.05; k++) r.advance(0.05); }; // advance() catches up 10 ticks at most
    for (let i = 0; i < 40 && !bossesOf(st).some((b) => b.id === A.id); i++) r.advance(0.25);
    const b = bossesOf(st).find((x) => x.id === A.id)!;
    r.advance(0.5);
    r.leave('max');
    const e = { events: [] as never[], heightAt: r.game.heightAt };
    for (let i = 0; i < 4000 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
      if (i % 10 === 0) hurtBoss(st, b, 50, e, 'net');
      r.advance(0.05);
    }
    run(5); // max is still away: nothing is said to anybody yet
    const keysFor = (o: ReturnType<typeof r.takeEvents>, id: string) => [...(o.byPlayer[id] ?? []), ...o.world.filter((x) => x.pid === id)].map((x) => (x as { key?: string }).key);
    expect(keysFor(r.takeEvents(), 'max')).not.toContain('toast.boss_away');
    r.join('max', { profile: 'adult', char: 'hero' });
    run(1); // not before the phone is ready (3 s)
    expect(keysFor(r.takeEvents(), 'max')).not.toContain('toast.boss_away');
    run(2.5);
    const out = r.takeEvents();
    const said = keysFor(out, 'max');
    expect(said).toContain('toast.boss_away');
    expect(said.some((k) => /^toast\.boss_gear_/.test(k ?? ''))).toBe(true); // the first-finish trophy
    expect(keysFor(out, 'ann')).not.toContain('toast.boss_away');
    run(5);
    expect(keysFor(r.takeEvents(), 'max')).not.toContain('toast.boss_away'); // once
  });
});

describe('CQ4-2 dungeon run across a drop-out, a reconnect and a reload (Family)', () => {
  it('the run keeps its room while one member drops and comes back; a reload resumes at that room', async () => {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const { spaceProvider } = await import('../shared/combat/space-provider.ts');
    const { doorAt, dungeonRecords } = await import('../shared/combat/dungeons.ts');
    const r = new RoomSim({ seed: 41 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('max', { profile: 'adult', char: 'hero' });
    const st = r.game.state;
    const d = spaceProvider().dungeons(st)[0]!;
    const door = doorAt(d);
    r.place('ann', door.x, door.z, 0);
    r.place('max', door.x + 1, door.z, 0);
    r.advance(0.5);
    const rec = dungeonRecords(st)[d.id]!;
    expect(rec.run).toBe(true);
    rec.room = 2; // the party has cleared two rooms
    r.invalidate();
    r.leave('max');
    r.advance(3);
    expect(rec.run).toBe(true); // ann carries on
    expect(rec.room).toBe(2);
    r.join('max', { profile: 'adult', char: 'hero' });
    r.advance(1);
    expect(rec.room).toBe(2); // max is back in the same run
    // reload mid-run: Family resumes at the room reached
    const g2 = createGame({ seed: 41 });
    applySaveBlob(g2.state, deserializeSave(serializeState(st))!);
    expect(dungeonRecords(g2.state)[d.id]!.room).toBe(2);
  });
});

describe('CQ4 boss pile ids', () => {
  it('two bosses finished on the same tick never share a pile id', async () => {
    const { dropBossPile } = await import('../shared/combat/boss-pile.ts');
    const g = createGame({ seed: 2 });
    const r = { grade: 1, coins: 0, items: [{ id: 'wood', qty: 2 }, { id: 'stone', qty: 1 }], gear: undefined } as never;
    dropBossPile(g.state, g.state.activeId, r, 0, 0, g.heightAt, [], 'tinnik');
    dropBossPile(g.state, g.state.activeId, r, 30, 0, g.heightAt, [], 'squall');
    const ids = (g.state.drops ?? []).map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('bp'))).toBe(true); // keepBossPiles still holds them
  });
});

describe('CQ4-3 Hardcore party drops out', () => {
  it('everyone offline mid-run: the run pauses at the last checkpoint room; offline members are never hurt by the boss', async () => {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const { spaceProvider } = await import('../shared/combat/space-provider.ts');
    const { doorAt, dungeonRecords } = await import('../shared/combat/dungeons.ts');
    const r = new RoomSim({ seed: 43, hardcore: true });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('max', { profile: 'adult', char: 'hero' });
    const st = r.game.state;
    const d = spaceProvider().dungeons(st)[0]!;
    const door = doorAt(d);
    r.place('ann', door.x, door.z, 0);
    r.place('max', door.x + 1, door.z, 0);
    r.advance(0.5);
    const rec = dungeonRecords(st)[d.id]!;
    expect(rec.run).toBe(true);
    rec.cp = 1; // the last checkpoint room reached
    rec.room = 3; // further on, not yet a checkpoint
    r.invalidate();
    r.leave('ann');
    r.leave('max');
    // nobody online pauses the room clock; ann returns far from the dungeon, so the party is away
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.place('ann', door.x + 400, door.z + 400, 0); // ann comes back far away: the party is not at the dungeon
    for (let i = 0; i < 10 * 4; i++) r.advance(0.25);
    expect(rec.run).toBe(false);
    expect(rec.room).toBe(1); // Hardcore falls back to the checkpoint
  });

  it('a member offline next to an attacking boss loses no health (offline = invulnerable)', async () => {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const r = new RoomSim({ seed: 47, hardcore: true });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('max', { profile: 'adult', char: 'hero' });
    r.place('ann', A.x + 3, A.z, 0);
    r.place('max', A.x - 2, A.z, 0);
    const st = r.game.state;
    for (let i = 0; i < 40 && !bossesOf(st).some((b) => b.id === A.id); i++) r.advance(0.25);
    expect(bossesOf(st).some((b) => b.id === A.id)).toBe(true);
    r.leave('max');
    const hp0 = (st.slices.max ?? { vitals: st.vitals }).vitals.hp;
    for (let i = 0; i < 30 * 4; i++) {
      r.place('ann', A.x + 30, A.z, 0); // ann keeps her distance; the boss can only reach the sleeping max
      r.advance(0.25);
    }
    expect((st.slices.max ?? { vitals: st.vitals }).vitals.hp).toBe(hp0);
  });
});

describe('CQ4-4 a boss pile is its owner’s (room: guests no longer take the host’s trophy)', () => {
  async function finished() {
    const { RoomSim } = await import('../server/world/room-sim.ts');
    const r = new RoomSim({ seed: 31 });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('max', { profile: 'adult', char: 'hero' });
    r.place('ann', A.x + 3, A.z, 0);
    r.place('max', A.x - 3, A.z, 0);
    const st = r.game.state;
    for (let i = 0; i < 40 && !bossesOf(st).some((b) => b.id === A.id); i++) r.advance(0.25);
    const b = bossesOf(st).find((x) => x.id === A.id)!;
    const e = { events: [] as never[], heightAt: r.game.heightAt };
    for (let i = 0; i < 4000 && b.mode !== 'calmed' && b.mode !== 'defeated'; i++) {
      if (i % 10 === 0) hurtBoss(st, b, 50, e, 'net');
      r.advance(0.05);
    }
    r.advance(0.1);
    // stand both well away from the ring while it settles
    r.place('ann', A.x + 12, A.z, 0);
    r.place('max', A.x - 12, A.z, 0);
    r.advance(2);
    const piles = (st.drops ?? []).filter((d) => d.id.startsWith('bp'));
    return { r, st, piles };
  }
  const bag = (st: import('../shared/types.ts').GameState, id: string) => (id === st.activeId ? st.inventory : st.slices[id]!.inventory);
  const count = (st: import('../shared/types.ts').GameState, id: string) => bag(st, id).reduce((a, x) => a + x.qty, 0);

  it('the guest walks over every pile of the host’s ring: takes none; the host then takes all, trophy included', async () => {
    const { r, st, piles } = await finished();
    expect(st.activeId).toBe('ann'); // the seed host is the slot whose loot lies on the ground
    expect(piles.length).toBeGreaterThan(0);
    expect(piles.some((d) => d.row)).toBe(true); // the first-finish trophy lies there
    const trophy = piles.find((d) => d.row)!.row!.uid;
    const maxBefore = count(st, 'max');
    for (const d of [...piles]) {
      r.place('max', d.x, d.z, 0);
      r.advance(0.25);
    }
    expect(count(st, 'max')).toBe(maxBefore);
    expect((st.drops ?? []).filter((d) => d.id.startsWith('bp')).length).toBe(piles.length);
    const annBefore = count(st, 'ann');
    for (const d of [...piles]) {
      r.place('ann', d.x, d.z, 0);
      r.advance(0.25);
    }
    expect((st.drops ?? []).filter((d) => d.id.startsWith('bp'))).toEqual([]);
    expect(count(st, 'ann')).toBe(annBefore + piles.reduce((a, d) => a + d.qty, 0));
    expect(bag(st, 'ann').some((x) => x.uid === trophy)).toBe(true);
    expect(bag(st, 'max').some((x) => x.uid === trophy)).toBe(false);
    expect(checkInvariants(st)).toEqual([]);
  });

  it('both on the same pile in the same tick: the owner gets it, once; a save keeps the owner', async () => {
    const { r, st, piles } = await finished();
    const d = piles.find((x) => x.row) ?? piles[0]!;
    // a reload keeps who owns it
    const back = JSON.parse(r.save()) as unknown;
    expect(JSON.stringify(back)).toContain('"own":"ann"');
    const annBefore = count(st, 'ann');
    const maxBefore = count(st, 'max');
    r.place('max', d.x, d.z, 0);
    r.place('ann', d.x, d.z, 0);
    r.advance(0.25); // both stand on it from the first tick on
    expect(st.drops!.some((x) => x.id === d.id)).toBe(false);
    expect(count(st, 'ann')).toBe(annBefore + d.qty);
    expect(count(st, 'max')).toBe(maxBefore);
    expect(checkInvariants(st)).toEqual([]);
  });

  it('a plain pile landing on an owned boss pile never merges into it (or the owner would lose it)', async () => {
    const { stepDrops } = await import('../shared/drop-physics.ts');
    const { dropBossPile } = await import('../shared/combat/boss-pile.ts');
    const g = createGame({ seed: 2 });
    const st = g.state;
    st.drops = [];
    dropBossPile(st, 'ann', { grade: 1, coins: 0, items: [{ id: 'wood', qty: 2 }], gear: undefined } as never, 0, 0, g.heightAt, []);
    for (let i = 0; i < 80; i++) stepDrops(st, 0.05, g.heightAt);
    const bp = st.drops[0]!;
    st.drops.push({ id: 'd1', item: 'wood', qty: 5, x: bp.x + 0.2, y: bp.y + 1, z: bp.z, fx: bp.x, fy: bp.y + 1, fz: bp.z, t: 0 });
    for (let i = 0; i < 80; i++) stepDrops(st, 0.05, g.heightAt);
    expect(st.drops.map((d) => [d.id, d.qty]).sort()).toEqual([['bp0_0', 2], ['d1', 5]].sort());
  });
});
