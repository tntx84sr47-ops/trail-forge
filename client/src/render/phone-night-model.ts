/**
 * GX-NIGHT: phone night curves (pure, no three.js).
 * Stars, milky way, moon phase/path, cool fill, fireflies, dusk/dawn.
 * Off on Low / soft / ?night=0. Does not touch vegetation or SKYFIT ALU.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function nightEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]night=0(?:&|$)/.test(search);
}

/** Sun elevation 0..1. */
export function nightSun(tod: number): number {
  return Math.max(0, Math.sin((tod - 0.25) * Math.PI * 2));
}

/** 0..1 night amount (1 = deep night). */
export function nightAmount(tod: number): number {
  const day = nightSun(tod);
  return clamp01(1 - day / 0.12);
}

/** Dusk/dawn soft band 0..1 (peaks near sun rise/set). */
export function twilightAmount(tod: number): number {
  const day = nightSun(tod);
  if (day <= 0.02) return 0.35;
  if (day < 0.28) return 1 - (day - 0.02) / 0.26;
  return 0;
}

/** Starfield strength. Clear deep night only. */
export function nightStars(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm' || weather === 'rain') return 0;
  const n = nightAmount(tod);
  const fog = weather === 'fog' ? 0.35 : 1;
  return clamp01(n * n * fog);
}

/** Milky Way band (weaker than stars, clear only). */
export function nightMilk(tod: number, weather: Weather, on: boolean): number {
  if (!on || weather !== 'clear') return 0;
  return clamp01(nightStars(tod, weather, on) * 0.85);
}

/**
 * Moon phase 0..1 (0/1 ≈ new, 0.5 ≈ full). Slow cycle from a day index.
 * Default dayIndex 0 → near-gibbous for readable lake path.
 */
export function moonPhase(dayIndex = 0): number {
  return ((dayIndex % 30) + 18) / 30; // ~0.6 gibbous
}

/** Moon glitter path on water / sky 0..1. */
export function moonPath(tod: number, weather: Weather, phase: number, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm') return 0;
  const n = nightAmount(tod);
  const lit = 1 - Math.abs(phase - 0.5) * 1.6;
  return clamp01(n * Math.max(0.15, lit) * (weather === 'rain' ? 0.35 : 1));
}

/** Cool moonlight wrap boost for trail readability. */
export function nightCool(tod: number, on: boolean): number {
  if (!on) return 0;
  return clamp01(nightAmount(tod) * 0.85 + twilightAmount(tod) * 0.35);
}

/** Firefly density 0..1 — warm clear evenings near dusk/night. */
export function fireflyAmount(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm' || weather === 'rain' || weather === 'fog') return 0;
  const n = nightAmount(tod);
  const tw = twilightAmount(tod);
  // Peak early night + dusk; gone deep after midnight-ish (tod ~0.05–0.2 still night before dawn).
  const early = tod > 0.72 || tod < 0.12 ? 1 : tod > 0.65 ? (tod - 0.65) / 0.07 : 0;
  return clamp01(Math.max(n * 0.55, tw * 0.8) * early);
}

/** Cricket / night-chirp gate. */
export function nightChirp(tod: number, weather: Weather, on: boolean): boolean {
  if (!on) return false;
  if (weather === 'storm') return false;
  return nightAmount(tod) > 0.35 || twilightAmount(tod) > 0.4;
}

/** Owl / rare night call gate (rarer). */
export function nightOwl(tod: number, weather: Weather, on: boolean): boolean {
  if (!on) return false;
  if (weather === 'storm' || weather === 'rain') return false;
  return nightAmount(tod) > 0.7;
}

/** Extra draws when fireflies are visible. */
export const NIGHT_EXTRA = { draws: 1, tris: 64 } as const;
