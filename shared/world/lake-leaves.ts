/**
 * WORLD W51 (S-0a9153c): a few autumn leaves on the lake drift slowly toward the outflow (the W46 river leaves then
 * carry on down the river). This picks the drift direction; the lake water shader (client/src/render/terrain.ts) draws
 * them. Pure.
 */
export const LAKE_LEAVES = {
  /** Drift speed, m/s (a still lake: much slower than a river). */
  speed: 0.12,
  /** A river leaves the lake if its first point is within the lake radius plus this, m. */
  reach: 60,
  /** No outflow (v1): a gentle breeze from the north-west. */
  fallback: { x: 0.6, z: 0.8 },
} as const;

interface RiverLike {
  outlet: string;
  pts: readonly { x: number; z: number }[];
}

/** Unit direction from the lake centre to the start of the river that drains it (nearest start), else the fallback. */
export function lakeDriftDir(rivers: readonly RiverLike[] | undefined, lake: { x: number; z: number }, lakeRadius: number): { x: number; z: number } {
  let best: { x: number; z: number } | null = null;
  let bd = lakeRadius + LAKE_LEAVES.reach;
  for (const r of rivers ?? []) {
    const p = r.pts[0];
    if (!p || r.outlet === 'lake') continue; // rivers that end in the lake flow in, not out
    const d = Math.hypot(p.x - lake.x, p.z - lake.z);
    if (d > 1e-6 && d <= bd) {
      bd = d;
      best = { x: (p.x - lake.x) / d, z: (p.z - lake.z) / d };
    }
  }
  return best ?? { ...LAKE_LEAVES.fallback };
}
