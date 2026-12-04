/**
 * T-36 W10 — v2 per-step helpers found by the world soak (scripts/soak-world.mjs).
 *
 * Perf: resource nodes never move, so their ground height is computed once per node object instead of
 * on every step (the soak measured ~1850 v2 heightAt calls per step for ~1300 nodes, ~75 % of a 3-player step).
 * v1 keeps the per-step update exactly (state hashes unchanged). A new object (deserialize, respawn) is grounded again.
 */
const grounded = new WeakSet<object>();

export function groundNode(n: { x: number; y: number; z: number }, heightAt: (x: number, z: number) => number, worldV: 1 | 2): void {
  if (worldV === 2 && grounded.has(n)) return;
  n.y = heightAt(n.x, n.z);
  if (worldV === 2) grounded.add(n);
}

/** Animals wander forever (yaw random walk); in v2 they turn back at the play wall instead of leaving the world. */
export const ANIMAL_WALL = 980;
export function keepAnimalInPlay(a: { x: number; z: number; yaw: number }, worldV: 1 | 2): void {
  if (worldV !== 2) return;
  if (Math.abs(a.x) <= ANIMAL_WALL && Math.abs(a.z) <= ANIMAL_WALL) return;
  a.x = Math.max(-ANIMAL_WALL, Math.min(ANIMAL_WALL, a.x));
  a.z = Math.max(-ANIMAL_WALL, Math.min(ANIMAL_WALL, a.z));
  a.yaw = Math.atan2(-a.x, -a.z); // head back toward the middle of the map
}
