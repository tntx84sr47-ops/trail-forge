/**
 * GFX-GLITTER (LIVEOPS) — «the sun road and the moon road», pure rules (no `three`; root tests import this).
 *
 * Open water is a sea of tiny tilted facets. A facet flashes when it is tilted just right to mirror the sun into your
 * eye: its normal must be the half-way vector between the view and the sun. Cox & Munk (1954) measured how the facet
 * slopes spread with the wind: mean square slope σ² ≈ 0.003 + 0.00512·U (U wind speed, m/s). So:
 * G1 under a low sun the facets that can flash line up into a long narrow road from the sun to your feet; under a high
 *    sun the glitter is a broad pool below it;
 * G2 at night the moon makes the same road, as bright as its phase;
 * G3 wind spreads the slopes: a wider, more broken road; calm water a narrow bright one. Rain or storm: none.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type V3 = [number, number, number];

export const GL = {
  /** the road is drawn from here to `far` (m) from the camera, in a fan round the body's azimuth */
  near: 2,
  far: 260,
  /** fan cells (across, along) */
  across: 24,
  along: 72,
  /** nearby river / pool water sheets fed to the shader */
  sheets: 24,
  /** wind (m/s) for windU.str 0 and 1 */
  windMin: 1.5,
  windMax: 10,
  /** the lake outline mask (texels a side) */
  mask: 128,
  /** the glint cell size (m) near the camera, growing with distance */
  cell: 0.35,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function glitterOff(search: string): boolean {
  return /[?&]glitter=0(&|$)/.test(search);
}

/** Cox–Munk mean square slope for a wind speed U (m/s). */
export function slopeVar(windMs: number): number {
  return 0.003 + 0.00512 * Math.max(0, windMs);
}

/** Wind speed (m/s) from the game's wind strength 0..1. */
export function windMs(str: number): number {
  return GL.windMin + (GL.windMax - GL.windMin) * clamp(str, 0, 1);
}

/**
 * How brightly the water at point p glitters for an eye at e and a light in direction s (unit): the facet tilt needed
 * (the half vector's angle from vertical) against the slope spread, times Fresnel. 0..~1.
 */
export function glintAt(p: V3, e: V3, s: V3, sigma2: number): number {
  const v = norm([e[0] - p[0], e[1] - p[1], e[2] - p[2]]);
  const h = norm([v[0] + s[0], v[1] + s[1], v[2] + s[2]]);
  if (h[1] <= 0.02 || v[1] <= 0) return 0;
  const tan2 = (1 - h[1] * h[1]) / (h[1] * h[1]);
  const c = Math.max(0, v[0] * h[0] + v[1] * h[1] + v[2] * h[2]);
  const fres = 0.02 + 0.98 * Math.pow(1 - c, 5);
  return Math.exp(-tan2 / sigma2) * (0.25 + 0.75 * fres);
}

/** The fan's half-angle (rad) round the body's azimuth: narrow for a low body, wide for a high one. */
export function fanHalf(sinEl: number): number {
  return clamp(0.22 + 1.6 * Math.max(0, sinEl), 0.22, 1.3);
}

/** Light strength (0..1) of the road's source: the sun while it is up, else the moon by its phase; weather. */
export function sourceK(sunSin: number, moonIllum: number, weather: Weather): { k: number; moon: boolean } {
  const w = weather === 'clear' ? 1 : weather === 'fog' ? 0.35 : 0;
  if (sunSin > -0.02) return { k: w * smooth(-0.02, 0.03, sunSin), moon: false };
  const dark = smooth(0.05, 0.18, -sunSin);
  return { k: w * dark * moonIllum * 2.2, moon: true };
}

/** The road's colour: deep gold for a low sun, white-gold high up, silver for the moon. */
export function roadColor(sinEl: number, moon: boolean): V3 {
  if (moon) return [0.78, 0.84, 1];
  const t = smooth(0.02, 0.4, sinEl);
  return [1, 0.78 + 0.18 * t, 0.52 + 0.36 * t];
}

/** Sheets (rivers, pools) near the fan: centres within the fan's reach of the camera, nearest first. */
export function fanSheets(
  sheets: readonly { x: number; z: number; y: number; r: number }[],
  cx: number,
  cz: number,
  az: number,
  half: number,
  max: number = GL.sheets,
): { x: number; z: number; y: number; r: number }[] {
  const out: { s: { x: number; z: number; y: number; r: number }; d: number }[] = [];
  for (const s of sheets) {
    const dx = s.x - cx, dz = s.z - cz, d = Math.hypot(dx, dz);
    if (d - s.r > GL.far) continue;
    let da = Math.atan2(dz, dx) - az;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    const slack = Math.atan2(s.r * 2.2 + 4, Math.max(d, 1));
    if (d > s.r * 2.2 + 4 && Math.abs(da) > half + slack) continue;
    out.push({ s, d });
  }
  return out
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((o) => o.s);
}
