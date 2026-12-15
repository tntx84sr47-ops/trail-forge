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

// ---- S2: wormwood, ground-squirrel mounds, thorn-scrub islands ----

export type ExtraKind = 'wormwood' | 'mound' | 'bush';
export const EXTRA_KINDS: readonly ExtraKind[] = ['wormwood', 'mound', 'bush'];

export const EXTRA = {
  /** A coarser cell (m) for the things that are fewer than the grass. */
  cell: 24,
  /** Wormwood: silvery dwarf shrubs in the gaps between the feather-grass stands (stand below `gapBelow`), per cell. */
  wormwoodTries: 10,
  gapBelow: 0.35,
  /** Ground-squirrel colonies: where the colony field (scale m) is above `colonyMin` a cell holds a few mounds. */
  colonyScale: 70,
  colonyMin: 0.64,
  moundTries: 6,
  /** Thorn-scrub islands: the chance a cell holds one, and its bushes (count range, spread radius m). */
  scrubChance: 0.2,
  bushMin: 4,
  bushMax: 9,
  scrubRadius: 4.5,
  /** Items keep at least this far apart from the other items of their cell (m). */
  gap: 1.2,
} as const;

export interface Extra {
  kind: ExtraKind;
  x: number;
  z: number;
  yaw: number;
  s: number;
  tint: number;
}

/** How likely a ground-squirrel colony is here, 0..1. */
export function colonyAt(seed: number, x: number, z: number): number {
  return valueNoise(seed + 101, x, z, EXTRA.colonyScale);
}

/** The wormwood, mounds and scrub of coarse cell (cx, cz). */
export function cellExtras(env: SteppeEnv, seed: number, cx: number, cz: number): Extra[] {
  const out: Extra[] = [];
  const C = EXTRA.cell;
  const H = (k: number) => hash01(seed + 3, cx, cz, k);
  const fits = (x: number, z: number, r: number) =>
    steppeGround(env, x, z) && !(env.keep ?? []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r) && !out.some((o) => Math.hypot(o.x - x, o.z - z) < EXTRA.gap + (o.kind === 'bush' ? 1 : 0));
  // thorn scrub: an island of a few bushes round one centre
  if (H(1) < EXTRA.scrubChance) {
    const ox = (cx + 0.2 + 0.6 * H(2)) * C, oz = (cz + 0.2 + 0.6 * H(3)) * C;
    if (steppeGround(env, ox, oz)) {
      const n = EXTRA.bushMin + Math.floor(H(4) * (EXTRA.bushMax - EXTRA.bushMin + 1));
      for (let k = 0; k < n; k++) {
        const a = H(10 + k * 3) * Math.PI * 2, r = EXTRA.scrubRadius * Math.sqrt(H(11 + k * 3)) * (k === 0 ? 0 : 1);
        const x = ox + Math.cos(a) * r, z = oz + Math.sin(a) * r;
        if (!fits(x, z, 1.5)) continue;
        // the middle of the island is the oldest and tallest
        out.push({ kind: 'bush', x, z, yaw: H(12 + k * 3) * Math.PI * 2, s: (1.25 - 0.5 * (r / EXTRA.scrubRadius)) * (0.8 + 0.4 * H(40 + k)), tint: H(60 + k) });
      }
    }
  }
  // a ground-squirrel colony: a scatter of mounds
  for (let k = 0; k < EXTRA.moundTries; k++) {
    const x = (cx + H(100 + k * 3)) * C, z = (cz + H(101 + k * 3)) * C;
    if (colonyAt(seed, x, z) < EXTRA.colonyMin || !fits(x, z, 1)) continue;
    out.push({ kind: 'mound', x, z, yaw: H(102 + k * 3) * Math.PI * 2, s: 0.75 + 0.5 * H(130 + k), tint: H(150 + k) });
  }
  // wormwood in the gaps of the stands
  for (let k = 0; k < EXTRA.wormwoodTries; k++) {
    const x = (cx + H(200 + k * 3)) * C, z = (cz + H(201 + k * 3)) * C;
    if (standAt(seed, x, z) >= EXTRA.gapBelow || !fits(x, z, 0.5)) continue;
    out.push({ kind: 'wormwood', x, z, yaw: H(202 + k * 3) * Math.PI * 2, s: 0.7 + 0.6 * H(240 + k), tint: H(260 + k) });
  }
  return out;
}

/** Coarse cells whose square touches the disc of radius `r` round (x, z). */
export function extraCellsAround(x: number, z: number, r: number): [number, number][] {
  const c = EXTRA.cell;
  const out: [number, number][] = [];
  for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
    for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
      const nx = Math.max(cx * c, Math.min(x, (cx + 1) * c)), nz = Math.max(cz * c, Math.min(z, (cz + 1) * c));
      if (Math.hypot(nx - x, nz - z) <= r) out.push([cx, cz]);
    }
  }
  return out;
}

// ---- S3: the far grass sea ----

export const FAR = {
  /** Grid step of the draped far mesh (m) and the world half-size it covers. */
  step: 8,
  half: 960,
  /** Fades in from (reach - fadeIn) to reach, so it takes over where the clumps shrink away. */
  fadeIn: 20,
} as const;

/** The far cover at (x, z): 0 (bare) .. 1 (a thick stand), only on steppe ground. */
export function farCover(env: SteppeEnv, seed: number, x: number, z: number): number {
  const st = standAt(seed, x, z);
  if (st <= 0 || !steppeGround(env, x, z)) return 0;
  return st;
}

/**
 * The far mesh's vertex grid: every FAR.step m, the cover at each vertex. Only grid squares with some cover are kept
 * (`quads` holds the index of each kept square's lower-left vertex), so the mesh stays the size of the plain.
 */
export function farGrid(env: SteppeEnv, seed: number): { n: number; cover: Float32Array; quads: number[] } {
  const b = farBuilder(env, seed);
  while (!b.step(1e9)) { /* all rows at once */ }
  return b.result();
}

/** The same grid built a few rows at a time (`step(rows)` returns true when done), so a world load never stalls a frame. */
export function farBuilder(env: SteppeEnv, seed: number) {
  const n = Math.floor((FAR.half * 2) / FAR.step) + 1;
  const cover = new Float32Array(n * n);
  let row = 0;
  return {
    step(rows: number): boolean {
      const end = Math.min(n, row + rows);
      for (; row < end; row++) for (let i = 0; i < n; i++) cover[row * n + i] = farCover(env, seed, -FAR.half + i * FAR.step, -FAR.half + row * FAR.step);
      return row >= n;
    },
    result(): { n: number; cover: Float32Array; quads: number[] } {
      const quads: number[] = [];
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        if (cover[a]! + cover[a + 1]! + cover[a + n]! + cover[a + n + 1]! > 0) quads.push(a);
      }
      return { n, cover, quads };
    },
  };
}
