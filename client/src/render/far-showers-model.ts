/**
 * GFX-FAR-SHOWERS (LIVEOPS) — «rain on the horizon», pure rules (no `three`; root tests import this).
 * F1: in the wet season, on days when it is not raining here, distant showers stand on the horizon — grey curtains of rain
 *     under a dark cloud base, drifting slowly across the sky with the wind (a shower 10 km out moving at 10 m/s turns
 *     ~3°/min). When it starts to rain here they fade (the rain has arrived).
 * F2: at night in the wet season a shower now and then flashes from inside, silently (heat lightning).
 * Drawn on a 650 m shell round the camera, behind the hills.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';

export const SHOWER = {
  dist: 650,
  lanes: 3,
  slotS: 240, // each lane may start a shower every 4 minutes
  lifeMin: 150,
  lifeMax: 330,
  fadeS: 40, // grows / dies over this long
  widthMin: 0.16, // rad (9°)
  widthMax: 0.38, // rad (22°)
  elBottom: -0.03, // just under the horizon: hills and haze swallow the foot
  baseMin: 0.1, // cloud-base elevation, rad (5.7°)
  baseMax: 0.18, // rad (10°)
  topExtra: 0.11, // the cloud above the base
  flashPerMin: 4,
  flashS: 0.35,
} as const;

export const SHOWER_LANES: Record<'low' | 'medium' | 'high' | 'ultra', number> = { low: 1, medium: 2, high: 3, ultra: 3 };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chance a lane starts a shower this slot: wet season only; not while it rains here (it is overhead) or in fog. */
export function showerChance(season: Season, weather: Weather): number {
  if (season !== 'wet') return 0;
  return weather === 'clear' ? 0.7 : 0;
}

/** How visible the showers are right now (fades out as the rain arrives here). */
export function showerSky(weather: Weather): number {
  return weather === 'clear' ? 1 : 0;
}

export type ShowerPlan = { az: number; width: number; base: number; life: number; seed: number; strength: number; delay: number };

export function showerPlan(slot: number, lane: number, season: Season, weather: Weather): ShowerPlan | null {
  const r = rng(Math.imul(slot | 0, 0x9e3779b1) ^ Math.imul(lane + 3, 0x27d4eb2f) ^ 0x5a1e);
  if (r() >= showerChance(season, weather)) return null;
  const life = SHOWER.lifeMin + r() * (SHOWER.lifeMax - SHOWER.lifeMin);
  return {
    az: r() * Math.PI * 2,
    width: SHOWER.widthMin + r() * (SHOWER.widthMax - SHOWER.widthMin),
    base: SHOWER.baseMin + r() * (SHOWER.baseMax - SHOWER.baseMin),
    life,
    seed: r(),
    strength: 0.6 + r() * 0.4,
    delay: r() * Math.max(0, SHOWER.slotS - life),
  };
}

/** Fade over life: grows over fadeS, holds, dies over fadeS. */
export function showerFade(t: number, life: number): number {
  if (t <= 0 || t >= life) return 0;
  return smooth(0, SHOWER.fadeS, t) * (1 - smooth(life - SHOWER.fadeS, life, t));
}

/**
 * Azimuth drift (rad/s) of a shower at bearing `az` for the wind (dir x/z unit, speed m/s at the shower):
 * only the wind across the line of sight moves it across the sky; it is ~10 km away.
 */
export function showerDrift(az: number, windX: number, windZ: number, speed: number): number {
  const across = -Math.sin(az) * windX + Math.cos(az) * windZ; // wind along the +az tangent
  return (across * speed) / 10000;
}

/** Silent flash brightness `s` seconds after it started: a double pulse, gone in SHOWER.flashS. */
export function flashLight(s: number): number {
  if (s < 0 || s > SHOWER.flashS) return 0;
  const p = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));
  return clamp(p(s, 0.04, 0.03) + 0.7 * p(s, 0.17, 0.05), 0, 1);
}

/** Night factor for the game clock (sky.ts: sunrise 0.25, sunset 0.75). */
export function nightK(tod: number): number {
  return smooth(0.05, 0.2, -Math.sin((tod - 0.25) * Math.PI * 2));
}

/** `?farshowers=0` switches the layer off. */
export function farShowersOff(search: string): boolean {
  return /[?&]farshowers=0(&|$)/.test(search);
}
