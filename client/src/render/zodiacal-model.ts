/**
 * GFX-ZODIACAL (LIVEOPS) — «the zodiacal light»: the rules, pure (no three.js; zodiacal.ts and the tests use them).
 * Sunlight scattered by the dust of the inner solar system lies along the ecliptic. On a dark, clear, moonless night, after
 * the evening twilight in the west (and before the dawn in the east), it rises from where the sun is below the horizon
 * as a faint, tilted cone of pearly light: brightest and widest at its base, thinning upward, about as bright as the
 * Milky Way. The world is at ~27° N (NIGHT.lat), where the ecliptic stands steep and the cone is a real sight.
 * In the game the ecliptic is the sun's own path (sky.ts; GFX-REALSKY's Venus keeps to it too):
 * dir(a) = norm(cos a·180, sin a·180, sin(0.35a)·40), a = (tod − 0.25)·2π.
 */
import { darkK } from './nightsky-model.ts';

export const ZL = {
  /** brightness at the reference elongation (deg from the sun along its path) and how it falls further out */
  refDeg: 25,
  fall: 1.5,
  /** the cone's half-width (deg across the path): at the base and its growth per degree of elongation */
  wBase: 9,
  wGrow: 0.16,
  /** it starts this far from the sun (inside, the twilight glare) and is gone by maxDeg */
  minDeg: 8,
  maxDeg: 110,
  /** additive gain of the cone's light (the game's night sky is a bright painted blue: tuned by eye to read as a pale cone) */
  gain: 0.3,
  /** the moon's lit fraction that drowns it */
  moonKill: 0.35,
} as const;

export function zodiacalOff(search: string): boolean {
  return /[?&]zodiacal=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The sun's path direction at path angle a (as sky.ts places the sun). */
export function pathDir(a: number): [number, number, number] {
  const x = Math.cos(a) * 180, y = Math.sin(a) * 180, z = Math.sin(a * 0.35) * 40;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

/**
 * 0..1 how strongly it shows: a fully dark sky (past astronomical twilight), clear weather, and a moon that is new or
 * nearly so. In this game the moon is always above the horizon at night, so its phase decides (`illum` 0..1).
 */
export function zodiK(tod: number, weather: string, illum: number): number {
  if (weather !== 'clear') return 0;
  return smooth(0.7, 0.98, darkK(tod)) * (1 - smooth(0.05, ZL.moonKill, illum));
}

/** The cone's light at elongation `el` (deg along the path from the sun) and `beta` (deg across it): 0..~1.3. */
export function coneAt(el: number, beta: number): number {
  const e = Math.abs(el);
  if (e < ZL.minDeg * 0.5 || e > ZL.maxDeg) return 0;
  const along = Math.pow(ZL.refDeg / Math.max(e, ZL.minDeg), ZL.fall) * smooth(ZL.minDeg * 0.5, ZL.minDeg * 1.5, e) * (1 - smooth(ZL.maxDeg * 0.6, ZL.maxDeg, e));
  const w = ZL.wBase + ZL.wGrow * e;
  return along * Math.exp(-(beta / w) * (beta / w));
}

/**
 * The same in GLSL: view direction d (unit, world), the sun's path angle uA. The elongation is the path-angle difference
 * of d's projection on the path plane (x–y), beta the angle off that plane, corrected for the path's slight z wobble.
 */
export const ZODIACAL_GLSL = /* glsl */ `
float zlSm(float a, float b, float x){ float t = clamp((x - a)/(b - a), 0., 1.); return t*t*(3. - 2.*t); }
float zlCone(vec3 d, float sunA){
  float ad = atan(d.y, d.x);
  float el = degrees(ad - sunA);
  el = mod(el + 180., 360.) - 180.;
  vec3 p = vec3(cos(ad)*180., sin(ad)*180., sin(ad*.35)*40.);
  p = normalize(p);
  float beta = degrees(asin(clamp(d.z, -1., 1.)) - asin(clamp(p.z, -1., 1.)));
  float e = abs(el);
  if (e < ${(ZL.minDeg * 0.5).toFixed(2)} || e > ${ZL.maxDeg.toFixed(1)}) return 0.;
  float along = pow(${ZL.refDeg.toFixed(1)}/max(e, ${ZL.minDeg.toFixed(1)}), ${ZL.fall.toFixed(2)})*zlSm(${(ZL.minDeg * 0.5).toFixed(2)}, ${(ZL.minDeg * 1.5).toFixed(2)}, e)*(1. - zlSm(${(ZL.maxDeg * 0.6).toFixed(1)}, ${ZL.maxDeg.toFixed(1)}, e));
  float w = ${ZL.wBase.toFixed(2)} + ${ZL.wGrow.toFixed(3)}*e;
  return along*exp(-(beta/w)*(beta/w));
}`;
