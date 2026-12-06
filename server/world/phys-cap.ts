/**
 * C-A4 stage 2 — how many rooms get physics in one server process.
 *
 * Every Jolt world lives in the one WASM heap of the process; measured on this build: 10 worlds fit, the 11th aborts
 * the module (Aborted(OOM)) and Jolt is then dead for every room. A physics room holds two worlds (players: WORLD
 * W-A3d, mobs: C-A4), so at most MAX_PHYS_ROOMS rooms (8 worlds, headroom for one more) get physics; any further room
 * opens without it (the rules still run; nothing breaks). Raise this when WORLD shrinks the per-world reservation or
 * puts players and mobs in one world.
 */
import type { RoomSim, RoomSimOpts } from './room-sim.ts';

export const MAX_PHYS_ROOMS = 4;

type PhysOpts = Pick<RoomSimOpts, 'phys' | 'mobPhys'>;

/** The physics options for the next room: `want` while fewer than MAX_PHYS_ROOMS loaded rooms use physics, else none. */
export function physOptsFor(sims: Iterable<RoomSim>, want: PhysOpts): PhysOpts {
  if (!want.phys && !want.mobPhys) return {};
  let n = 0;
  for (const s of sims) if (s.phys || s.mobPhys) n++;
  if (n < MAX_PHYS_ROOMS) return want;
  console.warn(`[tf2] physics room cap (${MAX_PHYS_ROOMS}) reached: this room runs without physics`);
  return {};
}
