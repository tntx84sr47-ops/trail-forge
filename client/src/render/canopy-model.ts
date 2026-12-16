/**
 * GFX-CANOPY (LIVEOPS) — «light in the woods», pure rules (no `three`; root tests import this).
 * C1 sunbeams: when the sun is low and the sky clear, soft light shafts fall through the gaps between nearby crowns.
 * C2 falling leaves: in the woods a few leaves spiral down around the camera, more in wind and storms.
 * Both read the live tree positions (tree-colliders instances, v1 and v2) and are GPU-animated.
 */

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export const SHAFT_MAX: Record<Quality, number> = { low: 0, medium: 4, high: 7, ultra: 9 };
export const LEAF_COUNT: Record<Quality, number> = { low: 0, medium: 48, high: 96, ultra: 140 };

/** Shafts start this high above the gap (crown height) and are never longer than SHAFT_MAX_LEN. */
export const CROWN_H = 6.5;
export const SHAFT_MAX_LEN = 22;
/** Leaves live in a cylinder of this radius around the camera (wrapped in world space, so they do not follow it). */
export const LEAF_R = 10;
export const LEAF_TOP = 7.5;
/** The leaf cloud is centred this far ahead of the camera, where the player looks (follow camera). */
export const LEAF_AHEAD = 9;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** How much "in the woods" the camera is, from the number of trees within 12 m (0 open field … 1 forest). */
export function woodsFactor(treesWithin12m: number): number {
  return smooth(2, 9, treesWithin12m);
}

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

/**
 * Beam strength: low sun only (morning / evening light is what makes shafts; at noon light falls straight and reads as
 * a flat dapple), clear or misty air (fog scatters it best), none in rain / storm / at night.
 */
export function shaftK(sunDirY: number, sunIntensity: number, weather: Weather): number {
  const low = smooth(0.05, 0.14, sunDirY) * (1 - smooth(0.45, 0.72, sunDirY));
  const air = weather === 'clear' ? 1 : weather === 'fog' ? 1.15 : weather === 'rain' ? 0.12 : 0;
  const light = clamp((sunIntensity - 0.3) / 0.8, 0, 1);
  return clamp(low * air * light, 0, 1.15);
}

/** Leaves let go more in wind and storms (state.wind ~0..1). */
export function leafRate(wind: number, weather: Weather): number {
  const w = clamp(Number.isFinite(wind) ? wind : 0, 0, 1.5);
  return clamp(0.35 + 0.45 * w + (weather === 'storm' ? 0.35 : weather === 'rain' ? 0.1 : 0), 0, 1);
}

export type P2 = { x: number; z: number };

/**
 * Gaps between neighbouring crowns near the camera, nearest first: midpoints of tree pairs 3–9 m apart, both within
 * 5–32 m of the camera, at least 5 m from each other. Trees are what make a beam: a lone tree on a meadow gives none.
 */
export function pickGaps(trees: readonly P2[], cx: number, cz: number, max: number): P2[] {
  if (max <= 0) return [];
  const near = trees
    .map((t) => ({ t, d: Math.hypot(t.x - cx, t.z - cz) }))
    .filter((o) => o.d >= 3 && o.d <= 34)
    .sort((a, b) => a.d - b.d)
    .slice(0, 60)
    .map((o) => o.t);
  const gaps: (P2 & { d: number })[] = [];
  for (let i = 0; i < near.length; i++) {
    for (let j = i + 1; j < near.length; j++) {
      const a = near[i]!,
        b = near[j]!;
      const ab = Math.hypot(a.x - b.x, a.z - b.z);
      if (ab < 3 || ab > 9) continue;
      const g = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, d: 0 };
      g.d = Math.hypot(g.x - cx, g.z - cz);
      if (g.d < 5 || g.d > 32) continue;
      gaps.push(g);
    }
  }
  gaps.sort((a, b) => a.d - b.d);
  const out: P2[] = [];
  for (const g of gaps) {
    if (out.length >= max) break;
    if (out.every((o) => Math.hypot(o.x - g.x, o.z - g.z) >= 5)) out.push({ x: g.x, z: g.z });
  }
  return out;
}

/** The shaft for a gap: its top is up the sun ray from the gap, so the light lands exactly in the gap. */
export function shaftFor(gap: P2, groundY: number, sun: { x: number; y: number; z: number }): { top: [number, number, number]; len: number } | null {
  if (sun.y <= 0.04) return null;
  const len = Math.min(SHAFT_MAX_LEN, CROWN_H / sun.y);
  return { top: [gap.x + sun.x * len, groundY + sun.y * len, gap.z + sun.z * len], len };
}

/** Leaf i (seeds in [0,1)^4) at time t: fall phase, height above the camera's ground and alpha. Mirrors LEAF_VERT. */
export function leafAt(s: ArrayLike<number>, i: number, t: number): { life: number; y: number; alpha: number } {
  const sz = s[i * 4 + 2]!,
    sw = s[i * 4 + 3]!;
  const period = 7 + sz * 5;
  const x = t / period + sw;
  const life = x - Math.floor(x);
  const y = LEAF_TOP - life * (LEAF_TOP + 0.1);
  const alpha = smooth(0, 0.06, life) * (1 - smooth(0.9, 1, life));
  return { life, y, alpha };
}

/** `?canopy=0` switches both layers off. */
export function canopyOff(search: string): boolean {
  return /[?&]canopy=0(&|$)/.test(search);
}
