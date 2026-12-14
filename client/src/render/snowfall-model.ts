/**
 * GFX-SNOWFALL — pure rules (no three.js): above the snowline (GFX-SNOWLINE, render/snowline.ts) rain falls as snow.
 * How much of the precipitation around the camera is snow, how many flakes, how fast they fall and drift; render/snowfall.ts
 * draws them (one instanced draw) and thins the rain streaks of render/weather.ts by the same share.
 */

/** Below line - BAND_LOW the camera sees only rain, from line + BAND_HIGH only snow; sleet in between. */
export const BAND_LOW = 28;
export const BAND_HIGH = 2;
/** At most this many flakes (instanced quads), and never more than this share of the quality's rain streak count. */
export const MAX_FLAKES = 900;
export const FLAKE_SHARE = 0.75;

export const snowfallOn = (search: string): boolean => new URLSearchParams(search).get('snowfall') !== '0';

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Share of the precipitation around a camera at height camY that is snow (0 = rain, 1 = snow). */
export function snowShare(camY: number, line: number): number {
  if (!Number.isFinite(camY) || !Number.isFinite(line)) return 0;
  return smoothstep(line - BAND_LOW, line + BAND_HIGH, camY);
}

/** Flakes to draw for the quality's streak budget (weather.ts `streaks`: 0 on Low / battery saver = none). */
export function flakeCount(streaks: number, share: number): number {
  if (!(streaks > 0) || !(share > 0.02)) return 0;
  return Math.min(MAX_FLAKES, Math.round(streaks * FLAKE_SHARE));
}

/** Fall speed in m/s: real snowflakes fall ~1–1.5 m/s; a storm drives them down faster and sideways. */
export const fallSpeed = (weather: string): number => (weather === 'storm' ? 2.6 : 1.25);

/** Sideways drift in m/s along the wind direction (state.wind 0..1). */
export const driftSpeed = (weather: string, wind: number): number => 0.6 + 2.4 * Math.max(0, Math.min(1, wind)) + (weather === 'storm' ? 2 : 0);

/** The rain uniform (uRain, per-streak visibility threshold) after the snow took its share. */
export const rainLeft = (uRain: number, share: number): number => uRain * (1 - Math.max(0, Math.min(1, share)));

/** Share of the flakes shown (per-flake threshold like the rain's uRain): snow reads thinner than rain streaks, so it runs denser. */
export const snowAmount = (uRain: number, share: number): number => Math.min(1, Math.max(0, uRain) * Math.max(0, Math.min(1, share)) * 1.8);
