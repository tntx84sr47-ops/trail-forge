/**
 * GFX-CRAGS — pure rules (no three.js; render/crags.ts and the tests use it): where the v2 Moontrail slopes are steep
 * enough that the soil slides off and bare rock shows through, and what the outcrop looks like.
 *
 * Real hillsides grow grass to ~20–25°; past that the bedrock breaks out in ledges and knuckles, and the steeper the
 * ground the more of it shows. Woods hold the soil, so a wooded slope shows less rock. Each outcrop is a few rock
 * slabs half-sunk into the slope, all leaning with the same bedding plane (the rock's layers dip the same way across
 * one crag), the biggest at the steepest spot. C2 adds the scree that spills downhill below each one.
 *
 * World on a grid of CELL m cells, a few candidate spots per cell from a fixed hash: the same rock is in the same
 * place on every device and after every reload, and only the cells round the camera are ever computed.
 */

export const CRAGS = {
  /** Cell size (m). */
  cell: 24,
  /** Candidate outcrop spots per cell. */
  tries: 6,
  /** Slope (degrees) where rock starts to break through, and where every candidate is rock. */
  slopeMin: 16,
  slopeFull: 30,
  /** Two outcrops at least this far apart (m, centre to centre, inside a cell). */
  gap: 9,
  /** Kept clear of the camp (m). */
  campClear: 60,
  /** Drawn within this distance of the camera per quality (m): crags are big and read from far away. */
  reach: { low: 0, medium: 150, high: 230, ultra: 300 } as Readonly<Record<string, number>>,
} as const;

export const cragsOn = (search: string): boolean => new URLSearchParams(search).get('crags') !== '0';

export interface CragEnv {
  height(x: number, z: number): number;
  /** ground that may carry it: in the play area, off roads, rivers, villages, the lake bowl (world2-spawn okGround) */
  ok(x: number, z: number): boolean;
  /** wood density 0..1 (region-trees densityAt): woods hold the soil */
  density(x: number, z: number): number;
  camp: { x: number; z: number };
  /** circles kept clear (other lanes' things, gatherable nodes) */
  keep: readonly { x: number; z: number; r: number }[];
  /** C3: RegionId (world2-spawn regionAt) */
  region?(x: number, z: number): string;
}

/** One rock slab of an outcrop: unit rock scaled (sx, sy, sz), turned by yaw, tipped by `dip` about its own x axis. */
export interface Slab {
  x: number;
  z: number;
  y: number;
  sx: number;
  sy: number;
  sz: number;
  yaw: number;
  dip: number;
  /** 0..1 per slab, picks the variant and the tint */
  tint: number;
}

export interface Outcrop {
  x: number;
  z: number;
  /** slope degrees at the centre */
  slope: number;
  /** downhill direction (unit) */
  dx: number;
  dz: number;
  /** radius of the whole crag (m) */
  r: number;
  slabs: Slab[];
  /** C2: loose stones fallen from the crag, spread downhill in a fan */
  scree: Stone[];
  /** C2: the gravel apron under them: centre, length down the fall line, width, yaw of the fall line */
  apron: { x: number; z: number; len: number; wide: number; yaw: number } | null;
}

export interface Stone {
  x: number;
  z: number;
  y: number;
  s: number;
  yaw: number;
  tint: number;
}

export const SCREE = {
  /** Stones per crag on the gentlest rock slope, and extra per unit of steepness. */
  base: 5,
  perSteep: 12,
  /** How far below the crag the fan runs (m, past its rim), and how much it widens per metre. */
  run: 13,
  spread: 0.45,
  /** Stone size (m): the bigger ones roll farther (talus sorts itself by size). */
  sMin: 0.18,
  sMax: 0.6,
} as const;

/** Fast deterministic hash → [0, 1). */
export function hash01(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Slope (degrees) and the downhill direction at (x, z), from the ground ±1.5 m. */
export function slopeAt(env: CragEnv, x: number, z: number): { deg: number; dx: number; dz: number } {
  const e = 1.5;
  const gx = (env.height(x + e, z) - env.height(x - e, z)) / (2 * e);
  const gz = (env.height(x, z + e) - env.height(x, z - e)) / (2 * e);
  const g = Math.hypot(gx, gz);
  return { deg: (Math.atan(g) * 180) / Math.PI, dx: g > 1e-6 ? -gx / g : 0, dz: g > 1e-6 ? -gz / g : 1 };
}

/** How likely a candidate at this slope and wood density is rock (0..1). */
export function rockChance(slope: number, density: number): number {
  const t = Math.max(0, Math.min(1, (slope - CRAGS.slopeMin) / (CRAGS.slopeFull - CRAGS.slopeMin)));
  return Math.sqrt(t) * (1 - Math.min(1, density)) ** 1.5;
}

/** The outcrops of cell (cx, cz). */
export function cellCrags(env: CragEnv, seed: number, cx: number, cz: number): Outcrop[] {
  const out: Outcrop[] = [];
  const C = CRAGS.cell;
  for (let k = 0; k < CRAGS.tries; k++) {
    const x = (cx + 0.1 + 0.8 * hash01(seed, cx, cz, k * 17 + 1)) * C;
    const z = (cz + 0.1 + 0.8 * hash01(seed, cx, cz, k * 17 + 2)) * C;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < CRAGS.campClear) continue;
    const sl = slopeAt(env, x, z);
    if (sl.deg < CRAGS.slopeMin) continue;
    if (hash01(seed, cx, cz, k * 17 + 3) >= rockChance(sl.deg, env.density(x, z))) continue;
    // steeper ground, bigger crag
    const t = Math.min(1, (sl.deg - CRAGS.slopeMin) / (CRAGS.slopeFull - CRAGS.slopeMin));
    const r = 2.2 + 3.6 * t * (0.6 + 0.4 * hash01(seed, cx, cz, k * 17 + 4));
    if (!env.ok(x, z) || !env.ok(x + sl.dx * r, z + sl.dz * r) || !env.ok(x - sl.dx * r, z - sl.dz * r)) continue;
    if (env.keep.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < CRAGS.gap)) continue;
    // the slabs: one big one at the centre, the rest smaller round it along the contour (rock breaks out in ledges)
    const n = 2 + Math.floor(hash01(seed, cx, cz, k * 17 + 5) * (2 + 3 * t));
    const yaw = Math.atan2(sl.dx, sl.dz); // slab z axis downhill
    const dip = 0.12 + 0.22 * hash01(seed, cx, cz, k * 17 + 6); // the layers tip out of the hill
    const slabs: Slab[] = [];
    for (let i = 0; i < n; i++) {
      const u = (j: number) => hash01(seed, cx, cz, k * 17 + 7 + i * 9 + j);
      const big = i === 0 ? 1 : 0.45 + 0.4 * u(1);
      // along the contour (perpendicular to downhill), a little up or down the slope
      const along = i === 0 ? 0 : (u(2) - 0.5) * 2 * r * 0.9;
      const across = i === 0 ? 0 : (u(3) - 0.5) * r * 0.7;
      const px = x + -sl.dz * along + sl.dx * across;
      const pz = z + sl.dx * along + sl.dz * across;
      const sy = r * 0.7 * big * (0.8 + 0.5 * u(4));
      const sx = r * 0.6 * big * (0.8 + 0.5 * u(5));
      const sz = r * 0.4 * big * (0.8 + 0.4 * u(6));
      // half-sunk: the slab's centre sits below the lowest ground under its footprint, so no edge floats
      const lo = Math.min(env.height(px, pz), env.height(px + sl.dx * sz, pz + sl.dz * sz), env.height(px - sl.dz * sx, pz + sl.dx * sx), env.height(px + sl.dz * sx, pz - sl.dx * sx));
      slabs.push({ x: px, z: pz, y: lo - sy * 0.22, sx, sy, sz, yaw: yaw + (u(7) - 0.5) * 0.5, dip, tint: u(8) });
    }
    // C2: the scree fan below the crag
    const scree: Stone[] = [];
    const ns = Math.round(SCREE.base + SCREE.perSteep * t);
    for (let i = 0; i < ns; i++) {
      const u = (j: number) => hash01(seed, cx, cz, k * 17 + 200 + i * 7 + j);
      const d = r * 0.7 + SCREE.run * u(1) ** 0.8; // down the fall line
      const w = (u(2) - 0.5) * 2 * (r * 0.6 + d * SCREE.spread);
      const px = x + sl.dx * d - sl.dz * w, pz = z + sl.dz * d + sl.dx * w;
      if (!env.ok(px, pz) || env.keep.some((q) => Math.hypot(q.x - px, q.z - pz) < q.r + 0.6)) continue;
      const far = (d - r * 0.7) / SCREE.run;
      const st = SCREE.sMin + (SCREE.sMax - SCREE.sMin) * Math.min(1, far * 0.7 + u(3) * 0.5);
      scree.push({ x: px, z: pz, y: env.height(px, pz) - st * 0.3, s: st, yaw: u(4) * Math.PI * 2, tint: u(5) });
    }
    const alen = r * 0.4 + SCREE.run * 0.75, ac = r * 0.5 + alen / 2;
    const ax = x + sl.dx * ac, az = z + sl.dz * ac;
    const apron = env.ok(ax, az) && !env.keep.some((q) => Math.hypot(q.x - ax, q.z - az) < q.r + alen / 2)
      ? { x: ax, z: az, len: alen, wide: r * 1.3 + alen * SCREE.spread, yaw: yaw } : null;
    out.push({ x, z, slope: sl.deg, dx: sl.dx, dz: sl.dz, r, slabs, scree, apron });
  }
  return out;
}

/** Cells whose square touches the disc of radius `r` round (x, z). */
export function cellsAround(x: number, z: number, r: number): [number, number][] {
  const c = CRAGS.cell;
  const out: [number, number][] = [];
  for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
    for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
      const nx = Math.max(cx * c, Math.min(x, (cx + 1) * c)), nz = Math.max(cz * c, Math.min(z, (cz + 1) * c));
      if (Math.hypot(nx - x, nz - z) <= r) out.push([cx, cz]);
    }
  }
  return out;
}

/**
 * C3: erratics — big lone boulders the old glaciers dropped on gentle ground below the Ridge, lichen-covered and half
 * buried; now and then a boulder field of several together. Chance per cell by region (the Ridge foothills most).
 */
export const ERRATIC = {
  chance: { ridge: 0.09, wild: 0.012, forest: 0.02 } as Readonly<Record<string, number>>,
  /** Only on ground gentler than this (steep ground has crags instead). */
  slopeMax: CRAGS.slopeMin,
  rMin: 1.1,
  rMax: 2.6,
  /** Share of erratics that are a boulder field instead (4–8 boulders within ~9 m). */
  field: 0.22,
} as const;

export function cellErratics(env: CragEnv, seed: number, cx: number, cz: number): Outcrop[] {
  const u = (j: number) => hash01(seed ^ 0x51e7, cx, cz, j);
  const C = CRAGS.cell;
  const x = (cx + 0.15 + 0.7 * u(1)) * C, z = (cz + 0.15 + 0.7 * u(2)) * C;
  const reg = env.region?.(x, z) ?? '';
  if (u(3) >= (ERRATIC.chance[reg] ?? 0)) return [];
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < CRAGS.campClear) return [];
  const sl = slopeAt(env, x, z);
  if (sl.deg >= ERRATIC.slopeMax) return [];
  const field = u(4) < ERRATIC.field;
  const n = field ? 4 + Math.floor(u(5) * 5) : 1;
  const slabs: Slab[] = [];
  let reach = 0;
  for (let i = 0; i < n; i++) {
    const v = (j: number) => u(10 + i * 9 + j);
    const a = v(1) * Math.PI * 2, d = i === 0 ? 0 : 2.5 + 6.5 * v(2);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const r = (ERRATIC.rMin + (ERRATIC.rMax - ERRATIC.rMin) * v(3)) * (field && i > 0 ? 0.6 : 1);
    if (!env.ok(px, pz) || env.keep.some((q) => Math.hypot(q.x - px, q.z - pz) < q.r + r)) continue;
    if (slabs.some((b) => Math.hypot(b.x - px, b.z - pz) < (b.sx + r) * 0.9)) continue;
    const lo = Math.min(env.height(px, pz), env.height(px + r, pz), env.height(px - r, pz), env.height(px, pz + r), env.height(px, pz - r));
    // rounded (the knuckle variant: tint ≥ 0.55), sunk about a third
    slabs.push({ x: px, z: pz, y: lo - r * 0.3, sx: r, sy: r * (0.7 + 0.25 * v(4)), sz: r * (0.8 + 0.3 * v(5)), yaw: v(6) * Math.PI * 2, dip: (v(7) - 0.5) * 0.3, tint: 0.55 + 0.45 * v(8) });
    reach = Math.max(reach, d + r);
  }
  if (!slabs.length) return [];
  return [{ x, z, slope: sl.deg, dx: sl.dx, dz: sl.dz, r: reach, slabs, scree: [], apron: null }];
}
