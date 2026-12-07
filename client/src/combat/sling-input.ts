/** COMBAT RANGED-1 R1 — hold Fire = spin, release = throw: the commands for one frame (pure, no three: root tests import it). */
export type Cmd = { type: 'aim'; on: boolean } | { type: 'fire'; lead?: 1 }; // K2: lead = a touch release (aim-lead.ts)

/** What Fire held / released means this frame (pure; exported for tests). */
export function slingInput(prevHeld: boolean, held: boolean, slingInHand: boolean, aiming: boolean, blocked: boolean): Cmd[] {
  if (!slingInHand || blocked) return prevHeld && !held && aiming ? [{ type: 'aim', on: false }] : [];
  if (held && !prevHeld) return [{ type: 'aim', on: true }];
  if (!held && prevHeld) return aiming ? [{ type: 'fire' }, { type: 'aim', on: false }] : [];
  return [];
}
