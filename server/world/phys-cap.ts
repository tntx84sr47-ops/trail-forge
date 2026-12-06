/**
 * C-A4 — how many rooms get physics in one server process.
 *
 * Every Jolt world lives in the one WASM heap of the process: 10–11 worlds fit (measured by COMBAT and WORLD, both wasm
 * builds), the next aborts the module (Aborted(OOM)) and Jolt is then dead for every room. So the process holds at most
 * MAX_PHYS_WORLDS worlds (headroom kept); a room that would go over opens without physics (the rules still run).
 * Stage 2 rooms held two worlds (players: WORLD W-A3d, mobs: C-A4) → 4 rooms. Stage 3: with Jolt preloaded (the
 * TF_PHYS server path) players sweep into the mob world, one world per room → MAX_PHYS_ROOMS = 8 rooms.
 */
import { joltLoaded } from '../../shared/physics/jolt-world.ts';
import type { RoomSim, RoomSimOpts } from './room-sim.ts';

export const MAX_PHYS_WORLDS = 8;
/** Rooms with physics when every room shares one world (Jolt preloaded). */
export const MAX_PHYS_ROOMS = MAX_PHYS_WORLDS;

type PhysOpts = Pick<RoomSimOpts, 'phys' | 'mobPhys'>;

/** Jolt worlds a new room with these options will hold. */
export function worldsFor(want: PhysOpts): number {
  if (want.phys && want.mobPhys) return joltLoaded() ? 1 : 2;
  return (want.phys ? 1 : 0) + (want.mobPhys ? 1 : 0);
}

/** The physics options for the next room: `want` while its worlds still fit under MAX_PHYS_WORLDS, else none. */
export function physOptsFor(sims: Iterable<RoomSim>, want: PhysOpts): PhysOpts {
  const need = worldsFor(want);
  if (!need) return {};
  let n = 0;
  for (const s of sims) n += s.physWorlds;
  if (n + need <= MAX_PHYS_WORLDS) return want;
  console.warn(`[tf2] physics world cap (${MAX_PHYS_WORLDS} Jolt worlds) reached: this room runs without physics`);
  return {};
}
