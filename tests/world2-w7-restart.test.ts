/* T-36 W7 — a v2 room survives a server restart, and a world never changes version on the way.
   The hub (server/world/hub.ts, not WORLD's file) is asked to build a room as
   `new RoomSim({ …, worldV: r.worldV ?? snapshotWorldV(saved), save: saved })` (docs/requests.md, hook 2).
   These tests pin that contract at the RoomSim level: what the hub stores (`sim.save()`) brings the same world back. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { snapshotWorldV, snapshotFitsWorld, roomWorldV, ROOM_WORLD_V } from '../shared/migrate/world-version.ts';
import { createGame } from '../shared/create-game.ts';

const IDS = ['ann', 'kid'] as const;
function played(worldV: 1 | 2, seconds = 20) {
  const r = new RoomSim({ seed: 21, worldV });
  IDS.forEach((id, i) => expect(r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' })).toBe(true));
  for (let k = 0; k < seconds * 4; k++) {
    IDS.forEach((id, i) => r.command(id, { type: 'move', x: Math.sin(k * 0.2 + i), z: Math.cos(k * 0.2 + i) }));
    r.advance(0.25);
    r.takeEvents();
  }
  return r;
}
/** What the hub does after a restart: read the stored snapshot, pick the version from it, rebuild the room. */
function restart(saved: string, worldV?: 1 | 2) {
  return new RoomSim({ seed: 21, worldV: worldV ?? snapshotWorldV(saved), save: saved });
}
const pos = (r: RoomSim, id: string) => {
  const p = r.game.playerView(id)!.player.position;
  return [p.x, p.y, p.z].map((v) => Math.round(v * 1000) / 1000);
};

describe('T-36 W7: v2 rooms across a server restart', () => {
  it('a v2 room comes back as the same v2 world: version, players where they stood, the whole world state', () => {
    const before = played(2);
    const saved = before.save();
    expect(snapshotWorldV(saved)).toBe(2);
    const after = restart(saved);
    expect(after.game.state.worldV).toBe(2);
    for (const id of IDS) expect(pos(after, id), id).toEqual(pos(before, id));
    expect(after.save()).toBe(saved); // restored state is byte-identical, so the next autosave stores the same world
    // and it keeps running as a v2 world (v2 terrain heights under the players)
    after.advance(0.25);
    expect(after.game.state.worldV).toBe(2);
  }, 60_000);

  it('a v1 room (and an old snapshot without worldV) comes back as v1', () => {
    const v1 = played(1, 5).save();
    expect(snapshotWorldV(v1)).toBe(1);
    expect(restart(v1).game.state.worldV ?? 1).toBe(1);
    const old = JSON.parse(v1) as { state: Record<string, unknown> };
    delete old.state.worldV;
    expect(snapshotWorldV(JSON.stringify(old))).toBe(1);
  }, 60_000);

  it('no silent conversion: a snapshot never loads into a game of the other version', () => {
    const v2 = played(2, 3).save();
    const v1 = played(1, 3).save();
    expect(snapshotFitsWorld(v2, 1)).toBe(false);
    expect(snapshotFitsWorld(v1, 2)).toBe(false);
    expect(createGame({ seed: 21, worldV: 1 } as never).deserialize(v2)).toBe(false);
    expect(createGame({ seed: 21, worldV: 2 } as never).deserialize(v1)).toBe(false);
  }, 60_000);

  it('rooms stay v1 by default until Viktor decides; only an explicit request makes a v2 room', () => {
    expect(ROOM_WORLD_V).toBe(1);
    expect(roomWorldV(undefined)).toBe(1);
    expect(roomWorldV('garbage')).toBe(1);
    expect(roomWorldV(2)).toBe(2);
    expect(roomWorldV('2')).toBe(2);
  });
});
