/**
 * GFX-WETSHORE (LIVEOPS) — «the wet lake shore»: the rules, pure (no three.js; wetshore.ts and the tests use them).
 * Sand and mud at the waterline are wet and darker: water wicks a hand's height up the bank. Small wind waves run up the
 * beach as a thin glossy sheet with a foam front, slide back, and the sand they left dries in seconds. The run-up is
 * larger on the downwind shore, where the waves are driven onto it, and in a stronger wind; in rain the whole band
 * darkens. Heights are metres above the lake's water level.
 */

export const WS = {
  /** ring sampling: directions round the lake, and the row offsets from the waterline (m, + up the bank) */
  dirs: 720,
  rows: [-1, -0.4, 0.15, 0.6, 1.2, 2, 3, 4.4, 6.5] as readonly number[],
  /** lift over the ground (m), against z-fighting with the terrain between its samples */
  lift: 0.05,
  /** a gap in the ring where the bank jumps this far between two directions (m): an inlet or a river mouth */
  gapM: 6,
  /** capillary damp band (m above the water) and how much rain adds */
  dampH: 0.07,
  rainH: 0.5,
  /** run-up height (m): calm, with wind, and how much the exposure scales it */
  runLo: 0.025,
  runStr: 0.16,
  expoMin: 0.3,
  /** swash period (s): slow in calm, quicker in wind */
  periodLo: 7,
  periodStr: 3,
  /** sand dries (e-fold, s) after the sheet leaves */
  dryS: 6,
  /** looks: darkening of wet ground (premultiplied alpha), sheet gloss, foam front width (m of height) and strength */
  dark: 0.34,
  gloss: 0.75,
  foamH: 0.012,
  foam: 0.55,
  /** fade by distance (m): a thin band aliases far away */
  farLo: 110,
  farHi: 200,
} as const;

export function wetshoreOff(search: string): boolean {
  return /[?&]wetshore=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 0..1 how exposed a shore facing outward along angle `ang` is to a wind blowing along (dx, dz): 1 = downwind shore. */
export function exposure(ang: number, dx: number, dz: number): number {
  const l = Math.hypot(dx, dz) || 1;
  return clamp01((Math.cos(ang) * dx + Math.sin(ang) * dz) / l);
}

/** Maximum run-up height (m) at this wind strength (0..1) and exposure. */
export function runUp(str: number, expo: number): number {
  return WS.runLo + WS.runStr * clamp01(str) * (WS.expoMin + (1 - WS.expoMin) * expo);
}

/** Swash period (s). */
export function period(str: number): number {
  return WS.periodLo - WS.periodStr * clamp01(str);
}

/**
 * At height `h` (m above the water), time `t` (s), run-up `R`, period `P`, a per-shore phase `ph` (0..1):
 * `sheet` 0..1 = under the moving water sheet now; `wet` 0..1 = how wet the sand is (the sheet, the drying sand behind it,
 * the capillary band, the rain); `front` 0..1 = at the advancing foam front.
 * The sheet height is R·sin(φ)^1.5 over the first half of each cycle (up and back), dry below the water in the second.
 */
export function wetness(h: number, t: number, R: number, P: number, ph: number, rain = 0): { sheet: number; wet: number; front: number } {
  if (h <= 0) return { sheet: 1, wet: 1, front: 0 };
  const w = (2 * Math.PI) / P;
  const phi = (((t / P + ph) % 1) + 1) % 1 * 2 * Math.PI;
  const sw = phi < Math.PI ? R * Math.pow(Math.sin(phi), 1.5) : 0;
  let sheet = 0, since = 1e9, front = 0;
  if (h < R) {
    const ph0 = Math.asin(Math.pow(h / R, 2 / 3)); // the sheet passes h going up at ph0, coming back at π − ph0
    const back = Math.PI - ph0;
    if (phi >= ph0 && phi <= back) sheet = 1;
    else since = (phi > back ? phi - back : phi + 2 * Math.PI - back) / w;
    if (phi < Math.PI / 2) front = clamp01(1 - Math.abs(sw - h) / WS.foamH);
  }
  const damp = clamp01(1 - h / (WS.dampH + WS.rainH * clamp01(rain)));
  const wet = Math.max(sheet, Math.exp(-since / WS.dryS), damp);
  return { sheet, wet, front };
}

const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(+v.toFixed(5)));

/** GLSL twin of `wetness`: `vec3 wsWet(float h, float t, float R, float P, float ph, float rain)` = (sheet, wet, front). */
export const WETSHORE_GLSL = /* glsl */ `
vec3 wsWet(float h, float t, float R, float P, float ph, float rain){
  if (h <= 0.) return vec3(1., 1., 0.);
  float w = 6.28318/P;
  float phi = fract(t/P + ph)*6.28318;
  float sw = phi < 3.14159 ? R*pow(sin(phi), 1.5) : 0.;
  float sheet = 0., since = 1e9, front = 0.;
  if (h < R) {
    float ph0 = asin(pow(h/R, ${f(2 / 3)}));
    float back = 3.14159 - ph0;
    if (phi >= ph0 && phi <= back) sheet = 1.;
    else since = (phi > back ? phi - back : phi + 6.28318 - back)/w;
    if (phi < 1.5708) front = clamp(1. - abs(sw - h)/${f(WS.foamH)}, 0., 1.);
  }
  float damp = clamp(1. - h/(${f(WS.dampH)} + ${f(WS.rainH)}*clamp(rain, 0., 1.)), 0., 1.);
  return vec3(sheet, max(max(sheet, exp(-since/${f(WS.dryS)})), damp), front);
}`;
