/**
 * GFX-WETGLINT (LIVEOPS) — «lights shine on wet ground»: the rules, pure (no three.js; wetglint.ts and the tests use
 * them). A wet surface is a rough mirror: a light is seen reflected at the mirror point on the ground between it and
 * the eye (where the angles in and out are equal). Roughness smears that point into a long streak running toward the
 * viewer — the long glints of lit windows on a rainy street. It needs a soaked ground (rain or just after it) and a
 * light that faces the viewer.
 */

export const GL2 = {
  /** streak length (× horizontal light–eye distance), clamps (m); width (× pane width) */
  lenK: 0.42,
  lenMin: 1.2,
  lenMax: 14,
  widthK: 0.9,
  /** peak opacity (additive) and how much the ground's texture breaks it up */
  alpha: 0.42,
  breakup: 0.75,
  /** the eye is at least this high over the ground (m) */
  minEye: 0.3,
  maxGlints: 600,
} as const;

export function wetglintOff(search: string): boolean {
  return /[?&]wetglint=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how mirror-like the ground is: soaked (fx.wet), or being rained on. */
export function glintK(wet: number, rain: number): number {
  return Math.max(smooth(0.25, 0.8, wet), smooth(0.1, 0.6, rain));
}

/**
 * The mirror point on flat ground at height g between a light (lx, ly, lz) and the eye (ex, ey, ez): a fraction
 * hL / (hL + hE) of the way from the light's foot to the eye's foot. Also the horizontal light–eye distance and the
 * unit direction from the light's foot toward the eye.
 */
export function mirrorPoint(lx: number, ly: number, lz: number, g: number, ex: number, ey: number, ez: number): { x: number; z: number; d: number; dx: number; dz: number } {
  const hL = Math.max(0, ly - g), hE = Math.max(GL2.minEye, ey - g);
  const vx = ex - lx, vz = ez - lz, d = Math.hypot(vx, vz);
  const t = hL / (hL + hE);
  const dx = d > 1e-6 ? vx / d : 0, dz = d > 1e-6 ? vz / d : 0;
  return { x: lx + vx * t, z: lz + vz * t, d, dx, dz };
}

/** Streak length (m) for a horizontal light–eye distance d. */
export function streakLen(d: number): number {
  return Math.min(GL2.lenMax, Math.max(GL2.lenMin, GL2.lenK * d));
}

/** 0..1 a window shines toward the eye: its outward normal (nx, nz) against the direction to the eye (dx, dz). */
export function facing(nx: number, nz: number, dx: number, dz: number): number {
  return smooth(-0.1, 0.4, nx * dx + nz * dz);
}
