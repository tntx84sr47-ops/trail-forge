/**
 * LEAD G-5b (docs/design/GUILD-ECONOMY-1.md §4.7 "hired villagers staff a shop shelf"): the SHOPKEEPER as a body in the world.
 * Rules (hire / fire / pay) live in shops.ts; this file is the light part other lanes call without importing the economy:
 *  - `isKeeper(n)`: the villager is busy at a player's shop (no production crew, no council task, the village sim leaves him to
 *    the host game, like a hired helper);
 *  - `keeperStep(state, n, dt, heightAt)`: he walks to the front of the shop and stands there facing the street, with a small
 *    "serving" motion now and then. Returns false when he is not a keeper (the caller goes on as before).
 * No imports beyond types, so villages/sim.ts and production.ts can use it without an import cycle.
 */
import type { GameState, NpcState } from './types.ts';

type Keeper = NpcState & { shopKeep?: string };

export const isKeeper = (n: NpcState): boolean => typeof (n as Keeper).shopKeep === 'string' && (n as Keeper).shopKeep !== '';

/** Where the keeper stands: 1.3 m in front of the crate (its facing), so he never blocks the owner's own reach. */
export function keeperSpot(b: { x: number; z: number; rot?: number }): { x: number; z: number; yaw: number } {
  const yaw = Number.isFinite(b.rot) ? (b.rot as number) : 0;
  return { x: b.x + Math.sin(yaw) * 1.3, z: b.z + Math.cos(yaw) * 1.3, yaw };
}

const WALK = 1.4;

export function keeperStep(state: GameState, n: NpcState, dt: number, heightAt: (x: number, z: number) => number): boolean {
  const uid = (n as Keeper).shopKeep;
  if (!uid) return false;
  const b = state.builds.find((x) => x.uid === uid);
  if (!b) return false; // the shop is gone: shops.ts drops the flag on its tick; until then the village sim is skipped harmlessly
  const s = keeperSpot(b);
  n.tx = s.x;
  n.tz = s.z;
  const dx = s.x - n.x;
  const dz = s.z - n.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.35) {
    const step = Math.min(d, WALK * dt);
    n.yaw = Math.atan2(dx, dz);
    n.x += (dx / d) * step;
    n.z += (dz / d) * step;
    n.anim = 'walk';
  } else {
    n.yaw = s.yaw; // facing the street (away from the crate)
    // a short "serving" gesture every ~9 s (deterministic on sim time, no random numbers)
    const t = (state.simTime ?? 0) % 9;
    n.anim = t < 1.4 ? 'work' : 'idle';
  }
  n.y = heightAt(n.x, n.z);
  return true;
}
