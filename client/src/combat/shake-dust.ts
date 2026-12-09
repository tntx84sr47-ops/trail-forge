/**
 * S-d47587d — a short dust puff at the boss's feet when it shakes: the moment it steps into a new phase (the same step
 * that shakes stuck arrows off in Hardcore, S-ee7c519, and plays the shrug, S-6d679bd). A ring of DUST_N small puffs
 * around the body on the ground, sized to the boss, through the shared particle pool (boss-render's dust hook, the
 * same pool the footfalls use) — no new geometry, no sound. Every mode: dust is not violence, and in Family it is the
 * clearest sign that the boss changed its pattern.
 * Pure (no three.js): `ShakeDust.watch` gives the uids that just stepped into `phase`; `dustRing` the puff spots.
 */
export const DUST_N = 6;
export const shakeDustStats = { puffs: 0, rings: 0, last: '' };

export class ShakeDust {
  private readonly mode = new Map<string, string>();

  /** Once per frame with every boss. Returns the uids that stepped into `phase` this frame (a first sight never counts). */
  watch(bosses: readonly { uid: string; mode: string }[]): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const b of bosses) {
      seen.add(b.uid);
      const was = this.mode.get(b.uid);
      if (b.mode === 'phase' && was !== undefined && was !== 'phase') out.push(b.uid);
      this.mode.set(b.uid, b.mode);
    }
    for (const uid of this.mode.keys()) if (!seen.has(uid)) this.mode.delete(uid);
    return out;
  }
}

/** Puff spots on a ring around a body of height `size` (m) standing at x, z: just outside its feet. */
export function dustRing(x: number, z: number, size: number, n = DUST_N): { x: number; z: number }[] {
  const r = Math.min(2.6, 0.4 + size * 0.28);
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    out.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r });
  }
  return out;
}
