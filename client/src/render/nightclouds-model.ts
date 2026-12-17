/**
 * GFX-NIGHTCLOUDS (LIVEOPS) — «moonlit clouds at night», pure rules (no `three`; root tests import this).
 *
 * C1 the night sky gets clouds: sky.ts hides its painted cloud cards once the sun is low (day < .12), so until now every
 *    night was perfectly cloudless. One depth-tested sky shell (in front of the stars, behind the hills) carries drifting
 *    clouds made from a tileable fbm noise texture (2 taps), projected onto a flat cloud deck (they crowd towards the
 *    horizon in perspective, as real clouds do), fading out at the horizon.
 * C2 the amount follows the weather: a clear night has a few scattered clouds, fog more, rain / storm a near overcast.
 * C3 the light: on a new-moon night clouds are dark silhouettes that blot out the stars; under a full moon they are
 *    moonlit grey with a silver lining near the moon. At dusk they keep a soft twilight lilac and fade in as the sun's
 *    painted cloud cards fade out.
 * C4 clouds pass over the moon: the moon's disc dims by the cloud density in its direction (computed on the CPU from the
 *    same noise), as a cloud drifts across it.
 * The wind (state.wind 0..1) drives the drift. 1 draw at night, 0 by day; off on Low. `?nightclouds=0` off.
 */

export type V3 = [number, number, number];

export const NC = {
  /** the noise texture's size (tileable) and its octaves */
  tex: 128,
  octaves: 4,
  seed: 20261217,
  /** sky coverage (0..1) by weather */
  cover: { clear: 0.26, fog: 0.5, rain: 0.82, storm: 0.92 } as Record<string, number>,
  /** the flat cloud deck: p = d.xz / (d.y + deckLift) · deckScale */
  deckLift: 0.18,
  deckScale: 0.3,
  /** the second tap's scale and weight */
  detailScale: 2.7,
  detailW: 0.38,
  /** the cloud edge softness (in noise units) */
  soft: 0.06,
  /** drift speed (deck units per second) at wind 0 and 1 */
  driftMin: 0.004,
  driftMax: 0.022,
  /** colours (display space 0..1): dusk lilac, new-moon silhouette, full-moon moonlit grey, the silver lining */
  dusk: [0.68, 0.45, 0.5] as V3,
  dark: [0.03, 0.04, 0.075] as V3,
  moonlit: [0.46, 0.5, 0.6] as V3,
  lining: [0.75, 0.8, 0.9] as V3,
  /** peak opacity */
  alpha: 0.94,
  /** how much a thick cloud dims the moon */
  moonDim: 0.88,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function nightcloudsOff(search: string): boolean {
  return /[?&]nightclouds=0(&|$)/.test(search);
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tileable fbm value-noise field n×n in 0..1 (each octave is a wrapped lattice, so the edges meet seamlessly). */
export function tileNoise(n: number = NC.tex, octaves: number = NC.octaves, seed: number = NC.seed): Float32Array {
  const out = new Float32Array(n * n);
  const r = rng(seed);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const g = 4 << o; // lattice cells across the tile: 4, 8, 16, 32
    const lat = new Float32Array(g * g).map(() => r());
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * g, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * g, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const a = lat[(y0 % g) * g + (x0 % g)]!, b = lat[(y0 % g) * g + ((x0 + 1) % g)]!;
        const c = lat[((y0 + 1) % g) * g + (x0 % g)]!, d = lat[((y0 + 1) % g) * g + ((x0 + 1) % g)]!;
        out[y * n + x]! += amp * lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
      }
    }
    total += amp;
    amp *= 0.5;
  }
  // stretch to 0..1 so the coverage thresholds work the same for any seed
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v / total); hi = Math.max(hi, v / total); }
  for (let i = 0; i < out.length; i++) out[i] = (out[i]! / total - lo) / (hi - lo || 1);
  return out;
}

/** Bilinear, wrapped lookup (as the GPU does with RepeatWrapping + LinearFilter, texel centres at (i + .5)/n). */
export function sampleWrap(f: Float32Array, n: number, u: number, v: number): number {
  const fx = u * n - 0.5, fy = v * n - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const w = (i: number) => ((i % n) + n) % n;
  const at = (x: number, y: number) => f[w(y) * n + w(x)]!;
  return lerp(lerp(at(x0, y0), at(x0 + 1, y0), tx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx), ty);
}

/** The two-tap noise value at deck coordinates (u, v). */
export function deckNoise(f: Float32Array, n: number, u: number, v: number): number {
  const a = sampleWrap(f, n, u, v);
  const b = sampleWrap(f, n, u * NC.detailScale + 0.37, v * NC.detailScale + 0.71);
  return a * (1 - NC.detailW) + b * NC.detailW;
}

/** The noise threshold for a sky coverage: the (1 − cover) quantile of the two-tap noise, so the covered share of the
 *  deck is `cover` whatever the seed (sampled once on a grid over the tile). */
export function threshold(f: Float32Array, n: number, cover: number): number {
  const q: number[] = [];
  const g = 96;
  for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) q.push(deckNoise(f, n, (x + 0.5) / g, (y + 0.5) / g));
  q.sort((a, b) => a - b);
  return q[clamp(Math.round((1 - clamp(cover, 0, 1)) * (q.length - 1)), 0, q.length - 1)]!;
}

export function coverFor(weather: string | undefined): number {
  return NC.cover[weather ?? 'clear'] ?? NC.cover.clear!;
}

/** The deck coordinates for a world direction (unit, y up) and the drift. */
export function deckUv(d: V3, drift: [number, number]): [number, number] {
  const k = NC.deckScale / (Math.max(d[1], 0) + NC.deckLift);
  return [d[0] * k + drift[0], d[2] * k + drift[1]];
}

/** The horizon fade (the deck thins out and hills take over). */
export const horizonK = (y: number) => smooth(0.02, 0.14, y);

/** Cloud density 0..1 in a direction: two taps of the noise, a soft threshold. Mirrors the GLSL. */
export function density(f: Float32Array, n: number, d: V3, drift: [number, number], thr: number): number {
  const [u, v] = deckUv(d, drift);
  return smooth(thr - NC.soft, thr + NC.soft, deckNoise(f, n, u, v)) * horizonK(d[1]);
}

/** How the clouds show (0..1): from the moment sky.ts' painted cards fade (sun height .12) to full night. */
export function showK(tod: number): number {
  const s = Math.sin((tod - 0.25) * Math.PI * 2);
  return 1 - smooth(0.04, 0.14, s);
}

/** Deep-night weight (0 at dusk … 1 when the sun is well down), for the colour. */
export function nightK(tod: number): number {
  const s = Math.sin((tod - 0.25) * Math.PI * 2);
  return smooth(-0.04, -0.26, s);
}

/** The cloud body colour for the moon's lit fraction (0 new … 1 full) and the time of day. */
export function bodyColor(illum: number, tod: number): V3 {
  const m = Math.pow(clamp(illum, 0, 1), 0.7);
  const k = nightK(tod);
  return [0, 1, 2].map((i) => lerp(NC.dusk[i]!, lerp(NC.dark[i]!, NC.moonlit[i]!, m), k)) as V3;
}

/** Thick rain / storm clouds stay dark and block the moon: a multiplier on the cloud light. */
export function weatherLight(w: string | undefined): number {
  return w === 'storm' ? 0.42 : w === 'rain' ? 0.58 : w === 'fog' ? 0.85 : 1;
}

/** The drift speed (deck units / s) for the game's wind 0..1. */
export const driftSpeed = (wind: number) => lerp(NC.driftMin, NC.driftMax, clamp(wind, 0, 1));

/** How bright the moon stays behind a cloud of `dens`. */
export const moonVisible = (dens: number) => 1 - NC.moonDim * clamp(dens, 0, 1);

const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : String(x));

/** The GLSL density (same maths as `density`). */
export const DENSITY_GLSL = /* glsl */ `
uniform sampler2D uNoise;
uniform vec2 uDrift;
uniform float uThr;
float ncDensity(vec3 d){
  vec2 p = d.xz*(${f(NC.deckScale)}/(max(d.y, 0.0) + ${f(NC.deckLift)})) + uDrift;
  float a = texture2D(uNoise, p).r;
  float b = texture2D(uNoise, p*${f(NC.detailScale)} + vec2(0.37, 0.71)).r;
  float q = a*${f(1 - NC.detailW)} + b*${f(NC.detailW)};
  return smoothstep(uThr - ${f(NC.soft)}, uThr + ${f(NC.soft)}, q)*smoothstep(0.02, 0.14, d.y);
}`;
