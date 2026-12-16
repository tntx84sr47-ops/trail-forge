/**
 * WORLD W120 MEADOW-MACRO: the lie of the land paints the family (v1) meadow. From eye height the v1 meadow was one
 * even saturated lime from the feet to the far hills (its colour noise is 14–48 m, too fine to read past 100 m). Real
 * pasture is darker and lusher in the hollows and along valley floors (water and soil gather there), paler and drier on
 * crests and on slopes that face the noon sun, and broken into field-sized patches of slightly different grass.
 *
 * bakeLie samples the ground once on a coarse grid (8 m) and blurs it (~30 m): `lie` = height above its surroundings
 * (crest > 0, hollow < 0), `sun` = how much the smoothed slope faces the noon sun. meadowTint turns that, plus a
 * field-scale patch noise (~220 m), into a grass colour multiplier for the terrain's `tint` attribute (grass only).
 * Pure: no DOM, no three. Same numbers for the coarse ground and the near patch, so no seam.
 */

export const V1_LIE = {
  /** Grid spacing (m) and half extent (m) of the baked field (the v1 ground mesh is 1600 m square). */
  texelM: 8,
  /** W121: v2 bakes its ±1100 m square on a coarser grid (half the samples: ~0.15 s once at load). */
  texelV2: 12,
  half: 800,
  /** Box blur radius (texels), applied twice (~ a 30 m Gaussian): the «surroundings» of a point. */
  blurR: 3,
  /** Height above / below the surroundings (m) that counts as a full crest / hollow. */
  lieM: 1.6,
  /** Smoothed slope (rise per metre) that counts as a full sun-facing slope. */
  sunSlope: 0.12,
  /** Direction toward the noon sun (unit x, z): the game's sun stands to the south-east (-z is north on the map). */
  sunDir: [0.42, 0.91] as const,
  /** Field-scale patches (m) of greener / straw / flowering grass. */
  patchM: 220,
  /** Colour multipliers (linear RGB of the grass texture). Hue shifts, not only darkening: the grass is near the top
   *  of green and has almost no blue, so lush = less red (deeper green) and darker, dry = more red (toward straw). */
  hollow: [0.6, 0.8, 1] as const,
  crest: [1.38, 1.04, 1] as const,
  sunny: [1.22, 1.02, 1] as const,
  green: [0.68, 0.88, 1] as const,
  straw: [1.45, 1.03, 1] as const,
  flower: [1.25, 0.94, 1.6] as const,
  /** How much of each (0..1). */
  lieK: 0.9,
  sunK: 0.6,
  patchK: 0.75,
  /** The most red a stacked crest + sunny slope + straw patch may take. */
  redCap: 1.8,
  /** Aerial perspective (shader): from airNear to airFar m the far meadow takes up to airK of the air's hue (its
   *  brightness kept). airBlue = the «air blue» of LIVEOPS GFX-HORIZON (horizon-model AIR_BLUE), so the land meets the hills. */
  airNear: 90,
  airFar: 650,
  airK: 0.75,
  airBlue: [0.36, 0.5, 0.72],
} as const;

/** `?meadow=0` turns the macro tint and the aerial perspective off (before / after shots). */
export const meadowOn = (search: string): boolean => !/[?&]meadow=0/.test(search);

export interface LieField { lie: Float32Array; sun: Float32Array; n: number; min: number; texelM: number; seed: number }

const memo = new Map<string, LieField>();

function blur(src: Float32Array, n: number, r: number): Float32Array {
  const tmp = new Float32Array(n * n);
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let s = 0, c = 0;
      for (let k = -r; k <= r; k++) { const ii = i + k; if (ii < 0 || ii >= n) continue; s += src[j * n + ii]!; c++; }
      tmp[j * n + i] = s / c;
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let s = 0, c = 0;
      for (let k = -r; k <= r; k++) { const jj = j + k; if (jj < 0 || jj >= n) continue; s += tmp[jj * n + i]!; c++; }
      out[j * n + i] = s / c;
    }
  }
  return out;
}

/** The lie field of a v1 world (memoised per seed / map: the ground of a family world does not change shape). */
export function bakeLie(heightAt: (x: number, z: number) => number, seed: number, mapId = '', halfM: number = V1_LIE.half, texel: number = V1_LIE.texelM): LieField {
  const key = `${seed}|${mapId}|${halfM}|${texel}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const { blurR, lieM, sunSlope, sunDir } = V1_LIE;
  const texelM = texel;
  const half = halfM; // W121: v2 bakes its whole ±1100 m square
  const n = Math.round((2 * half) / texelM) + 1;
  const min = -half;
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = heightAt(min + i * texelM, min + j * texelM);
  const mean = blur(blur(h, n, blurR), n, blurR);
  const lie = new Float32Array(n * n);
  const sun = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      lie[k] = Math.max(-1, Math.min(1, (h[k]! - mean[k]!) / lieM));
      const gx = (mean[j * n + Math.min(n - 1, i + 1)]! - mean[j * n + Math.max(0, i - 1)]!) / (2 * texelM);
      const gz = (mean[Math.min(n - 1, j + 1) * n + i]! - mean[Math.max(0, j - 1) * n + i]!) / (2 * texelM);
      // a slope faces the sun when the ground falls toward it (the gradient points away from the sun)
      sun[k] = Math.max(-1, Math.min(1, -(gx * sunDir[0] + gz * sunDir[1]) / sunSlope));
    }
  }
  const out = { lie, sun, n, min, texelM, seed };
  if (memo.size > 4) memo.clear();
  memo.set(key, out);
  return out;
}

function bilinear(a: Float32Array, f: LieField, x: number, z: number): number {
  const u = Math.max(0, Math.min(f.n - 1.001, (x - f.min) / f.texelM));
  const v = Math.max(0, Math.min(f.n - 1.001, (z - f.min) / f.texelM));
  const i = Math.floor(u), j = Math.floor(v), du = u - i, dv = v - j;
  const k = j * f.n + i;
  return (a[k]! * (1 - du) + a[k + 1]! * du) * (1 - dv) + (a[k + f.n]! * (1 - du) + a[k + f.n + 1]! * du) * dv;
}

/** Lie (-1 hollow .. 1 crest) and sun (-1 shaded .. 1 sun-facing) at (x, z). */
export function sampleLie(f: LieField, x: number, z: number): { lie: number; sun: number } {
  return { lie: bilinear(f.lie, f, x, z), sun: bilinear(f.sun, f, x, z) };
}

function hash01(a: number, b: number, s: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise in 0..1 with cells of `cell` m. */
export function patchNoise(x: number, z: number, cell: number, seed: number): number {
  const u = x / cell, v = z / cell;
  const i = Math.floor(u), j = Math.floor(v);
  let du = u - i, dv = v - j;
  du = du * du * (3 - 2 * du);
  dv = dv * dv * (3 - 2 * dv);
  const a = hash01(i, j, seed), b = hash01(i + 1, j, seed), c = hash01(i, j + 1, seed), d = hash01(i + 1, j + 1, seed);
  return (a * (1 - du) + b * du) * (1 - dv) + (c * (1 - du) + d * du) * dv;
}

const lerp3 = (o: number[], c: readonly number[], t: number): void => {
  for (let q = 0; q < 3; q++) o[q] = o[q]! * (1 + (c[q]! - 1) * t);
};

/** The grass colour multiplier at (x, z), written into out[i*3 .. i*3+2]. */
export function meadowTint(f: LieField, x: number, z: number, out: Float32Array, i: number): void {
  const V = V1_LIE;
  const { lie, sun } = sampleLie(f, x, z);
  const t = [1, 1, 1];
  if (lie < 0) lerp3(t, V.hollow, -lie * V.lieK);
  else lerp3(t, V.crest, lie * V.lieK);
  if (sun > 0) lerp3(t, V.sunny, sun * V.sunK);
  // field-scale patches: two noises pick greener / straw, a third adds a flowering haze in places
  const p1 = patchNoise(x, z, V.patchM, f.seed * 3 + 1);
  const p2 = patchNoise(x + 97, z - 53, V.patchM * 0.7, f.seed * 3 + 2);
  const s = Math.max(0, Math.min(1, (p1 - 0.5) * 2.6 + 0.5));
  lerp3(t, s < 0.5 ? V.green : V.straw, Math.abs(s - 0.5) * 2 * V.patchK);
  lerp3(t, V.flower, Math.max(0, (p2 - 0.62) / 0.38) * V.patchK);
  out[i * 3] = Math.min(V.redCap, t[0]!); // stacked crest + sun + straw stays straw, never orange
  out[i * 3 + 1] = t[1]!;
  out[i * 3 + 2] = t[2]!;
}

/**
 * W121 V2-MEADOW-MACRO: the same macro tint on a v2 region tint (r, g, b): scaled by how grassy the spot is (rock and
 * sand regions — the Ridge, the lighthouse dunes — keep their own colour). Writes into out[o .. o+2].
 */
export function macroOnRegion(f: LieField, x: number, z: number, rock: number, sand: number, out: Float32Array, o: number): void {
  const k = Math.max(0, Math.min(1, 1 - (rock + sand) * 1.6));
  if (k <= 0) return;
  const m = scratch;
  meadowTint(f, x, z, m, 0);
  out[o] = out[o]! * (1 + (m[0]! - 1) * k);
  out[o + 1] = out[o + 1]! * (1 + (m[1]! - 1) * k);
  out[o + 2] = out[o + 2]! * (1 + (m[2]! - 1) * k);
}
const scratch = new Float32Array(3);
