/**
 * GFX-FOGBOW (LIVEOPS) — «the white rainbow in the morning fog»: the rules, pure (no three.js; fogbow.ts and the tests use
 * them). Fog droplets (~10–50 µm) are too small to sort the colours as raindrops do: diffraction smears the bow into a
 * broad white arc a little inside the rainbow's place (~39° from the anti-solar point, ~7° wide) with a faint orange outer
 * rim, a bluish inner one, and a pale supernumerary band inside it. It needs a low sun shining through the fog or the calm
 * dawn mist, with the observer looking away from the sun. Sun geometry: rainbow-model.ts (sunVec / sunElevation).
 */
import { hoursFromSunrise } from './dewwebs-model.ts';
import { sunElevation } from './rainbow-model.ts';

export const FB = {
  /** the main band: centre and half-width (deg from the anti-solar point) */
  centre: 39,
  half: 3.6,
  /** the pale supernumerary band inside it */
  superCentre: 32.6,
  superHalf: 1.5,
  superGain: 0.28,
  /** the mesh covers these angles (inside GFX-RAINBOW's band geometry, 30–56°) */
  meshIn: 30,
  meshOut: 46,
  /** the bow stands in the mist this far away (m): nearer ground and trees hide its foot */
  dist: 70,
  /** the strongest fogbow with the sun below sunFull°, gone by sunMax° (the bow's top sinks below the horizon) */
  sunFull: 22,
  sunMax: 38,
  /** the calm dawn mist: the hours after sunrise it lasts, and the wind (0..1) that clears it */
  mistH: 2.2,
  windMax: 0.55,
  mistK: 0.55,
} as const;

export function fogbowOff(search: string): boolean {
  return /[?&]fogbow=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how much the sun allows: up (above the horizon haze) and low (the bow's top above the horizon). */
export function sunK(elevDeg: number): number {
  return smooth(-0.5, 2.5, elevDeg) * (1 - smooth(FB.sunFull, FB.sunMax, elevDeg));
}

/**
 * 0..1 fogbow strength by the clock, the weather and the wind: full in fog (a low sun through it), gentle in the calm
 * dawn mist of a clear morning (it lifts by FB.mistH hours after sunrise, a breeze clears it), none in rain or a storm
 * (no sun) or under cloud.
 */
export function fogbowK(tod: number, weather: string, wind = 0): number {
  const s = sunK(sunElevation(tod));
  if (s <= 0) return 0;
  if (weather === 'fog') return s;
  if (weather !== 'clear') return 0;
  const h = hoursFromSunrise(tod);
  const mist = (1 - smooth(FB.mistH * 0.5, FB.mistH, h)) * smooth(-0.2, 0.3, h) * (1 - smooth(FB.windMax * 0.6, FB.windMax, wind));
  return s * mist * FB.mistK;
}

/** The bow's light at `deg` from the anti-solar point: white brightness w and a tint t (-1 blue inner .. +1 orange outer). */
export function bowAt(deg: number): { w: number; t: number } {
  const x = (deg - FB.centre) / FB.half;
  const main = Math.exp(-x * x * 2.2);
  const y = (deg - FB.superCentre) / FB.superHalf;
  const sup = FB.superGain * Math.exp(-y * y * 2.2);
  return { w: main + sup, t: Math.max(-1, Math.min(1, x)) * main };
}

/** The same band for the fragment shader: degrees in, linear colour (unscaled) out. */
export const FOGBOW_GLSL = /* glsl */ `
vec3 fbBow(float d){
  float x = (d - ${FB.centre.toFixed(2)})/${FB.half.toFixed(2)};
  float mb = exp(-x*x*2.2);
  float y = (d - ${FB.superCentre.toFixed(2)})/${FB.superHalf.toFixed(2)};
  float sup = ${FB.superGain.toFixed(2)}*exp(-y*y*2.2);
  float t = clamp(x, -1., 1.)*mb;
  vec3 white = vec3(.95, .96, 1.)*(mb + sup);
  vec3 tint = t > 0. ? vec3(.22, .06, -.12)*t : vec3(-.1, .0, .14)*(-t); // orange outside, bluish inside
  float fade = smoothstep(${FB.meshIn.toFixed(1)}, ${(FB.meshIn + 1.5).toFixed(1)}, d)*(1. - smoothstep(${(FB.meshOut - 1.5).toFixed(1)}, ${FB.meshOut.toFixed(1)}, d));
  return max(white + tint, 0.)*fade;
}`;
