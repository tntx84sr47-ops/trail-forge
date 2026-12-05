/**
 * G153: Rust-like spawn — sleeping mat / bed / tent = bag (respawn);
 * cabin = base (does not set bag by itself).
 */
import type { GameState, PlacedBuild, Vec3 } from './types.ts';

export type SpawnBedKind = 'bed' | 'tent' | 'bag';

export interface SpawnBed {
  x: number;
  y: number;
  z: number;
  uid?: string;
  kind: SpawnBedKind;
}

const BAG_BUILDS = new Set(['bed', 'tent', 'sleeping_bag']);

export function isSpawnBag(id: string): boolean {
  return BAG_BUILDS.has(id);
}

export function ensureSpawnBed(state: GameState): void {
  if (state.spawnBed && typeof state.spawnBed.x === 'number') return;
  // Recover from an existing placed bed/tent owned by the active player
  const b = state.builds.find((x) => isSpawnBag(x.id) && (!x.owner || x.owner === state.activeId));
  if (b) {
    state.spawnBed = { x: b.x, y: b.y, z: b.z, uid: b.uid, kind: b.id === 'tent' ? 'tent' : 'bed' };
  }
}

/** Where knock-out / wake teleports the player. */
export function respawnAt(state: GameState): Vec3 {
  ensureSpawnBed(state);
  if (state.spawnBed) {
    return { x: state.spawnBed.x, y: state.spawnBed.y, z: state.spawnBed.z };
  }
  return { x: state.camp.x, y: state.camp.y, z: state.camp.z + 4 };
}

/** Claim a placed bed/tent as the sleeping bag. Cabin alone never claims. */
export function claimSpawnFromBuild(state: GameState, placed: PlacedBuild): boolean {
  if (!isSpawnBag(placed.id)) return false;
  state.spawnBed = {
    x: placed.x,
    y: placed.y,
    z: placed.z,
    uid: placed.uid,
    kind: placed.id === 'tent' ? 'tent' : 'bed',
  };
  return true;
}

export function clearSpawnIfBuild(state: GameState, uid: string): boolean {
  if (state.spawnBed?.uid === uid) {
    delete state.spawnBed;
    return true;
  }
  return false;
}

/** Re-claim nearest bag build within range (Action). */
export function claimNearestSpawn(state: GameState, range = 3.2): PlacedBuild | null {
  const p = state.player.position;
  let best: PlacedBuild | null = null;
  let bestD = range;
  for (const b of state.builds) {
    if (!isSpawnBag(b.id)) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  if (!best) return null;
  claimSpawnFromBuild(state, best);
  return best;
}
