/**
 * GX-WET2: wet land / weather water (pure, no three.js).
 * Same ?wet=0 / Low / software gate as GX-WET tent soak.
 */

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Shared with GX-WET: off on Low / soft / ?wet=0. */
export function landwetEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]wet=0(?:&|$)/.test(search);
}

/** 0..1 rain soak used for dirt / rock / puddles. */
export function landRainWet(q: 'low' | 'medium' | 'high' | 'ultra', soft: boolean, wet: number, on: boolean): number {
  if (!on || soft || q === 'low') return 0;
  const tier = q === 'medium' ? 0.85 : q === 'high' ? 1 : 1.05;
  return Math.min(1, clamp01(wet) * tier);
}

/** Shore band strength near water even when dry weather. */
export function landEdgeWet(on: boolean, flowOn: boolean): number {
  if (!on) return 0;
  return flowOn ? 1 : 0.55;
}

/** Lake breaker foam from wind (0..1). */
export function surfFoam(windStr: number, gust: number, on: boolean): number {
  if (!on) return 0;
  return clamp01(windStr * 0.85 + gust * 0.35);
}

/** Soft splash loop when within this distance of a rapid base (m). */
export const RAPID_AUDIO_M = 28;

/** Extra draws when landwet is fully on (mist + nothing else; puddles/splash already in WeatherFx). */
export const LANDWET_EXTRA = { draws: 1, tris: 48 } as const;
