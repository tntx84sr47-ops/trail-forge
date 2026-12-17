/**
 * GFX-CATSPAWS (LIVEOPS) — «wind on the lake»: the rules, pure (no three.js; catspaws.ts and the tests use them).
 * A gust touching still water roughens it into a dark, finely rippled patch (a «cat's paw") that races downwind and
 * stretches along the wind. The patch is darker because a smooth surface mirrors the bright low sky near the horizon,
 * while the tilted ripple facets show the higher, darker sky and the water below. In light air at dawn the lake lies
 * glassy and mirror-bright. In a strong wind small whitecaps flash and fade over deep water.
 * The wind is the world's shared one (render/wind.ts windU: dir, str, gust), so the patches run with the grass.
 */

export const CW = {
  /** patch size along / across the wind (m): wind-stretched streaks */
  alongM: 26,
  acrossM: 10,
  /** light air: below this strength the lake has no patches (the glassy calm) */
  calmStr: 0.15,
  /** strength at which most of the lake is under patches */
  fullStr: 0.75,
  /** the largest share of the lake under patches (between them the water stays smoother) */
  maxShare: 0.55,
  /** patch speed (m/s): real cat's paws run at gust speed */
  speedLo: 1.5,
  speedStr: 4.5,
  speedGust: 2,
  /** how much a patch darkens the water (premultiplied alpha) seen at a grazing angle, by day */
  dark: 0.3,
  /** whitecaps: begin and full strength, minimum depth (m), cell (m) */
  capLo: 0.6,
  capHi: 0.92,
  capDepth: 1.5,
  capCell: 3.2,
  /** glassy dawn calm: window (tod) and the most of a mirror sheen it adds */
  glassFrom: 0.22,
  glassTo: 0.36,
  glassStr: 0.3,
  glassGain: 0.12,
  /** the smoother slicks between gust patches mirror a little more of the low sky */
  slick: 0.05,
  /** patches stay off the shallow rim, where the lake's own foam band lives */
  minDepth: 0.3,
  /** fade by distance (m) */
  farLo: 260,
  farHi: 420,
} as const;

export function catspawsOff(search: string): boolean {
  return /[?&]catspaws=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * 0..maxShare: the share of the lake under gust patches. None in light air; rain or a storm roughen the whole lake
 * evenly, so separate patches fade out under them (`rain` 0..1, fx.rain).
 */
export function patchShare(str: number, gust: number, rain: number): number {
  const s = smooth(CW.calmStr, CW.fullStr, str + 0.25 * gust * smooth(CW.calmStr, CW.calmStr + 0.15, str));
  return CW.maxShare * s * (1 - smooth(0.2, 0.7, rain));
}

/** The noise threshold the shader uses for a share (value noise ~ uniform-ish, so a share ≈ 1 − threshold). */
export function patchThreshold(share: number): number {
  return 1 - clamp01(share) * 0.9 - 0.05;
}

/** m/s downwind. */
export function patchSpeed(str: number, gust: number): number {
  return CW.speedLo + CW.speedStr * clamp01(str) + CW.speedGust * clamp01(gust);
}

/** 0..1 whitecaps: a strong wind, more in a storm. */
export function capK(str: number, weather: string): number {
  return smooth(CW.capLo, CW.capHi, str + (weather === 'storm' ? 0.12 : 0));
}

/** 0..1 the glassy mirror calm: light air in the early morning, clear or fog, never in rain. */
export function glassK(tod: number, str: number, weather: string): number {
  if (weather !== 'clear' && weather !== 'fog') return 0;
  const win = smooth(CW.glassFrom, CW.glassFrom + 0.03, tod) * (1 - smooth(CW.glassTo - 0.05, CW.glassTo, tod));
  return win * (1 - smooth(CW.calmStr, CW.glassStr, str));
}

/** Patch coordinates (m along, across the wind) after `t` seconds at `speed`: the field moves downwind. */
export function windFrame(x: number, z: number, dx: number, dz: number, travel: number): [number, number] {
  return [x * dx + z * dz - travel, -x * dz + z * dx];
}

/** The same rules in GLSL: the patch field, ripple sparkle and whitecaps. */
export const CATSPAWS_GLSL = /* glsl */ `
float cwHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float cwNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(cwHash(i), cwHash(i + vec2(1., 0.)), f.x), mix(cwHash(i + vec2(0., 1.)), cwHash(i + vec2(1., 1.)), f.x), f.y);
}
// p: metres along / across the wind, already moved downwind. 0..1 how much of a gust patch is here.
float cwPatch(vec2 p, float thr){
  vec2 q = p/vec2(${CW.alongM.toFixed(1)}, ${CW.acrossM.toFixed(1)});
  float n = cwNoise(q)*.62 + cwNoise(q*2.3 + 7.1)*.38;
  return smoothstep(thr, thr + .12, n);
}
// fine ripples inside a patch: a flickering sparkle mask 0..1
float cwRipple(vec2 p, float t){
  float a = cwNoise(p*vec2(1.6, 3.2) + vec2(t*2.1, 0.));
  float b = cwNoise(p*vec2(2.7, 4.1) - vec2(t*1.3, t*.7) + 3.3);
  return a*b;
}
// a whitecap in its cell: a short crest across the wind that flashes white and fades (period 3–6 s)
float cwCap(vec2 p, float t, float k){
  vec2 c = floor(p/${CW.capCell.toFixed(2)});
  float h = cwHash(c + 4.7);
  if (h > k*.55) return 0.;
  float per = 3. + 3.*cwHash(c + 9.1);
  float ph = fract(t/per + h*13.);
  vec2 o = (vec2(cwHash(c + 1.3), cwHash(c + 2.9))*.6 + .2)*${CW.capCell.toFixed(2)};
  vec2 d = p - c*${CW.capCell.toFixed(2)} - o;
  float crest = exp(-(d.x*d.x)/.05 - (d.y*d.y)/.45);
  return crest*smoothstep(0., .08, ph)*(1. - smoothstep(.12, .45, ph));
}`;
