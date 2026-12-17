/**
 * GFX-SUNRAYS (LIVEOPS) — «rays and mirage», pure rules (no `three`; root tests import this).
 *
 * K1 crepuscular rays: when the sun is low (golden hour, and for a while after it has set) the shadows of clouds and hills
 *    cut the lit haze into bright and dark rays that fan across the sky from the sun's point.
 * K2 anticrepuscular rays: the same (parallel) rays, seen in perspective, converge again on the antisolar point, low over
 *    the opposite horizon; fainter.
 * K3 the mirage: on hot afternoons the air over sun-baked flat ground bends the light of the low sky down, so a thin
 *    shimmering band of «water» lies on the far flat horizon and hides the feet of distant things.
 */
import { sunSin } from './twilight-model.ts';

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';

export const RAYS = {
  /** the rays begin when the sun is this low (sin of its height, ~13°) and are gone this far below the horizon (~7°) */
  fromSin: 0.22,
  belowSin: 0.12,
  /** antisolar rays: their share of the solar ones */
  anti: 0.5,
} as const;

export const MIRAGE = {
  /** the band lies on a ring this far out (m), its top this high over the ground there (m) */
  dist: 420,
  top: 3.4,
  /** ring segments (the ground under the band is sampled once per segment) */
  segs: 72,
  /** the ground there may rise at most this much over the camera's ground, and must be this flat (m spread round it) */
  maxRise: 7,
  maxSpread: 3,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function sunraysOff(search: string): boolean {
  return /[?&]sunrays=0(&|$)/.test(search);
}

/** How clear the air must be for each layer: rays show in clear air and in light haze, not under rain clouds. */
export function airK(weather: Weather): number {
  return weather === 'clear' ? 1 : weather === 'fog' ? 0.55 : weather === 'rain' ? 0.25 : 0;
}

/** K1: strength of the crepuscular rays (0..1) for the game clock. */
export function raysK(tod: number, weather: Weather): number {
  const s = sunSin(tod);
  const k = s >= 0 ? 1 - smooth(RAYS.fromSin * 0.35, RAYS.fromSin, s) : 1 - smooth(RAYS.belowSin * 0.3, RAYS.belowSin, -s);
  return k * airK(weather);
}

/** K2: strength of the antisolar rays. */
export function antiK(tod: number, weather: Weather): number {
  return raysK(tod, weather) * RAYS.anti;
}

/** K3: strength of the mirage: dry season, clear sky, the hot early afternoon (peak ~14:00, tod 0.58). */
export function mirageK(tod: number, weather: Weather, season: Season): number {
  if (weather !== 'clear') return 0;
  const t = ((tod % 1) + 1) % 1;
  const hot = smooth(0.45, 0.53, t) * (1 - smooth(0.64, 0.71, t));
  return hot * (season === 'dry' ? 1 : 0.35);
}

/** Sun direction as sky.ts places the sun (unit vector), for the game clock. */
export function sunDir(tod: number): [number, number, number] {
  const a = (tod - 0.25) * Math.PI * 2;
  const x = Math.cos(a) * 180, y = Math.sin(a) * 180, z = Math.sin(a * 0.35) * 40;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

/**
 * K3: how much mirage a ring segment carries, from the ground at the band (h), the camera's ground (h0) and the spread
 * of the ground round the band point (max − min over a few samples): only far ground about level with the camera's and flat.
 */
export function mirageSeg(h: number, h0: number, spread: number): number {
  const rise = h - h0;
  return (1 - smooth(MIRAGE.maxRise * 0.5, MIRAGE.maxRise, rise)) * (1 - smooth(-30, -60, rise)) * (1 - smooth(MIRAGE.maxSpread * 0.5, MIRAGE.maxSpread, spread));
}

/** The ray pattern along the bearing round the sun (b in radians): 1 lit, −1 shadow, 0 neutral; deterministic per seed. */
export function rayPattern(b: number, seed: number): number {
  const n = (x: number) => {
    const i = Math.floor(x), f = x - i;
    const h = (k: number) => {
      const v = Math.sin((k + seed * 17.3) * 127.1) * 43758.5453;
      return v - Math.floor(v);
    };
    const u = f * f * (3 - 2 * f);
    return h(i) * (1 - u) + h(i + 1) * u;
  };
  const v = n(b * 7) * 0.65 + n(b * 19) * 0.35;
  return clamp((v - 0.5) * 2.4, -1, 1);
}
