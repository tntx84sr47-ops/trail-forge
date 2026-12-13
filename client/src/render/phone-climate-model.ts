/**
 * GX-CLIMATE: day/night + weather feel on the phone path.
 * Pure (no three.js). Distinct from GFX-2 (#1501), which is a CSS mix-blend on
 * #tf-grade at blue hour — this module is 3D: dome clouds, wind-driven ground
 * shadows, humidity aerial perspective, rain darkening on water.
 *
 * 0 on Low / software / battery saver / ?climate=0.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Leftover rain + weather. 0.12 on a dry clear day, 1 in fog. */
export function humidity(weather: Weather, wet: number): number {
  const w = clamp01(wet);
  if (weather === 'fog') return 1;
  if (weather === 'storm') return Math.min(1, 0.82 + 0.18 * w);
  if (weather === 'rain') return Math.min(1, 0.58 + 0.28 * w);
  return 0.12 + 0.38 * w;
}

/** Sun elevation 0..1 from time-of-day (same sine as sky.ts / grade-model). */
export function sunDay(tod: number): number {
  return Math.max(0, Math.sin((tod - 0.25) * Math.PI * 2));
}

/**
 * Extra 3D fog factor (0..0.55). Humidity-led. A little more at dawn/dusk because
 * cool air holds haze — NOT the GFX-2 CSS overlay.
 */
export function phoneHaze(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  tod: number,
  weather: Weather,
  wet: number,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const h = humidity(weather, wet);
  const day = sunDay(tod);
  const twilight = day > 0.02 && day < 0.32 ? 1 - (day - 0.02) / 0.3 : day <= 0.02 ? 0.55 : 0;
  const tier = q === 'medium' ? 0.82 : q === 'high' ? 1 : 1.12;
  return Math.min(0.55, (0.22 * h + 0.16 * twilight * (0.35 + 0.65 * h)) * tier);
}

/** 0..1 drifting cloud cover in the sky dome. Thinner at night, thicker in rain. */
export function phoneCloud(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  tod: number,
  weather: Weather,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const day = sunDay(tod);
  const cover = weather === 'storm' ? 1 : weather === 'rain' ? 0.88 : weather === 'fog' ? 0.62 : 0.52;
  const night = 1 - Math.min(1, day / 0.12);
  const vis = 0.28 + 0.72 * (1 - 0.55 * night);
  const tier = q === 'medium' ? 0.85 : q === 'high' ? 1 : 1.1;
  return Math.min(1, cover * vis * tier);
}

/** 0..1 wind-driven cloud-shadow strength on terrain. Needs daylight. */
export function phoneCloudShadow(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  tod: number,
  weather: Weather,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const day = sunDay(tod);
  if (day < 0.06) return 0;
  const rain = weather === 'storm' || weather === 'rain' ? 0.45 : 1;
  const tier = q === 'medium' ? 0.85 : q === 'high' ? 1 : 1.12;
  return Math.min(1, smooth(0.06, 0.22, day) * rain * tier);
}

/** Extra rain darkening on the lake body (0..1). Cheap ALU, existing uRain. */
export function phoneWaterRain(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  rain: number,
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  const tier = q === 'medium' ? 0.85 : 1;
  return Math.min(1, clamp01(rain) * tier);
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function climateEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]climate=0(?:&|$)/.test(search);
}
