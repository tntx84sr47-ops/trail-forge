import { DOOR_AT, ROOM_R, type DungeonDef } from './combat/dungeons.ts';
import { toWorld, type DungeonSpace } from './combat/space-provider.ts';

/**
 * LEAD ART-INT-2 — where the dungeon kit stands in the live world. Pure and deterministic (no random, no clock); the client only adds terrain heights.
 * Everything is a ruin you can walk through (visual only, no collision): a threshold at the door (an open doorway flanked by wall stubs across the path),
 * and for every room a paved pad (3 x 3 floor tiles) inside a broken ring of low walls with gaps along the way in and the way on.
 * Module ids are those of client/src/mobs/dungeon-recipes.ts (floor / wall / doorway); sizes: floor 2 x 2 m, wall 2 m wide.
 */
export type ArtKind = 'floor' | 'wall' | 'doorway';
export interface ArtModule { id: ArtKind; x: number; z: number; yaw: number }

export const RING_R = ROOM_R - 0.8;
export const RING_N = 12;
/** Half-angle (radians) of the gap left in the ring toward the way in and the way on. */
export const GAP = (40 * Math.PI) / 180;
const norm = (a: number) => { let r = a % (Math.PI * 2); if (r > Math.PI) r -= Math.PI * 2; if (r < -Math.PI) r += Math.PI * 2; return r; };

/** yaw that turns a module's local x axis (its width) to the world direction (dx, dz). three: local x -> (cos yaw, 0, -sin yaw). */
export const yawAlong = (dx: number, dz: number): number => Math.atan2(-dz, dx);

export function dungeonArtLayout(d: Pick<DungeonSpace, 'x' | 'z' | 'fx' | 'fz'>, def: DungeonDef): ArtModule[] {
  const sp = d as DungeonSpace;
  const out: ArtModule[] = [];
  const axis = Math.atan2(d.fz, d.fx); // toward the door
  // the door: a doorway across the path, wall stubs on both sides
  const door = toWorld(sp, DOOR_AT);
  const px = -d.fz, pz = d.fx; // across the path
  const yawD = yawAlong(px, pz);
  out.push({ id: 'doorway', x: door.x, z: door.z, yaw: yawD });
  for (const k of [-3, -1.5, 1.5, 3]) out.push({ id: 'wall', x: door.x + px * k * 1.4, z: door.z + pz * k * 1.4, yaw: yawD });
  // the rooms
  for (const r of def.rooms) {
    const c = toWorld(sp, r.at, r.side ?? 0);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push({ id: 'floor', x: c.x + i * 2, z: c.z + j * 2, yaw: 0 });
    for (let i = 0; i < RING_N; i++) {
      const th = (i / RING_N) * Math.PI * 2 + 0.2;
      if (Math.abs(norm(th - axis)) < GAP || Math.abs(norm(th - axis - Math.PI)) < GAP) continue;
      const tx = -Math.sin(th), tz = Math.cos(th); // tangent
      out.push({ id: 'wall', x: c.x + Math.cos(th) * RING_R, z: c.z + Math.sin(th) * RING_R, yaw: yawAlong(tx, tz) });
    }
  }
  return out;
}
