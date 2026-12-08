/**
 * WORLD W30 (S-4baf90e) — animal LOD on the host step. In a v2 world an animal farther than ANIMAL_LOD_M from every
 * player skips its wander step (yaw drift, move, play-wall turn, re-grounding): nobody draws an animal past ~90 m, and
 * on the 2 km v2 map most of the ~400 animals are far from everyone. It resumes the moment anybody comes within range.
 * v1 worlds are unchanged (small map, few animals). Player positions are gathered once per tick (cached by simTime).
 */
import type { GameState } from '../types.ts';

export const ANIMAL_LOD_M = 250;
/** Switch for measurements (tests/world2-w9-interest.test.ts compares interest policies with the LOD off). */
export const animalLod = { on: true };
const R2 = ANIMAL_LOD_M * ANIMAL_LOD_M;

let cacheState: GameState | null = null;
let cacheT = NaN;
const pts: number[] = [];

function playerPoints(state: GameState): number[] {
  if (cacheState === state && cacheT === state.simTime) return pts;
  cacheState = state;
  cacheT = state.simTime;
  pts.length = 0;
  pts.push(state.player.position.x, state.player.position.z);
  for (const sl of Object.values(state.slices ?? {})) {
    const p = sl?.player?.position;
    if (p) pts.push(p.x, p.z);
  }
  return pts;
}

/** True when this animal should skip its wander step this tick (v2 only, farther than ANIMAL_LOD_M from every player). */
export function animalResting(state: GameState, a: { x: number; z: number }, worldV: number): boolean {
  if (worldV !== 2 || !animalLod.on) return false;
  const p = playerPoints(state);
  for (let i = 0; i < p.length; i += 2) {
    const dx = a.x - p[i]!;
    const dz = a.z - p[i + 1]!;
    if (dx * dx + dz * dz < R2) return false;
  }
  return true;
}
