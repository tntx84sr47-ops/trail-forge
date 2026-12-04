import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createGame } from '../shared/create-game.ts';
import { deserializeSave, serializeState } from '../shared/save.ts';
import { bootWorldV, roomWorldV, snapshotFitsWorld, snapshotWorldV } from '../shared/migrate/world-version.ts';

/** T-36 W7: v1 family worlds stay v1 forever; v2 worlds survive a save/restore; no code path converts silently. */
const LEGACY = fs.readFileSync(new URL('./fixtures/items-legacy-save-0174c11.txt', import.meta.url), 'utf8');

const importIt = (g: ReturnType<typeof createGame>, code: string) => {
  g.command({ type: 'importSave', code, silent: true } as never);
  g.tick(0.05);
  return g.drainEvents?.() ?? [];
};

describe('world2 W7 — an old v1 family save', () => {
  const blob = deserializeSave(LEGACY)!;
  it('is a v1 save (written before world v2 existed)', () => {
    expect(blob).not.toBeNull();
    expect(blob.worldV).toBeUndefined();
  });
  it('loads into a v1 world unchanged and is written back as v1', () => {
    const g = createGame({ seed: blob.seed, mapId: blob.mapId } as never);
    importIt(g, LEGACY);
    expect(g.state.worldV ?? 1).toBe(1);
    expect(g.state.vitals.level).toBe(30);
    expect(g.state.builds.find((b) => b.uid === 'cx')).toBeTruthy();
    const again = deserializeSave(serializeState(g.state))!;
    expect(again.worldV).toBeUndefined();
    const kept = new Map((again.state?.builds ?? []).map((b) => [b.uid, [b.x, b.z]]));
    for (const b of blob.state?.builds ?? []) expect(kept.get(b.uid), b.uid).toEqual([b.x, b.z]); // every family build where it stood
  });
  it('is refused by a v2 world (nothing applied)', () => {
    const g = createGame({ seed: blob.seed, mapId: blob.mapId, worldV: 2 } as never);
    const level = g.state.vitals.level;
    importIt(g, LEGACY);
    expect(g.state.worldV).toBe(2);
    expect(g.state.vitals.level).toBe(level);
    expect(g.state.builds.find((b) => b.uid === 'cx')).toBeUndefined();
  });
  it('the device that holds it boots v1 (even though new worlds are v2)', () => {
    expect(bootWorldV({ hasV1Save: true })).toBe(1);
    expect(bootWorldV({ hasV1Save: false })).toBe(2);
  });
});

describe('world2 W7 — room snapshots (server restart)', () => {
  it('a v2 room snapshot restores into a fresh v2 game identically', () => {
    const a = createGame({ seed: 4242, worldV: 2 } as never);
    for (let i = 0; i < 40; i++) a.step();
    a.state.player.position.x += 30;
    const snap = a.serialize();
    expect(snapshotWorldV(snap)).toBe(2);
    const b = createGame({ seed: 4242, worldV: snapshotWorldV(snap) } as never);
    expect(b.deserialize(snap)).not.toBe(false);
    expect(b.stateHash()).toBe(a.stateHash());
    expect(b.state.worldV).toBe(2);
  });
  it('a snapshot never restores into the other version (no silent v1 <-> v2)', () => {
    const v1 = createGame({ seed: 4242 } as never);
    const v2 = createGame({ seed: 4242, worldV: 2 } as never);
    const s1 = v1.serialize();
    const s2 = v2.serialize();
    const before1 = v1.stateHash();
    const before2 = v2.stateHash();
    expect(v1.deserialize(s2)).toBe(false);
    expect(v2.deserialize(s1)).toBe(false);
    expect(v1.stateHash()).toBe(before1);
    expect(v2.stateHash()).toBe(before2);
    expect(snapshotFitsWorld(s1, undefined)).toBe(true);
    expect(snapshotWorldV('not json')).toBe(1);
    expect(snapshotWorldV(undefined)).toBe(1);
  });
  it('createRoom {worldV} is sanitized; rooms stay v1 unless asked (pending owner decision)', () => {
    expect(roomWorldV(2)).toBe(2);
    expect(roomWorldV('2')).toBe(2);
    expect(roomWorldV(1)).toBe(1);
    expect(roomWorldV(undefined)).toBe(1);
    expect(roomWorldV(3)).toBe(1);
    expect(roomWorldV({ worldV: 2 })).toBe(1);
  });
});
