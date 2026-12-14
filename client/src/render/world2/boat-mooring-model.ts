/**
 * WORLD W94 BOAT-MOORING (S-722b7c9) — pure rules (no three.js, root-testable): a player's rowing boat left at a pier
 * (nobody rowing or sitting in it, not the village ferry) is tied to the pier with one rope, from its bow or stern cleat
 * to the nearest tie point on the pier (a W84 bollard on the deck end or the top of a deck-edge post) within reach.
 * render/world2/boats-mesh.ts draws the rope with the W84 ferry ropes (same InstancedMesh, same sag).
 */

/** Cleats on the drawn rowing boat (local metres: bow toward +z; the hull is 3.6 × 1.25 with the gunwale ~0.25 up). */
export const MOOR = { bow: 1.55, stern: -1.6, cleatY: 0.25, reach: 3.2 } as const;

export interface MoorBoat { x: number; z: number; yaw: number; owner: string; rower: string | null; passenger: string | null }
export interface Tie { x: number; y: number; z: number }

/** Is this boat a player's boat left empty (the ferry is tied by its own W84 ropes)? */
export const leftEmpty = (b: MoorBoat): boolean => !b.owner.startsWith('village:') && !b.rower && !b.passenger;

/** World position of a cleat at local z `lz` (bow / stern) of a boat at (x, z) facing yaw (local +z = (sin yaw, cos yaw)). */
export const cleatAt = (b: { x: number; z: number; yaw: number }, lz: number): { x: number; z: number } => ({ x: b.x + Math.sin(b.yaw) * lz, z: b.z + Math.cos(b.yaw) * lz });

/** The mooring line of a boat: the closest (cleat, tie) pair within MOOR.reach, or null when no pier is near. */
export function mooringLine(b: MoorBoat, ties: readonly Tie[]): { cleat: { x: number; z: number }; tie: Tie; len: number } | null {
  if (!leftEmpty(b)) return null;
  let best: { cleat: { x: number; z: number }; tie: Tie; len: number } | null = null;
  for (const lz of [MOOR.bow, MOOR.stern]) {
    const c = cleatAt(b, lz);
    for (const t of ties) {
      const d = Math.hypot(t.x - c.x, t.z - c.z);
      if (d <= MOOR.reach && (!best || d < best.len)) best = { cleat: c, tie: t, len: d };
    }
  }
  return best;
}
