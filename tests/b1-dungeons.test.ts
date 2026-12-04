/* B1 K4 — dungeons as playable runs: all 8 cleared by a headless party, every puzzle:/rescue: quest signal produced
   by some dungeon and paid once, Family checkpoints never lose progress, Hardcore falls back to its checkpoint,
   co-op scaling, the arena is held until the boss room, save/load keeps checkpoints, a recorded run replays exactly. */
import { describe, it, expect } from 'vitest';
import quests from '../data/quests.json';
import worldMap from '../data/world-map.json';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
import { hashJson } from '../shared/multi.ts';
import { ensureQuests } from '../shared/quests.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { createGame } from '../shared/index.ts';
import { DUNGEONS, DUNGEON_DEFS, DOOR_AT, dungeonRecords, dungeonSignals, doorAt, roomAt, scaledCount, stationAt, dungeonStations } from '../shared/combat/dungeons.ts';
import { ARENA_TRIGGER_MARGIN } from '../shared/combat/arenas.ts';
import { spaceProvider } from '../shared/combat/space-provider.ts';
import { makeRoom, clearDungeon, clearDungeonAsync } from './b1-dungeon-bot.ts';
import type { Json } from '../shared/index.ts';

const dOf = (r: RoomSim, id: string) => spaceProvider().dungeons(r.game.state).find((x) => x.id === id)!;
const recOf = (r: RoomSim, id: string) => dungeonRecords(r.game.state)[id]!;
const tick = (r: RoomSim, sec: number) => {
  for (let i = 0; i < sec * 4; i++) r.advance(0.25);
};
const placeAll = (r: RoomSim, ids: string[], at: { x: number; z: number }) => ids.forEach((id, k) => r.place(id, at.x + k * 0.4, at.z));

describe('B1 K4: data', () => {
  it('8 dungeons = data/world-map.json dungeonEntrances; each ends in its own boss room, the door is outside the arena trigger', () => {
    const ids = (worldMap as { dungeonEntrances: { id: string }[] }).dungeonEntrances.map((e) => e.id);
    expect(DUNGEONS.map((d) => d.id).sort()).toEqual([...ids].sort());
    const st = createGame({ seed: 1 }).state;
    for (const d of spaceProvider().dungeons(st)) {
      const def = DUNGEON_DEFS[d.id]!;
      expect(d.boss, d.id).toBeTruthy();
      expect(def.rooms.at(-1)!.kind).toBe('boss');
      expect(DOOR_AT).toBeGreaterThan(32 + ARENA_TRIGGER_MARGIN + 6);
    }
  });

  it('every puzzle:/rescue: signal asked by data/quests.json is produced by some dungeon', () => {
    const asked = new Set<string>();
    for (const q of (quests as { quests: { steps: { goal?: { signal: string }; goals?: { signal: string }[] }[] }[] }).quests)
      for (const s of q.steps) for (const g of s.goals ?? (s.goal ? [s.goal] : [])) if (/^(puzzle|rescue):/.test(g.signal)) asked.add(g.signal);
    expect(asked.size).toBeGreaterThanOrEqual(6);
    const made = new Set(dungeonSignals());
    for (const s of asked) expect(made.has(s), s).toBe(true);
  });
});

describe('B1 K4: all 8 dungeons cleared headless (Family, a parent + a child)', () => {
  it.each(DUNGEONS.map((d) => d.id))('%s: every room in order, boss calmed, nobody hurt', (id) => {
    const { r, ids } = makeRoom({ seed: 21 });
    const hp = ids.map((pid) => r.game.playerView(pid)!.vitals.hp);
    const out = clearDungeon(r, ids, id, 360, true);
    expect(out.cleared, JSON.stringify(out)).toBe(true);
    expect(out.rooms).toEqual(DUNGEON_DEFS[id]!.rooms.map((x, i) => `${i}:${x.kind}`));
    const b = r.game.state.combat!.bosses!.find((x) => x.id === dOf(r, id).boss)!;
    expect(b.mode).toBe('calmed');
    ids.forEach((pid, k) => expect(r.game.playerView(pid)!.vitals.hp).toBeGreaterThanOrEqual(hp[k]!));
    expect(out.maxMobs).toBeLessThanOrEqual(12);
  });
});

describe('B1 K4: quest signals', () => {
  it('Old Mines: the cart levers pay puzzle:mine_carts, three freed miners pay rescue:miner (n = 3); each once', () => {
    const { r, ids } = makeRoom({ seed: 4 });
    const q = ensureQuests(r.game.state);
    q.active.ch9_mines = { step: 'carts_levers', count: 0, since: 0 };
    const out = clearDungeon(r, ids, 'old_mines', 360, true);
    expect(out.cleared).toBe(true);
    // carts_levers → rescue → (next step): both dungeon steps are behind the chapter now
    expect(q.active.ch9_mines?.step ?? 'done').not.toBe('carts_levers');
    expect(q.active.ch9_mines?.step ?? 'done').not.toBe('rescue');
    expect(recOf(r, 'old_mines').owed).toEqual({ 'puzzle:mine_carts': 1, 'rescue:miner': 3 });
    // a second run earns more, but a step that was paid is never paid again
    const step = q.active.ch9_mines?.step;
    clearDungeon(r, ids, 'old_mines', 360, true);
    expect(q.active.ch9_mines?.step).toBe(step);
  });

  it('a puzzle solved before its chapter pays the step later, when that step becomes active', () => {
    const { r, ids } = makeRoom({ seed: 5 });
    const q = ensureQuests(r.game.state);
    delete q.active.ch3_shrine;
    expect(clearDungeon(r, ids, 'flooded_shrine', 360, true).cleared).toBe(true);
    expect(recOf(r, 'flooded_shrine').owed['puzzle:moon_plates']).toBe(1);
    q.active.ch3_shrine = { step: 'grotto', count: 0, since: 0 };
    tick(r, 1);
    expect(q.active.ch3_shrine?.step).not.toBe('grotto');
    expect(Object.keys(recOf(r, 'flooded_shrine').paid)).toEqual(['ch3_shrine:grotto:puzzle:moon_plates']);
  });
});

describe('B1 K4: run rules', () => {
  it('the boss arena is held during the run (walking up to the boss early meets nobody); without a run the arena works as before', () => {
    const { r, ids } = makeRoom({ seed: 6 });
    const d = dOf(r, 'root_caves');
    placeAll(r, ids, doorAt(d));
    tick(r, 1);
    expect(recOf(r, 'root_caves').run).toBe(true);
    placeAll(r, ids, { x: d.x + 10, z: d.z });
    tick(r, 2);
    expect((r.game.state.combat!.bosses ?? []).some((b) => b.id === d.boss)).toBe(false);
    // leave: the run pauses; then walking straight to the boss (not through the door) meets it as before
    placeAll(r, ids, { x: d.x + 300, z: d.z });
    tick(r, 7);
    expect(recOf(r, 'root_caves').run).toBe(false);
    placeAll(r, ids, { x: d.x + 10, z: d.z });
    tick(r, 1);
    expect((r.game.state.combat!.bosses ?? []).some((b) => b.id === d.boss)).toBe(true);
  });

  it('Family checkpoints: leaving mid-run and coming back resumes at the same room (nothing lost)', () => {
    const { r, ids } = makeRoom({ seed: 7 });
    const id = 'old_mines';
    const d = dOf(r, id);
    const def = DUNGEON_DEFS[id]!;
    placeAll(r, ids, doorAt(d));
    tick(r, 1);
    // skip the wave by clearing it peacefully, then light 2 of 3 levers
    clearUntilRoom(r, ids, id, 1);
    const puzzle = def.rooms[1]!;
    for (const i of [0, 1]) {
      placeAll(r, ids, stationAt(d, puzzle, i));
      tick(r, 1.5);
    }
    expect(recOf(r, id).st.filter((v) => v >= 1)).toHaveLength(2);
    placeAll(r, ids, { x: d.x + 400, z: d.z });
    tick(r, 7);
    expect(recOf(r, id)).toMatchObject({ run: false, room: 1, cp: 1 });
    placeAll(r, ids, doorAt(d));
    tick(r, 1);
    expect(recOf(r, id)).toMatchObject({ run: true, room: 1 });
  });

  it('Hardcore: a strike-cleared dungeon; a party that leaves falls back to the last checkpoint (puzzle), not to the door', async () => {
    const { r, ids } = makeRoom({ seed: 8, hardcore: true });
    const id = 'root_caves';
    const d = dOf(r, id);
    placeAll(r, ids, doorAt(d));
    tick(r, 1);
    clearUntilRoom(r, ids, id, 2); // wave + puzzle done → checkpoint at the mini-boss room
    expect(recOf(r, id).cp).toBe(2);
    placeAll(r, ids, roomAt(d, DUNGEON_DEFS[id]!.rooms[2]!));
    tick(r, 1);
    expect(recOf(r, id).live.length).toBeGreaterThan(0);
    placeAll(r, ids, { x: d.x + 400, z: d.z });
    tick(r, 7);
    expect(recOf(r, id)).toMatchObject({ run: false, room: 2, cp: 2 });
    const out = await clearDungeonAsync(r, ids, id, 1500); // K5: Hardcore boss bars are long (x3, +50 % for the second member)
    expect(out.cleared, JSON.stringify(out)).toBe(true);
    expect(out.rooms[0]).toBe('2:mini');
    expect(r.game.state.combat!.bosses!.find((b) => b.id === d.boss)!.mode).toBe('defeated');
  });

  it('co-op scaling: three members meet a bigger pack than one; a child counts less than an adult', () => {
    const count = (members: number, kid = true) => {
      const { r, ids } = makeRoom({ seed: 9, members, profileKid: kid });
      const d = dOf(r, 'flooded_shrine');
      placeAll(r, ids, doorAt(d));
      tick(r, 0.5);
      placeAll(r, ids, roomAt(d, DUNGEON_DEFS.flooded_shrine!.rooms[0]!));
      tick(r, 0.5);
      return recOf(r, 'flooded_shrine').live.length;
    };
    const solo = count(1);
    const trio = count(3, false);
    expect(solo).toBe(3);
    expect(trio).toBeGreaterThan(solo);
    expect(count(2, true)).toBeLessThanOrEqual(count(2, false));
    expect(scaledCount(2, 1)).toBe(2);
    expect(scaledCount(2, 3)).toBe(4);
  });
});

describe('B1 K4: network, save, replay', () => {
  it('a guest replica sees the run (room, station charge) and the stations to draw; hashes match the server', () => {
    const { r, ids } = makeRoom({ seed: 10 });
    let rep = r.addViewer('kid').state as Json;
    const d = dOf(r, 'the_sink');
    placeAll(r, ids, doorAt(d));
    for (let k = 0; k < 8; k++) {
      r.advance(0.25);
      const w = r.frame('kid');
      if (w) rep = applyWire(rep, w);
    }
    expect(hashJson(rep)).toBe(r.viewerHash('kid'));
    const g = (rep as { combat: { dungeons: Record<string, { run: boolean; room: number }> } }).combat.dungeons.the_sink!;
    expect(g).toMatchObject({ run: true, room: 0 });
    const doors = dungeonStations({ ...r.game.state, combat: (rep as { combat: never }).combat }, doorAt(d));
    expect(doors.some((s) => s.kind === 'door' && s.on)).toBe(true);
  });

  it('save/load keeps checkpoints, wins and earned signals; a reload resumes at the checkpoint', () => {
    const { r, ids } = makeRoom({ seed: 11 });
    expect(clearDungeon(r, ids, 'flooded_shrine', 360, true).cleared).toBe(true);
    const g = createGame({ seed: 11 });
    const st = g.state;
    st.combat = JSON.parse(JSON.stringify(r.game.state.combat));
    const blob = deserializeSave(serializeState(st))!;
    const g2 = createGame({ seed: 11 });
    applySaveBlob(g2.state, blob);
    expect(dungeonRecords(g2.state).flooded_shrine).toMatchObject({ wins: 1, run: false, owed: { 'puzzle:moon_plates': 1 } });
    // a world that never entered a dungeon saves no combat key at all (older saves stay byte-identical)
    expect(JSON.stringify(deserializeSave(serializeState(createGame({ seed: 12 }).state))!.state)).not.toContain('"combat"');
  });

  it('a recorded dungeon run replays bit-identically (K2 detector; Hardcore: every action is a logged command)', () => {
    const { r, ids } = makeRoom({ seed: 13, record: true, hardcore: true });
    clearDungeon(r, ids, 'soot_fort', 90, true);
    const out = RoomSim.replay(r.log!);
    expect(out.checked).toBeGreaterThan(20);
    expect(out.ok).toBe(true);
  });
});

/** Drive the bot only until the run reaches room `n` (used by the checkpoint tests). */
function clearUntilRoom(r: RoomSim, ids: string[], id: string, n: number) {
  for (let k = 0; k < 40 && recOf(r, id).room < n; k++) clearDungeonStep(r, ids, id);
  expect(recOf(r, id).room).toBe(n);
}
function clearDungeonStep(r: RoomSim, ids: string[], id: string) {
  const before = recOf(r, id).room;
  // a short bot burst: stops as soon as the room changes (the bot itself keeps going until the boss otherwise)
  const orig = r.advance.bind(r);
  let stop = false;
  (r as unknown as { advance: (s: number) => number }).advance = (s: number) => (stop ? 0 : (orig(s), (stop = recOf(r, id).room !== before), 1));
  clearDungeon(r, ids, id, 10);
  (r as unknown as { advance: (s: number) => number }).advance = orig;
}
