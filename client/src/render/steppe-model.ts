/**
 * GFX-STEPPE — pure placement (no three.js) for the dry plain of v2 Moontrail worlds. The lowland «wild» region is open,
 * flat and dry (wood density low, slopes gentle, a few metres above the water): real ground like that is steppe, a dry
 * grassland whose feather grass (Stipa) stands in drifts and holds up long silvery plumes. When the wind blows the plumes
 * all bend the same way and the light runs over them in bands: the waves of a grass sea, rolling downwind.
 *
 * S1: feather-grass clumps in stands (a slow noise field decides where the stands are and how thick), from a cell grid
 * round the camera, deterministic per world and cell. `waveAt` is the wave the vertex shader in steppe.ts draws, kept here
 * so the tests can check it rolls downwind.
 */

export const STEPPE = {
  /** Cell size (m) and candidates per cell. */
  cell: 8,
  perCell: 16,
  /** Open ground only: wood density below this, slopes below this (degrees), at most this high (m). */
  maxDensity: 0.3,
  maxSlope: 12,
  maxHeight: 32,
  /** The stand field: where it is above `standMin` there is feather grass, thicker toward 1. Scale in m. */
  standScale: 46,
  standMin: 0.38,
  /** The camp keeps its own meadow undergrowth (terrain.ts) within this many metres. */
  campClear: 40,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off). The last `edge` m shrink away. */
  reach: { low: 0, medium: 45, high: 70, ultra: 95 } as Readonly<Record<string, number>>,
  edge: 14,
  /** Full clumps within this many metres; beyond it a light 4-stem clump (2 draws in all). */
  near: 30,
  /** The regions that are steppe. */
  regions: ['wild'] as readonly string[],
} as const;

export const steppeOn = (search: string): boolean => new URLSearchParams(search).get('steppe') !== '0';

export interface SteppeEnv {
  height(x: number, z: number): number;
  ok(x: number, z: number): boolean;
  density(x: number, z: number): number;
  region(x: number, z: number): string;
  camp: { x: number; z: number };
  keep?: readonly { x: number; z: number; r: number }[];
}

export interface Clump {
  x: number;
  z: number;
  yaw: number;
  /** size factor around 1 */
  s: number;
  /** 0..1 colour variant (greener → straw) */
  tint: number;
}

/** Fast deterministic hash → [0, 1). */
export function hash01(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise 0..1 on a grid of `scale` m. */
export function valueNoise(seed: number, x: number, z: number, scale: number): number {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash01(seed, ix, iz, 911), b = hash01(seed, ix + 1, iz, 911), c = hash01(seed, ix, iz + 1, 911), d = hash01(seed, ix + 1, iz + 1, 911);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

/** How thick the feather grass stands here, 0 (none) .. 1 (a dense drift). Two octaves so the stands have ragged edges. */
export function standAt(seed: number, x: number, z: number): number {
  const n = 0.7 * valueNoise(seed, x, z, STEPPE.standScale) + 0.3 * valueNoise(seed + 17, x, z, STEPPE.standScale * 0.31);
  return Math.max(0, Math.min(1, (n - STEPPE.standMin) / (1 - STEPPE.standMin) * 1.6));
}

/** Slope in degrees from the heights 1 m round. */
export function slopeDeg(env: SteppeEnv, x: number, z: number): number {
  const dx = (env.height(x + 1, z) - env.height(x - 1, z)) / 2, dz = (env.height(x, z + 1) - env.height(x, z - 1)) / 2;
  return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI;
}

/** Is (x, z) open, flat, dry steppe ground (before the stand field)? */
export function steppeGround(env: SteppeEnv, x: number, z: number): boolean {
  if (!STEPPE.regions.includes(env.region(x, z))) return false;
  if (env.density(x, z) >= STEPPE.maxDensity) return false;
  if (env.height(x, z) > STEPPE.maxHeight) return false;
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < STEPPE.campClear) return false;
  if (!env.ok(x, z)) return false;
  return slopeDeg(env, x, z) < STEPPE.maxSlope;
}

/** The feather-grass clumps of cell (cx, cz). */
export function cellClumps(env: SteppeEnv, seed: number, cx: number, cz: number): Clump[] {
  const out: Clump[] = [];
  for (let k = 0; k < STEPPE.perCell; k++) {
    const x = (cx + hash01(seed, cx, cz, k * 5 + 1)) * STEPPE.cell;
    const z = (cz + hash01(seed, cx, cz, k * 5 + 2)) * STEPPE.cell;
    const st = standAt(seed, x, z);
    if (st <= 0 || hash01(seed, cx, cz, k * 5 + 3) > st) continue;
    if (!steppeGround(env, x, z)) continue;
    if ((env.keep ?? []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.6)) continue;
    out.push({ x, z, yaw: hash01(seed, cx, cz, k * 5 + 4) * Math.PI * 2, s: 0.85 + 0.35 * st + 0.3 * hash01(seed, cx, cz, k * 5 + 5), tint: hash01(seed, cx, cz, k * 5 + 6) });
  }
  return out;
}

/** Cells whose square touches the disc of radius `r` round (x, z). */
export function cellsAround(x: number, z: number, r: number): [number, number][] {
  const c = STEPPE.cell;
  const out: [number, number][] = [];
  for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
    for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
      const nx = Math.max(cx * c, Math.min(x, (cx + 1) * c)), nz = Math.max(cz * c, Math.min(z, (cz + 1) * c));
      if (Math.hypot(nx - x, nz - z) <= r) out.push([cx, cz]);
    }
  }
  return out;
}

/** Wave constants shared with the shader (steppe.ts). */
export const WAVE = {
  /** Wave number along the wind (rad/m): crests ~16 m apart. */
  k: 0.39,
  /** Crest speed (m/s) at no wind and its growth with the wind strength. */
  speed: 2.2,
  speedPerStr: 5,
  /** Across the wind the crests are bent by a slow wobble (rad/m and amplitude, rad). */
  crossK: 0.045,
  crossAmp: 1.4,
} as const;

/**
 * The wave over the grass at (x, z) and time t, 0..1 (1 = a crest pressing the plumes down): a sharpened travelling sine
 * along the wind direction (dx, dz) (unit), its crests bent across the wind so they never read as straight lines.
 */
export function waveAt(x: number, z: number, t: number, dx: number, dz: number, str: number): number {
  const along = x * dx + z * dz, across = -x * dz + z * dx;
  const ph = along * WAVE.k - t * WAVE.k * (WAVE.speed + WAVE.speedPerStr * str) + WAVE.crossAmp * Math.sin(across * WAVE.crossK);
  const s = 0.5 + 0.5 * Math.sin(ph);
  return s * s * s;
}

/** How far a plume tip leans downwind (m, for a 1 m stem): a steady lean, gusts, and the wave on top. Mirrors the shader. */
export function plumeLean(str: number, gust: number, wave: number): number {
  return 0.08 + 0.22 * str + 0.18 * gust + wave * (0.18 + 0.4 * str);
}
