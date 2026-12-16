/**
 * WORLD W119 V1-HORIZON: the distant country of the family (v1) world. LIVEOPS GFX-HORIZON (client/render/horizon.ts)
 * draws three bands of far hills round the camera, raised toward the v2 Ridge; the v1 world had none, so its meadow
 * ended in a flat line against the sky. Here: whether the v1 world takes the bands, and which way their high side
 * turns: toward where the v1 land itself rises (the highest ground round the camp), so the far hills continue the
 * near ones instead of standing behind a lowland. Pure: no DOM, no three.
 */

export const V1_HORIZON = {
  /** Ground sampled on these rings round the camp (m): far enough to see the lie of the land, inside the ±800 square. */
  radii: [260, 420, 580, 720],
  /** Compass directions sampled. */
  dirs: 32,
  /** Smoothing: the score of a direction is the cos^pow-weighted mean of its neighbours (a broad side, not a spike). */
  pow: 4,
} as const;

interface V1HorizonWorld { worldV?: 1 | 2; camp: { x: number; z: number } }

/** The family (v1) world shows the distant hills too (v2 keeps its own rule: Moontrail only). */
export const v1HorizonOn = (st: { worldV?: 1 | 2 }): boolean => st.worldV !== 2;

const memo = new Map<string, number>();

/**
 * Compass angle (radians, atan2(dx, dz)) from the camp toward where the v1 land rises highest, for the far hills'
 * high side. Deterministic per world (the ground does not move); memoised by seed and camp.
 */
export function v1RidgeAngle(st: V1HorizonWorld & { seed?: number; mapId?: string }, heightAt: (x: number, z: number) => number): number {
  const key = `${st.seed ?? 0}|${st.mapId ?? ''}|${Math.round(st.camp.x)},${Math.round(st.camp.z)}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  const { radii, dirs, pow } = V1_HORIZON;
  const mean: number[] = [];
  for (let i = 0; i < dirs; i++) {
    const a = (i / dirs) * Math.PI * 2;
    let s = 0;
    for (const r of radii) s += heightAt(st.camp.x + Math.sin(a) * r, st.camp.z + Math.cos(a) * r);
    mean.push(s / radii.length);
  }
  let best = 0, bestScore = -Infinity;
  for (let i = 0; i < dirs; i++) {
    let s = 0, w = 0;
    for (let j = 0; j < dirs; j++) {
      const c = Math.cos(((j - i) / dirs) * Math.PI * 2);
      if (c <= 0) continue;
      const k = c ** pow;
      s += k * mean[j]!;
      w += k;
    }
    const score = s / w;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  const ang = (best / dirs) * Math.PI * 2;
  if (memo.size > 16) memo.clear();
  memo.set(key, ang);
  return ang;
}
