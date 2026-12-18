/**
 * GFX-SHOREMIRROR (LIVEOPS) — «the banks mirrored in the lake»: the rules, pure (no three.js; shoremirror.ts and the
 * tests use them).
 * Still water is a mirror. Besides the sky (terrain.ts already reflects it), it shows the far shore upside down: the bank,
 * the hills behind it, the tree line and the piers, as a darker, coloured band hanging under the shore. The band is
 * sharp on a glassy morning, breaks up into wobbling streaks in a breeze and smears in the gust patches (GFX-CATSPAWS).
 * By the Fresnel law it is strongest looking across the lake at a grazing angle and faint looking down.
 *
 * How: a top-down «bake» of the land round the lake (an orthographic render to a colour + depth target) gives, per
 * texel, the height of whatever stands there (ground, trees, piers, houses) and its colour. Each water pixel follows its
 * reflected ray over that height field in a few steps; where the ray dips under it, the bank is seen there.
 */

export const SM = {
  /** bake: half-size of the square round the lake centre (m), texels, camera height above the water, depth below it */
  half: 300,
  res: 384,
  camAbove: 160,
  below: 60,
  /** march: steps and the farthest reach (m), steps spaced as (i/N)^pow so they are dense near the water point */
  steps: 24,
  maxS: 420,
  pow: 1.6,
  /** ripple tilt of the water normal: calm base, per wind strength, per rain, extra in a gust patch */
  tiltBase: 0.012,
  tiltStr: 0.045,
  tiltRain: 0.08,
  tiltPatch: 0.07,
  /** ripples finer than a pixel average out: the tilt falls off as 1/(1 + dist/footM) */
  footM: 35,
  /** the mirrored skyline's soft edge (rise per metre ≈ radians: 0.004 ≈ 0.23°), widened by the ripple tilt */
  edge: 0.004,
  /** the reflection's weight on top of the Fresnel term (the lake shader adds about this much to its own) */
  fresAdd: 0.04,
  gain: 0.92,
  /** re-bake only near the lake in clear daylight, at most this often (s) */
  nearM: 220,
  bakeDay: 0.75,
  rebakeS: 90,
  /** fade by the whole light path, camera → water → bank (m) */
  farLo: 520,
  farHi: 820,
} as const;

export function shoremirrorOff(search: string): boolean {
  return /[?&]shoremirror=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The i-th march distance (m), i = 1..steps. */
export function marchDist(i: number): number {
  return SM.maxS * Math.pow(i / SM.steps, SM.pow);
}

/**
 * Where world (x, z) lies in the bake. The bake camera looks straight down with its «up» to −z, so +x runs right and
 * −z runs up the image: u = (x − minX)/size, v = 1 − (z − minZ)/size.
 */
export function bakeUV(x: number, z: number, minX: number, minZ: number, size: number): [number, number] {
  return [(x - minX) / size, 1 - (z - minZ) / size];
}

/** An orthographic depth 0..1 back to a height above the water (m). */
export function depthToHeight(d: number, camY: number, near: number, far: number, waterY: number): number {
  return camY - (near + d * (far - near)) - waterY;
}

/** Schlick's Fresnel for water (F0 = 0.02); `cosV` = cos of the angle between the view and the normal. */
export function fresnel(cosV: number): number {
  return 0.02 + 0.98 * Math.pow(1 - clamp01(cosV), 5);
}

/** The bake holds the light of its moment: scale it to the light now. */
export function lightScale(day: number, bakeDay: number): number {
  return (0.1 + 0.9 * clamp01(day)) / (0.1 + 0.9 * clamp01(bakeDay));
}

/** Water normal tilt from the wind (0..1) and rain (0..1); the gust patch adds SM.tiltPatch on the GPU, and the
 * shader damps the sum by the pixel footprint (`footTilt`). */
export function tilt(str: number, rain: number): number {
  return SM.tiltBase + SM.tiltStr * clamp01(str) + SM.tiltRain * clamp01(rain);
}

/** The tilt left after the pixel footprint at `dist` m has averaged the ripples. */
export function footTilt(t: number, dist: number): number {
  return t / (1 + Math.max(0, dist) / SM.footM);
}

/** Whether to (re-)bake now. */
export function wantBake(o: { distToLake: number; day: number; weather: string; sinceBake: number; baked: boolean }): boolean {
  if (o.distToLake > SM.nearM || o.day < SM.bakeDay || o.weather !== 'clear') return false;
  return !o.baked || o.sinceBake >= SM.rebakeS;
}

/**
 * The CPU twin of the GPU march: from water point (px, pz) along the unit horizontal (dx, dz) with the ray's rise `tanE`
 * per metre, over `heightAt` (m above the water, NaN outside the bake). It keeps the bank's skyline (the steepest
 * h/s seen) so the mirrored bank gets a soft edge `w` (in rise per metre, ~ radians) instead of a hit-or-miss pixel:
 * `cover` 0..1, and `s` the distance whose colour shows (the first crossing, else the skyline point), or null.
 */
export function trace(heightAt: (x: number, z: number) => number, px: number, pz: number, dx: number, dz: number, tanE: number, w = SM.edge): { s: number; cover: number } | null {
  let prevS = 0;
  let prevDiff = -1e-3;
  let best = -1e3;
  let bestS = -1;
  const sm = (x: number) => { const t = clamp01((x + w) / (2 * w)); return t * t * (3 - 2 * t); };
  for (let i = 1; i <= SM.steps; i++) {
    const s = marchDist(i);
    const h = heightAt(px + dx * s, pz + dz * s);
    if (Number.isNaN(h)) break;
    if (h / s > best) { best = h / s; bestS = s; }
    const diff = h - s * tanE;
    if (diff > 0) return { s: prevS + (s - prevS) * (prevDiff / (prevDiff - diff)), cover: sm(best - tanE) };
    prevS = s;
    prevDiff = diff;
  }
  if (bestS < 0) return null;
  const cover = sm(best - tanE);
  return cover > 0 ? { s: bestS, cover } : null;
}

/** The same march in GLSL; `smH(q)` (defined by the caller) gives the height above the water or < −500 outside. */
export const SHOREMIRROR_GLSL = /* glsl */ `
// vec2(distance whose colour shows, cover 0..1); cover 0 = only sky.
vec2 smTrace(vec2 p, vec2 hd, float tanE, float w){
  float prevS = 0.;
  float prevDiff = -1e-3;
  float best = -1e3;
  float bestS = -1.;
  for (int i = 1; i <= ${SM.steps}; i++){
    float s = ${SM.maxS.toFixed(1)}*pow(float(i)/${SM.steps.toFixed(1)}, ${SM.pow.toFixed(2)});
    float h = smH(p + hd*s);
    if (h < -500.) break;
    if (h/s > best) { best = h/s; bestS = s; }
    float diff = h - s*tanE;
    if (diff > 0.) return vec2(prevS + (s - prevS)*(prevDiff/(prevDiff - diff)), smoothstep(-w, w, best - tanE));
    prevS = s;
    prevDiff = diff;
  }
  return bestS < 0. ? vec2(-1., 0.) : vec2(bestS, smoothstep(-w, w, best - tanE));
}`;
