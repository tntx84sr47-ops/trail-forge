/**
 * GFX-CAUSTICS (LIVEOPS) — «sunlight nets on shallow beds»: the rules, pure (no three.js; caustics.ts and the tests use
 * them). Sunlight entering rippled water is bent by each facet; under the convex crests the rays converge, under the
 * troughs they spread, so the bed of clear shallow water carries a moving net of bright lines over a darker floor.
 * Physics used here: the refracted ray lands displaced by α·∇h (α = D·(1 − 1/n), D the depth, n = 1.33), so the light
 * falling on a patch of bed scales with 1/|J|, J = det(I + α·H) and H the Hessian of the surface height. The surface is a
 * few short ripples (capillary-gravity, ω² = g·k + σ/ρ·k³) round the wind (on a river: round the current). Calm water,
 * a very shallow bed or no sun give none; the net sharpens with depth until absorption and the water's own colour hide
 * it. Ripples finer than a pixel are faded out by distance, so the far water never shimmers.
 */

export const CA = {
  /** refractive index of water */
  n: 1.33,
  /** wavenumbers (rad/m): wavelengths ~1.05 .. 0.21 m (a pond's caustic cells are a hand to a forearm wide) */
  k: [6, 9, 12.5, 17, 23, 30] as readonly number[],
  /** directions round the wind / current (rad) */
  ang: [0, 0.55, -0.7, 1.15, -1.3, 0.3] as readonly number[],
  /** fixed phases */
  ph: [0, 2.1, 4.4, 1.3, 5.2, 3.7] as readonly number[],
  /** slow the real dispersion a little: the eye follows the net better */
  timeK: 0.7,
  /** ripple steepness a·k: calm base, with the wind */
  sLo: 0.05,
  sStr: 0.12,
  /** a slow warp of the bed coordinate (m, rad/m): breaks the sum of ripples' lattice into irregular cells */
  warpM: 0.32,
  warpK1: 1.9,
  warpK2: 1.45,
  /** focus cap: a·s·Σ(k·w)/kDiv stops here (Σ over the ripples the pixel still resolves, so longer ripples focus
   * deeper) — deeper or rougher water keeps the just-focused net (past the first focus the
   * real pattern folds into a finer, softer web, which 1/|J| of one ray would overcount) */
  kDiv: 4.5,
  fMax: 0.33,
  /** 1/|J| is capped here: the brightest focus (and folded rays) */
  jMin: 0.22,
  /** bed depth window (m): none on a wet rim, fading out deeper (absorption and the water's own body colour) */
  dLo: 0.05,
  dIn: 0.25,
  dOut: 1.8,
  dHi: 3.4,
  /** absorption of the light path down and up (1/m) */
  absorb: 0.16,
  /** a ripple is faded when the pixel footprint passes this share of its wavelength */
  fpLo: 0.08,
  fpHi: 0.2,
  /** hard fade by distance (m) */
  farLo: 28,
  farHi: 48,
  /** bright lines (linear light added, × sun colour) and dark floor (premultiplied alpha) */
  gain: 0.6,
  dark: 0.18,
  /** the net's coordinates are taken from an origin snapped near the player (m): GPU floats stay precise and the net
   * jumps only when the player crosses a snap line, which nobody watches (it is the same water) */
  originM: 256,
  /** sun height (sin) for full strength */
  sunFull: 0.5,
} as const;

export function causticsOff(search: string): boolean {
  return /[?&]caustics=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Angular frequency of a capillary-gravity ripple (rad/s). */
export function omega(k: number): number {
  return Math.sqrt(9.81 * k + 7.3e-5 * k * k * k);
}

/** Ripple steepness from the wind (0..1); rain is excluded elsewhere (no sun). */
export function steep(str: number): number {
  return CA.sLo + CA.sStr * clamp01(str);
}

/** 0..1 weight of ripple i at this pixel footprint (m). */
export function rippleW(k: number, footprint: number): number {
  return 1 - smooth(CA.fpLo, CA.fpHi, (footprint * k) / (2 * Math.PI));
}

/** α = D·(1 − 1/n), capped at the just-focused net of the ripples resolved at this footprint. */
export function focusA(depth: number, s: number, footprint = 0): number {
  let kw = 0;
  for (const k of CA.k) kw += k * rippleW(k, footprint);
  return Math.min(depth * (1 - 1 / CA.n), CA.fMax / Math.max((s * kw) / CA.kDiv, 1e-6));
}

/** The light on the bed relative to flat water (1 = no caustic). (x, z) the bed point, `dx, dz` unit wind / current. */
export function causticI(x: number, z: number, t: number, depth: number, s: number, dx: number, dz: number, footprint = 0): number {
  const a = focusA(depth, s, footprint);
  const wx = x + CA.warpM * Math.sin(z * CA.warpK1 + x * 0.6 + t * 0.4);
  const wz = z + CA.warpM * Math.sin(x * CA.warpK2 - z * 0.5 - t * 0.35);
  x = wx;
  z = wz;
  let hxx = 0, hzz = 0, hxz = 0;
  for (let i = 0; i < CA.k.length; i++) {
    const k = CA.k[i]!, c0 = Math.cos(CA.ang[i]!), s0 = Math.sin(CA.ang[i]!);
    const ux = dx * c0 - dz * s0, uz = dx * s0 + dz * c0;
    const c = Math.cos((ux * x + uz * z) * k - omega(k) * CA.timeK * t + CA.ph[i]!) * s * k * rippleW(k, footprint);
    hxx -= c * ux * ux;
    hzz -= c * uz * uz;
    hxz -= c * ux * uz;
  }
  const J = (1 + a * hxx) * (1 + a * hzz) - a * a * hxz * hxz;
  return 1 / Math.max(Math.abs(J), CA.jMin);
}

/** 0..1 how much bed of this depth shows a net. */
export function depthK(depth: number): number {
  return smooth(CA.dLo, CA.dIn, depth) * (1 - smooth(CA.dOut, CA.dHi, depth));
}

/** 0..1 the sun's share: daylight, sun height, and only under a clear sky. */
export function sunK(sunY: number, day: number, weather: string): number {
  if (weather !== 'clear') return 0;
  return clamp01(day) * smooth(0.05, CA.sunFull, sunY);
}

/** 0..1 fade by distance. */
export function farK(dist: number): number {
  return 1 - smooth(CA.farLo, CA.farHi, dist);
}

const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(+v.toFixed(5)));

/** GLSL twin of causticI: `float caI(vec2 q, float t, float D, float s, vec2 dir, float fp)`. */
export const CAUSTICS_GLSL = /* glsl */ `
float caW(float k, float fp){ return 1. - smoothstep(${f(CA.fpLo)}, ${f(CA.fpHi)}, fp*k/6.2832); }
float caI(vec2 q, float t, float D, float s, vec2 dir, float fp){
${CA.k.map((k, i) => `  float w${i} = caW(${f(k)}, fp);`).join('\n')}
  float kw = ${CA.k.map((k, i) => `${f(k)}*w${i}`).join(' + ')};
  if (kw < .5) return 1.;
  float a = min(D*${f(1 - 1 / CA.n)}, ${f(CA.fMax)}/max(s*kw/${f(CA.kDiv)}, 1e-6));
  q += ${f(CA.warpM)}*vec2(sin(q.y*${f(CA.warpK1)} + q.x*.6 + t*.4), sin(q.x*${f(CA.warpK2)} - q.y*.5 - t*.35));
  float hxx = 0., hzz = 0., hxz = 0., c;
  vec2 u;
${CA.k
  .map((k, i) => {
    const c0 = Math.cos(CA.ang[i]!), s0 = Math.sin(CA.ang[i]!);
    return `  u = vec2(dir.x*${f(c0)} - dir.y*${f(s0)}, dir.x*${f(s0)} + dir.y*${f(c0)});
  c = cos(dot(u, q)*${f(k)} - ${f(omega(k) * CA.timeK)}*t + ${f(CA.ph[i]!)})*s*${f(k)}*w${i};
  hxx -= c*u.x*u.x; hzz -= c*u.y*u.y; hxz -= c*u.x*u.y;`;
  })
  .join('\n')}
  float J = (1. + a*hxx)*(1. + a*hzz) - a*a*hxz*hxz;
  return 1./max(abs(J), ${f(CA.jMin)});
}`;
