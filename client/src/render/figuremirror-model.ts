/**
 * GFX-FIGUREMIRROR (LIVEOPS) — «people and animals reflected in the lake»: the rules, pure (no three.js;
 * figuremirror.ts and the tests use them).
 * GFX-SHOREMIRROR bakes the still land into the lake. What moves (the family, Adam, Jacqueline, other players, deer,
 * horses, boats) needs a live reflection: a mirrored camera renders only those figures near the water, at a third of
 * the screen's resolution, and the lake overlay samples it in screen space, shaken by the ripples and the gust patches.
 * The figures are picked by a render layer of their own; every light gets that layer too, so the light count (and so
 * every material's program) stays exactly as for the screen: no shader compiles.
 */

export const FM = {
  /** the render layer the figures (and all lights) are put on for the mirrored camera */
  layer: 5,
  /** a figure counts when within the lake's half-size plus this (m) of its centre and its feet at most `aboveM` over the water */
  marginM: 12,
  aboveM: 6,
  /** the camera must be this close to the lake centre (m) */
  camNearM: 230,
  /** render target: the drawing buffer divided by this, at most this wide */
  rtDiv: 3,
  rtMax: 640,
  /** screen-space shake of the reflection per unit of normal tilt */
  distort: 0.9,
  /** reflectance on top of Fresnel: water is dark next to a figure, so its reflection reads even looking down a little */
  base: 0.28,
  maxA: 0.85,
  /** the water takes a little of the light */
  tint: 0.82,
  /** rescan the scene for figures and lights at most this often (s) */
  scanS: 1.2,
} as const;

export function figuremirrorOff(search: string): boolean {
  return /[?&]figuremirror=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The mirror image of a point in the water plane y = w. */
export function mirrorPoint(p: { x: number; y: number; z: number }, w: number): { x: number; y: number; z: number } {
  return { x: p.x, y: 2 * w - p.y, z: p.z };
}

/** Render-target size for a drawing buffer of w×h. */
export function rtSize(w: number, h: number): [number, number] {
  let rw = Math.max(1, Math.round(w / FM.rtDiv));
  let rh = Math.max(1, Math.round(h / FM.rtDiv));
  if (rw > FM.rtMax) { rh = Math.max(1, Math.round((rh * FM.rtMax) / rw)); rw = FM.rtMax; }
  return [rw, rh];
}

/** Whether a figure at (x, y, z) stands where the lake can mirror it. */
export function nearWater(x: number, y: number, z: number, cx: number, cz: number, half: number, waterY: number): boolean {
  return Math.hypot(x - cx, z - cz) <= half + FM.marginM && y <= waterY + FM.aboveM && y >= waterY - 3;
}

/** How much of the figure's light the water gives back at a view whose cosine to the normal is `cosV`. */
export function reflectance(cosV: number): number {
  const f = 0.02 + 0.98 * Math.pow(1 - clamp01(cosV), 5);
  return Math.min(FM.maxA, f + FM.base);
}
