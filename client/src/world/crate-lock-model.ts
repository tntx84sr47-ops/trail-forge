/**
 * GFX-40 (ITEMS/GFX): a crate shows who can open it. A crate's access (rights.ts: personal / family / public, legacy
 * `locked` → personal) was only in its menu. Now it shows on the crate's front like on a real chest: personal — an iron
 * padlock through the hasp; family — a wooden peg through the staple (anyone of the family can pull it); public — the
 * hasp hangs open, swung aside. Pure model, without three.
 */
import type { PlacedBuild } from '@shared/types.ts';
import { accessOf } from '@shared/rights.ts';
import { isContainer } from '@shared/container.ts';

export type LockLook = 'padlock' | 'peg' | 'open';
/** Crates with a lock drawn at once (the nearest ones). */
export const LOCKS_MAX = 12;
/**
 * Hardware on the crate's front, crate-local metres from its base centre (the crate is 0.9 m: front face at z 0.45):
 * the hasp plate under the lid band, the staple / lock below it.
 */
export const HASP = { y: 0.72, z: 0.462, h: 0.15 } as const;
export const LOCK = { y: 0.6, z: 0.49 } as const;
/** An open hasp hangs swung aside by this angle (rad). */
export const OPEN_SWING = 0.75;

export function lockLook(b: PlacedBuild): LockLook | null {
  if (b.native || !isContainer(b) || (b.stage && b.stage !== 'done')) return null;
  const a = accessOf(b as never);
  return a === 'personal' ? 'padlock' : a === 'family' ? 'peg' : 'open';
}

/** The nearest crates with their look, at most LOCKS_MAX, within `near` metres. */
export function lockedNear(builds: ReadonlyArray<PlacedBuild>, focus: { x: number; z: number }, near: number): { b: PlacedBuild; look: LockLook }[] {
  const out: { b: PlacedBuild; look: LockLook; d: number }[] = [];
  for (const b of builds) {
    const d = Math.hypot(b.x - focus.x, b.z - focus.z);
    if (d >= near) continue;
    const look = lockLook(b);
    if (look) out.push({ b, look, d });
  }
  out.sort((a, c) => a.d - c.d || a.b.uid.localeCompare(c.b.uid));
  return out.slice(0, LOCKS_MAX).map(({ b, look }) => ({ b, look }));
}

export function lockKey(list: ReadonlyArray<{ b: PlacedBuild; look: LockLook }>): string {
  return list.map(({ b, look }) => `${b.uid}@${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)}=${look}`).join('|');
}
