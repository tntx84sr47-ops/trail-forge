/**
 * GX-SKYFIT: ALU dome clouds pick up the painted panorama's colour, density and
 * sun direction; crepuscular shafts at sunrise/sunset. Pure (no three.js).
 *
 * 0 extra meshes. Off on Low / software / ?skyfit=0.
 */

import { sunDay } from './phone-climate-model.ts';

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function skyfitEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]skyfit=0(?:&|$)/.test(search);
}

/** 0..1: how much the painted pano already shows clouds (ALU should step back). */
export function panoCloudWeight(panoOn: number, wDawn: number, wSunset: number, wDay: number, wStorm: number): number {
  if (panoOn < 0.5) return 0;
  return clamp01(wDawn * 0.88 + wSunset * 0.9 + wDay * 0.32 + wStorm * 0.55);
}

/** ALU cover after stepping back from the painting. */
export function aluCloudDensity(cloud: number, panoCloud: number, fit: number): number {
  return clamp01(cloud) * (1 - clamp01(panoCloud) * 0.72 * clamp01(fit));
}

/** 0..1 crepuscular shafts. Peak just after sunrise / before sunset. None in rain. */
export function phoneShaft(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  tod: number,
  weather: 'clear' | 'rain' | 'storm' | 'fog',
  enabled = true,
): number {
  if (!enabled || soft || q === 'low') return 0;
  if (weather === 'rain' || weather === 'storm') return 0;
  const day = sunDay(tod);
  if (day < 0.04 || day > 0.4) return 0;
  const peak = 1 - Math.min(1, Math.abs(day - 0.16) / 0.16);
  const fog = weather === 'fog' ? 0.45 : 1;
  const tier = q === 'medium' ? 0.72 : q === 'high' ? 1 : 1.08;
  return clamp01(peak * fog * tier);
}
