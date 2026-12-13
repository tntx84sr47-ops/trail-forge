/**
 * GX-ATMO: phone atmosphere curves (pure, no three.js).
 * Rain slant/density, morning valley mist, storm flash, smooth weather blend.
 * Off on Low / soft / ?atmo=0. Does not touch vegetation.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function atmoEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]atmo=0(?:&|$)/.test(search);
}

/** Sun elevation 0..1 (same sine as climate / sky). */
export function atmoSun(tod: number): number {
  return Math.max(0, Math.sin((tod - 0.25) * Math.PI * 2));
}

/**
 * Morning valley mist 0..1. Peaks just after dawn over cool air; gone by noon.
 * A little leftover in fog weather.
 */
export function atmoMorningMist(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  const day = atmoSun(tod);
  // Dawn / early morning: strong while the sun is still low (day ≲ 0.35).
  const dawn =
    day <= 0.02 ? 0.55 : day < 0.35 ? 1 - (day - 0.02) / 0.33 : day < 0.5 ? Math.max(0, 1 - (day - 0.35) / 0.15) * 0.35 : 0;
  const fogKeep = weather === 'fog' ? 0.55 : weather === 'rain' ? 0.12 : 0;
  return clamp01(Math.max(dawn * 0.98, fogKeep));
}

/** Extra rain streak lean multiplier from wind (1..2.2). */
export function atmoRainLean(windStr: number, weather: Weather, on: boolean): number {
  if (!on) return 1;
  const storm = weather === 'storm' ? 0.45 : weather === 'rain' ? 0.2 : 0;
  return 1 + clamp01(windStr) * 0.85 + storm;
}

/** 0..1 instance density scale for streaks. */
export function atmoRainDensity(rain: number, weather: Weather, on: boolean): number {
  if (!on) return clamp01(rain);
  const boost = weather === 'storm' ? 1.15 : weather === 'rain' ? 1 : 0.35;
  return clamp01(clamp01(rain) * boost);
}

/** Camera lens drops 0..1. */
export function atmoCamDrops(rain: number, near: number, on: boolean): number {
  if (!on) return 0;
  return clamp01(Math.max(rain * 0.85, near * 0.7));
}

/** Soft ground splash sheet 0..1. */
export function atmoGroundSplash(rain: number, near: number, on: boolean): number {
  if (!on) return 0;
  return clamp01(rain * 0.55 + near * 0.5);
}

/** Thunder delay seconds from flash distance (m). */
export function atmoThunderDelay(distanceM: number): number {
  return Math.min(4.2, Math.max(0.15, distanceM / 80));
}

/** Thunder gain 0..1 from distance. */
export function atmoThunderGain(distanceM: number): number {
  return Math.max(0.08, 1 - distanceM / 220);
}

/**
 * Smooth weather blend weights. Order: clear → cloudy → rain → after (wet clear).
 * storm maps to heavy rain+cloud; fog to cloudy+mist.
 */
export type AtmoBlend = { clear: number; cloudy: number; rain: number; after: number };

export function atmoBlendTarget(weather: Weather, wet: number): AtmoBlend {
  const w = clamp01(wet);
  if (weather === 'storm') return { clear: 0, cloudy: 0.25, rain: 0.75, after: 0 };
  if (weather === 'rain') return { clear: 0, cloudy: 0.35, rain: 0.65, after: 0 };
  if (weather === 'fog') return { clear: 0.15, cloudy: 0.7, rain: 0, after: 0.15 };
  // clear: leftover wet → after-rain feel
  if (w > 0.18) {
    const after = Math.min(0.85, w);
    return { clear: 1 - after, cloudy: after * 0.35, rain: 0, after };
  }
  return { clear: 1, cloudy: 0.12, rain: 0, after: 0 };
}

/** Softstep blend toward target (rate ~0.35–0.7 /s). */
export function atmoBlendApproach(cur: AtmoBlend, tgt: AtmoBlend, dt: number, on: boolean): AtmoBlend {
  if (!on) return tgt;
  const k = Math.min(1, Math.max(0, dt) * 0.55);
  const mix = (a: number, b: number) => a + (b - a) * k;
  return {
    clear: mix(cur.clear, tgt.clear),
    cloudy: mix(cur.cloudy, tgt.cloudy),
    rain: mix(cur.rain, tgt.rain),
    after: mix(cur.after, tgt.after),
  };
}

/** Rain intensity target from blend (replaces hard weather string steps when ATMO on). */
export function atmoRainTarget(blend: AtmoBlend, weather: Weather): number {
  if (weather === 'storm') return Math.max(0.92, blend.rain);
  return clamp01(blend.rain * 0.72 + (weather === 'rain' ? 0.08 : 0));
}

/** Extra cloud cover from cloudy/after blend. */
export function atmoCloudBoost(blend: AtmoBlend, on: boolean): number {
  if (!on) return 0;
  return clamp01(blend.cloudy * 0.55 + blend.after * 0.25 + blend.rain * 0.35);
}

/** Storm cloud flash add-on while fx.flash is hot. */
export function atmoStormGlow(flash: number, weather: Weather, on: boolean): number {
  if (!on || flash <= 0) return 0;
  const ok = weather === 'storm' || weather === 'rain' || weather === 'fog';
  return ok ? clamp01(flash) : clamp01(flash * 0.35);
}

/** Extra draws when ATMO ground splash sheet is visible. */
export const ATMO_EXTRA = { draws: 1, tris: 2 } as const;
