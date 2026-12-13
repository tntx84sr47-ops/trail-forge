/**
 * GX-LIFE: ambient living world curves (pure, no three.js).
 * Bird flocks, fish jumps, day insects, distant fleeing fauna.
 * Off on Low / soft / ?life=0. No NPCs / forest / WORLD terrain.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

export function lifeEnabled(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  enabled = true,
): boolean {
  if (!enabled || soft || q === 'low') return false;
  return !/[?&]life=0(?:&|$)/.test(search);
}

export function lifeSun(tod: number): number {
  return Math.max(0, Math.sin((tod - 0.25) * Math.PI * 2));
}

export function lifeNight(tod: number): number {
  const day = lifeSun(tod);
  return clamp01(1 - day / 0.12);
}

/** Day bird flocks — hide in rain/storm. */
export function birdFlockAmount(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm' || weather === 'rain') return 0;
  const day = lifeSun(tod);
  if (day < 0.08) return 0;
  const fog = weather === 'fog' ? 0.45 : 1;
  return clamp01(smooth(0.08, 0.22, day) * fog);
}

/** Night bats (reuse flock mesh, different tint). */
export function batFlockAmount(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm' || weather === 'rain') return 0;
  return clamp01(lifeNight(tod) * (weather === 'fog' ? 0.4 : 1) * 0.9);
}

/** Flush distance (m) — hero/horse scare birds from bushes. */
export const FLUSH_M = 11;

/** Fish jump chance per second when near calm water. */
export function fishJumpRate(tod: number, weather: Weather, nearWater: boolean, on: boolean): number {
  if (!on || !nearWater) return 0;
  if (weather === 'storm') return 0;
  const day = lifeSun(tod);
  if (day < 0.05) return 0.04; // rare night splash
  const rain = weather === 'rain' ? 0.25 : weather === 'fog' ? 0.5 : 1;
  return (0.12 + 0.18 * smooth(0.1, 0.4, day)) * rain;
}

/** Day insects (butterflies / dragonflies). 0 at night (night owns fireflies). */
export function insectAmount(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm' || weather === 'rain') return 0;
  const day = lifeSun(tod);
  if (day < 0.12) return 0;
  return clamp01(smooth(0.12, 0.28, day) * (weather === 'fog' ? 0.4 : 1));
}

/** Distant deer/hares — day meadows; hide in rain. */
export function distantFaunaAmount(tod: number, weather: Weather, on: boolean): number {
  if (!on) return 0;
  if (weather === 'storm' || weather === 'rain') return 0;
  const day = lifeSun(tod);
  if (day < 0.06) return clamp01(lifeNight(tod) * 0.25); // rare night silhouette
  return clamp01(0.55 + 0.35 * smooth(0.1, 0.35, day)) * (weather === 'fog' ? 0.5 : 1);
}

/** Flee radius for distant fauna (m). */
export const FAUNA_FLEE_M = 28;

/** Steady-state extra draws: flock + insects (+ fauna when on). */
export const LIFE_EXTRA = { draws: 3, trisBird: 40, trisInsect: 48, trisFauna: 16 } as const;

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
