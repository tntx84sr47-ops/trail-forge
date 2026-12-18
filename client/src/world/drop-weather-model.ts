/**
 * GFX-54 (ITEMS/GFX) «items on the ground in the weather». The hero's outfit and the tool in the hand already get wet,
 * snowy and frosted (GFX-48 / 51 / 53), but a dropped axe, a coat or a bundle of arrows lying in the open stayed dry and
 * clean in a storm, a snowfall or a frosty night. Pure model (no three): each lying item keeps its own GearWeather
 * (the same soak / dry / snow / melt / rime rules), stepped with the weather at the item's own spot, never walking,
 * never in water. A lying item is a flat top surface, so it takes the full snow (like the hat).
 *  - rain / storm: wet in ~40 s, dries in ~5 min after; a campfire or furnace within FIRE_R dries it 6× faster;
 *  - snowfall at its height (GFX-SNOWFALL snowShare): snowed over in ~1 min of storm; melts into wetness below the line;
 *  - hard frost (COMBAT beast-breath coldness ≥ ~0.6): pale matte rime on bare metal in ~1.5 min.
 * An item first seen (it came into view, or a save was loaded) is caught up to the weather it has lain in (`seedSeconds`).
 */
import { GearWeather, fireNear, underCover, type WeatherInput } from '../actors/gear-weather-model.ts';
import type { ToolLook } from '../actors/held-look-model.ts';

/** How often (s) a lying item's weather is stepped (cheap; the look changes over tens of seconds). */
export const DROP_STEP_S = 0.5;
/** At most this much past weather (s) is caught up when an item is first seen. */
export const SEED_MAX_S = 600;
const SEED_DT = 2;

/** The look of an item that has no wear look of its own (goods, tack, arrows, a plain tool): unchanged colours. */
export const PLAIN_LOOK: ToolLook = { metal: [1, 1, 1], rust: 0, rough: 0, grime: 0, fade: 0, glow: 0, glowI: 0 };

export type DropSpot = { x: number; y: number; z: number };
export type DropAir = {
  weather: string;
  /** Snow share of the precipitation at the item (snowShare); 0 when dry. */
  snowShare: number;
  /** beast-breath coldness at the item, 0..1. */
  cold: number;
  builds?: readonly { id: string; x: number; y?: number; z: number }[];
};

/** GFX-55: how far (m) a roof piece shelters a spot under it (the shared/bench-grows 'roof' comfort rule). */
export const ROOF_R = 3;

/** GFX-55: a player's 'roof' piece stands over this spot (higher than 1 m above it, within ROOF_R). Pure. */
export function underRoof(builds: DropAir['builds'], p: DropSpot): boolean {
  for (const b of builds ?? []) if (b.id === 'roof' && (b.y ?? -Infinity) > p.y + 1 && Math.hypot(b.x - p.x, b.z - p.z) <= ROOF_R) return true;
  return false;
}

/** The GearWeather input for an item lying at `p` (`inWater`: floating or sunk, GFX-57). Under a roof (GFX-55) no rain or snow reaches it, and the frost is milder. */
export function dropInput(p: DropSpot, air: DropAir, inWater = false): WeatherInput {
  // GFX-57: an item floating in or lying under the water is soaked through (and no snow stays on it)
  const i: WeatherInput = { weather: air.weather, walked: 0, inWater, swimming: inWater, nearFire: !!fireNear(air.builds, p.x, p.z), snowShare: air.snowShare, groundSnow: 0, cold: air.cold };
  return underRoof(air.builds, p) ? underCover(i) : i;
}

/** Seconds of past weather to catch up for an item `age` s old. */
export function seedSeconds(age: number): number {
  return Math.max(0, Math.min(SEED_MAX_S, Number.isFinite(age) ? age : 0));
}

/** A new weather state for an item, caught up `seconds` under the current input. */
export function seededWeather(seconds: number, input: WeatherInput): GearWeather {
  const w = new GearWeather();
  for (let t = seedSeconds(seconds); t > 0; t -= SEED_DT) w.step(Math.min(SEED_DT, t), input);
  return w;
}

/** The weather part of a lying item's look: full snow on its top surface. */
export function dropWeatherLook(w: GearWeather): { wet: number; snow: number; rime: number } {
  return { wet: w.wet, snow: w.snow, rime: w.rime };
}

/** Quantised key (5 steps each) so a pile's materials are re-tinted only when its look really changes. */
export function dropWeatherKey(w: GearWeather): string {
  const l = dropWeatherLook(w);
  return `${Math.round(l.wet * 4)}${Math.round(l.snow * 4)}${Math.round(l.rime * 4)}`;
}

/** The full look for applyCondition: the item's own wear look (or PLAIN_LOOK) with the weather on top. */
export function lookWithWeather(base: ToolLook | null | undefined, w: GearWeather): ToolLook {
  return { ...(base ?? PLAIN_LOOK), ...dropWeatherLook(w), mud: 0 };
}
