/**
 * WORLD W32 (S-883adec): a fresh player in a v2 world must not open the game looking through a tree.
 *
 * The camp keeps the v1 ring of camp trees (create-game spawnResources) and every player starts a few metres from the
 * tent, all with the same yaw. On v2 that yaw put a ring tree or the tent between the third-person camera (5.5 m
 * behind, client/src/camera/rig.ts) and a guest: in 4 of 5 guest slots a trunk filled half the screen (g46 shot).
 * Fix: when a guest joins, keep the planned yaw if the camera line is clear, else turn to the nearest yaw whose line is clear
 * (steps of 10°, both ways). The host keeps the framed opening view (tent + fire; checked by eye, not hidden). Nothing is
 * moved or removed: the camp trees stay for the first wood quest. v1 untouched.
 */
import type { GameState } from '../types.ts';

/** Third-person camera distance behind the player (client CameraRig default). */
export const SPAWN_CAM_BACK = 5.5;
/** A tree within this of the camera line hides the player (trunk + crown). */
export const SPAWN_TREE_CLEAR = 2.0;
/** The A-frame tent at the camp centre, as a disc. */
export const SPAWN_TENT_R = 2.6;

type Disc = { x: number; z: number; r: number };

/** Obstacles that hide a player from the camera: trees (any hp) and the camp tent. */
export function viewBlockers(state: Pick<GameState, 'resources' | 'camp'>, x: number, z: number): Disc[] {
  const out: Disc[] = [{ x: state.camp.x, z: state.camp.z, r: SPAWN_TENT_R }];
  const R = SPAWN_CAM_BACK + SPAWN_TREE_CLEAR + 1;
  for (const r of state.resources) {
    if (r.kind !== 'tree' || Math.abs(r.x - x) > R || Math.abs(r.z - z) > R) continue;
    out.push({ x: r.x, z: r.z, r: SPAWN_TREE_CLEAR });
  }
  return out;
}

/** How many obstacles stand on the segment camera → 1 m short of the player for this yaw (a tree right beside them is fine). */
export function camLineBlocked(blockers: Disc[], x: number, z: number, yaw: number): number {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const cx = x - fx * SPAWN_CAM_BACK;
  const cz = z - fz * SPAWN_CAM_BACK;
  let n = 0;
  for (const b of blockers) {
    const vx = b.x - cx;
    const vz = b.z - cz;
    const along = Math.max(0, Math.min(SPAWN_CAM_BACK - 1, vx * fx + vz * fz));
    if (Math.hypot(cx + fx * along - b.x, cz + fz * along - b.z) < b.r) n++;
  }
  return n;
}

/** The yaw nearest `yaw` (10° steps, alternating sides) with a clear camera line; the least blocked one if none is. */
export function clearSpawnYaw(blockers: Disc[], x: number, z: number, yaw: number): number {
  let best = yaw;
  let bestN = Infinity;
  for (let k = 0; k <= 18; k++) {
    for (const s of k === 0 ? [0] : [1, -1]) {
      const y = yaw + (s * k * Math.PI) / 18;
      const n = camLineBlocked(blockers, x, z, y);
      if (n === 0) return y;
      if (n < bestN) {
        bestN = n;
        best = y;
      }
    }
  }
  return best;
}

/** Turn a freshly joined v2 guest so the camera sees them. v1 and players who already moved are left alone. */
export function faceClearView(state: Pick<GameState, 'resources' | 'camp'>, p: { position: { x: number; z: number }; yaw: number }, worldV: number): void {
  if (worldV !== 2) return;
  p.yaw = clearSpawnYaw(viewBlockers(state, p.position.x, p.position.z), p.position.x, p.position.z, p.yaw);
}
