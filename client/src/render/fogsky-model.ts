/**
 * GFX-FOGSKY (LIVEOPS) — «a foggy sky in fog»: the rules, pure (no three.js; fogsky.ts and the tests use them). In fog the
 * sky is not a painted dawn: it is the fog itself, densest along the horizon (the longest path through it) and thinner
 * overhead, in the very colour the land fades into (scene.fog), so ground and sky meet without a line. The sun shows as a
 * pale silver disc you can look at, in a bright halo (forward scattering); the moon and the stars fade. On a calm clear
 * dawn a thin band of mist lies along the horizon and lifts within ~2 h.
 */
import { hoursFromSunrise } from './dewwebs-model.ts';

export const FS2 = {
  /** fog: veil opacity at the horizon and at the zenith */
  fogLow: 1,
  fogHigh: 0.97,
  /** the elevation (deg) over which the fog thins from fogLow to fogHigh */
  fogSpan: 35,
  /** the dawn mist band: opacity at the horizon, its height (deg), how long it lasts (h after sunrise), the wind that clears it */
  mistLow: 0.5,
  mistDeg: 7,
  mistH: 2.2,
  windMax: 0.55,
  /** the sun's halo through fog: brightness added over the veil, its width (deg) */
  haloGain: 0.55,
  haloDeg: 9,
  /** how much the sky-disc colour turns pale (×fog) and how much the moon/stars fade (×fog) */
  discPale: 0.75,
  /** the sun disc's angular radius (sky.ts: radius 9 at 180 m) and the fog above which the veil draws it */
  discDeg: 2.86,
  discFog: 0.3,
  nightDim: 0.85,
  /** in fog the scene fog colour eases this far toward its own grey; sky.ts's cloud sprites fade this much */
  neutral: 0.75,
  spriteFade: 1,
  /** the fog comes and goes with this time constant (s) */
  easeS: 3,
} as const;

export function fogskyOff(search: string): boolean {
  return /[?&]fogsky=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The targets by the weather, the clock and the wind: fog 0..1 (fog weather), mist 0..1 (a calm clear dawn). */
export function fogTargets(weather: string, tod: number, wind = 0): { fog: number; mist: number } {
  if (weather === 'fog') return { fog: 1, mist: 0 };
  if (weather !== 'clear') return { fog: 0, mist: 0 };
  const h = hoursFromSunrise(tod);
  const mist = smooth(-1.2, -0.2, h) * (1 - smooth(FS2.mistH * 0.5, FS2.mistH, h)) * (1 - smooth(FS2.windMax * 0.6, FS2.windMax, wind));
  return { fog: 0, mist };
}

/** One easing step toward the target (frame-rate independent). */
export function ease(cur: number, target: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-Math.max(0, dt) / FS2.easeS));
}

/** Veil opacity at elevation `deg` above the horizon (below the horizon: as at the horizon). */
export function veilAlpha(deg: number, fog: number, mist: number): number {
  const e = Math.max(0, deg);
  const f = Math.min(1, fog * 1.25) * (FS2.fogLow + (FS2.fogHigh - FS2.fogLow) * smooth(0, FS2.fogSpan, e));
  const m = mist * FS2.mistLow * (1 - smooth(0, FS2.mistDeg, e));
  return clamp01(1 - (1 - f) * (1 - m));
}

/** The sun's halo through fog at `deg` from the sun: 0..1 times FS2.haloGain. */
export function halo(deg: number, fog: number): number {
  const x = deg / FS2.haloDeg;
  return fog * FS2.haloGain * (Math.exp(-x * x) * 0.75 + Math.exp(-deg / (FS2.haloDeg * 3)) * 0.25);
}

/** The same rules in GLSL (elevation and sun angle in degrees). */
export const FOGSKY_GLSL = /* glsl */ `
float fsSm(float a, float b, float x){ float t = clamp((x - a)/(b - a), 0., 1.); return t*t*(3. - 2.*t); }
float fsVeil(float deg, float fog, float mist){
  float e = max(0., deg);
  float f = min(1., fog*1.25)*(${FS2.fogLow.toFixed(2)} + ${(FS2.fogHigh - FS2.fogLow).toFixed(2)}*fsSm(0., ${FS2.fogSpan.toFixed(1)}, e));
  float m = mist*${FS2.mistLow.toFixed(2)}*(1. - fsSm(0., ${FS2.mistDeg.toFixed(1)}, e));
  return clamp(1. - (1. - f)*(1. - m), 0., 1.);
}
float fsHalo(float deg, float fog){
  float x = deg/${FS2.haloDeg.toFixed(1)};
  return fog*${FS2.haloGain.toFixed(2)}*(exp(-x*x)*.75 + exp(-deg/${(FS2.haloDeg * 3).toFixed(1)})*.25);
}`;
