/** LEAD S-6376c66 — the pure parts of render/lantern-lights.ts (no three.js, so root tests can import them). */
export const POOL_BY_QUALITY: Record<string, number> = { high: 2, ultra: 4 };
export const PICK_WITHIN = 45; // only lanterns this close to the camera get a light

/** Warm amber lantern glow (linear colour), not fire, not a dim day lamp. */
export function isLanternGlow(r: number, g: number, b: number, intensity: number): boolean {
  if (intensity < 0.3 || r < 0.55) return false;
  const k = g / r;
  return k >= 0.3 && k <= 0.72 && b < 0.2 * r + 0.05;
}

/** Night window used by the lamp posts (world/builds.ts) and the off-hand lantern. */
export const isNight = (tod: number): boolean => tod < 0.23 || tod > 0.77;

type P = { x: number; y: number; z: number };
/** Indices of the `n` candidates nearest to `cam` within PICK_WITHIN, nearest first. */
export function pickNearest(cands: ReadonlyArray<P>, cam: P, n: number): number[] {
  const idx: { i: number; d: number }[] = [];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i]!;
    const d = (c.x - cam.x) ** 2 + (c.y - cam.y) ** 2 + (c.z - cam.z) ** 2;
    if (d <= PICK_WITHIN * PICK_WITHIN) idx.push({ i, d });
  }
  idx.sort((a, b) => a.d - b.d);
  return idx.slice(0, n).map((x) => x.i);
}
