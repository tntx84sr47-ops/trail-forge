/**
 * T-36 A4 — world version of a save and the release rules (pure, shared by client, server and tests).
 *
 * Owner rules: new worlds are created in world v2; existing family worlds stay v1 and are never deleted or broken.
 *  - A save without `worldV` is a v1 world (every save written before this stage).
 *  - A v1 save is never loaded into a v2 game or the other way round: positions, builds, farms and village plots
 *    belong to their own terrain.
 *  - v1 -> v2 migration is NOT done: it is not safe. Builds, farms, fields and village plots stand on v1 ground
 *    (heights, lake and river positions differ, the small v1 map is scaled 0.28 toward the camp), so moving them
 *    would put houses in water or on cliffs. `canMigrateWorld` documents that decision; a v1 family keeps its v1
 *    world, and a v2 world is a separate, new world in its own save slot.
 */
import type { SaveBlob } from '../types.ts';

export type WorldV = 1 | 2;

/** Version given to a world created from scratch (owner decision, T-36 A4). */
export const NEW_WORLD_V: WorldV = 2;

export function saveWorldV(blob: Pick<SaveBlob, 'worldV'> | null | undefined): WorldV {
  return blob?.worldV === 2 ? 2 : 1;
}

export interface BootInputs {
  /** The online room's world (protocol v2); its version wins: everyone in a room shares one terrain. */
  net?: object | null;
  /** `?world=` from the URL ('1' | '2' | null). */
  url?: string | null;
  /** Last version played on this device (localStorage), if any. */
  last?: string | null;
  /** Is there a v1 (family) autosave on this device? */
  hasV1Save?: boolean;
  /** Automated browser or bench run: keeps v1 unless the URL asks (the lanes' e2e suites are tuned on v1).
   *  `?world=auto` applies the device rule anyway (used by the release e2e). */
  automated?: boolean;
}

/**
 * Which world to boot. Online: the room's. Else the explicit URL, else the last one played here,
 * else a device that already has a family (v1) save keeps v1, else a brand-new world: v2.
 */
export function bootWorldV(i: BootInputs): WorldV {
  if (i.net) return (i.net as { worldV?: number }).worldV === 2 ? 2 : 1;
  if (i.url === '1' || i.url === '2') return i.url === '2' ? 2 : 1;
  if (i.automated && i.url !== 'auto') return 1;
  if (i.last === '1' || i.last === '2') return i.last === '2' ? 2 : 1;
  if (i.hasV1Save) return 1;
  return NEW_WORLD_V;
}

/** May this save be applied to a running game of version `gameV`? (Only the same version.) */
export function saveFitsWorld(blob: Pick<SaveBlob, 'worldV'> | null | undefined, gameV: WorldV): boolean {
  return saveWorldV(blob) === gameV;
}

/** Migration between world versions: none is safe today (see the header). */
export function canMigrateWorld(from: WorldV, to: WorldV): { ok: boolean; reason: string } {
  if (from === to) return { ok: true, reason: 'same version' };
  return {
    ok: false,
    reason: 'builds, farms and village plots stand on the terrain of their version; the family keeps its world and a new world is created instead',
  };
}

/**
 * T-36 W7 — online rooms. Version of a room created by `createRoom {worldV}` (untrusted input). Until Viktor decides
 * that online rooms open in v2 (HANDOFF, A4), a room without an explicit `worldV: 2` is a v1 room, as all rooms so far.
 */
export const ROOM_WORLD_V: WorldV = 1;
export function roomWorldV(requested: unknown): WorldV {
  return requested === 2 || requested === '2' ? 2 : requested === 1 || requested === '1' ? 1 : ROOM_WORLD_V;
}

/** World version of a room snapshot (`Game.serialize()` JSON, string or parsed); a snapshot without it is v1. */
export function snapshotWorldV(snapshot: string | { state?: { worldV?: unknown } } | null | undefined): WorldV {
  if (!snapshot) return 1;
  let s: { state?: { worldV?: unknown } } | null = null;
  if (typeof snapshot === 'string') {
    try {
      s = JSON.parse(snapshot);
    } catch {
      return 1;
    }
  } else s = snapshot;
  return s?.state?.worldV === 2 ? 2 : 1;
}

/** May this room snapshot restore into a game of version `gameV`? Only the same version: no silent v1 <-> v2. */
export function snapshotFitsWorld(snapshot: Parameters<typeof snapshotWorldV>[0], gameV: WorldV | undefined): boolean {
  return snapshotWorldV(snapshot) === (gameV === 2 ? 2 : 1);
}
