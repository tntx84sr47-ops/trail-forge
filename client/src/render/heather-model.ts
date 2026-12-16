/**
 * GFX-HEATHER (LIVEOPS): the heather moor of the v2 high ground (pure, no three.js; render/heather.ts and the tests use
 * it). Above the farmed valleys (y ≥ MOOR.minY) the open ground (little wood, slope under MOOR.maxSlope) is moorland: a
 * mosaic of heather patches (ling: low woody clumps, purple where it flowers), bilberry where the moor meets the wood's
 * edge and on the shadier steep slopes, and grass between. The mosaic comes from two scales of value noise, so the
 * patches are 10–40 m across with ragged edges. On a cell grid round the camera (cached), a fixed hash per cell: the
 * same clump in the same place on every device. H1: heather and bilberry clumps.
 */
import { noise2 } from '@shared/terrain.ts';
import { hash01 } from './woodfloor-model.ts';

export interface MoorEnv {
  height(x: number, z: number): number;
  /** ground a tree may stand on (world2-spawn okGround with the villages): off roads, river banks, the lake and villages */
  ok(x: number, z: number): boolean;
  /** wood density 0..1 */
  density(x: number, z: number): number;
  camp: { x: number; z: number };
  keep: readonly { x: number; z: number; r: number }[];
  /** false where something else already stands (the tarns, the crags and erratics) */
  clear?(x: number, z: number): boolean;
}

export type MoorKind = 'heather' | 'bilberry';
export const MOOR_KINDS: readonly MoorKind[] = ['heather', 'bilberry'];

export const MOOR = {
  /** Cell size (m) and candidates per cell (at full heather about this many are kept). */
  cell: 10,
  perCell: 34,
  /** The moor starts at this height (m; the valleys' meadows lie below ~22 m) and fades in over `fade` m. */
  minY: 30,
  fade: 10,
  /** Open ground only: wood density under this, slope under this (degrees). */
  maxDensity: 0.38,
  maxSlope: 30,
  /** The heather mosaic: noise over this threshold is heather, a band below it bilberry near the wood. */
  heather: 0.42,
  bilberry: 0.3,
  campClear: 60,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off). */
  reach: { low: 0, medium: 55, high: 75, ultra: 110 } as Readonly<Record<string, number>>,
  /** Share of the clumps drawn per quality (the phone's Medium keeps the moor readable but lighter). */
  share: { low: 0, medium: 0.55, high: 0.8, ultra: 1 } as Readonly<Record<string, number>>,
};

export const heatherOn = (search: string): boolean => new URLSearchParams(search).get('heather') !== '0';

export interface MoorClump {
  kind: MoorKind;
  x: number;
  z: number;
  yaw: number;
  /** size factor around 1 */
  s: number;
  /** 0..1: how much of the clump is in flower (heather) / how red its leaves are turning (bilberry) */
  bloom: number;
  /** 0..1, picks a colour variant */
  tint: number;
  /** H2: regrowth after a burn (none: old, unburnt ling) */
  age?: 'young' | 'building';
}

/** The heather mosaic at (x, z): 0..1 (two scales of noise: the patches and their ragged edges). */
export function mosaic(seed: number, x: number, z: number): number {
  return 0.68 * noise2(x / 34, z / 34, (seed ^ 0x5e7a1) | 0) + 0.32 * noise2(x / 9, z / 9, (seed ^ 0x13c7) | 0);
}

/** Is (x, z) open moor, and how strongly (0..1)? */
export function moorAt(env: MoorEnv, x: number, z: number): number {
  const y = env.height(x, z);
  if (y < MOOR.minY) return 0;
  const d = env.density(x, z);
  if (d >= MOOR.maxDensity) return 0;
  const e = 2;
  const g = Math.hypot(env.height(x + e, z) - env.height(x - e, z), env.height(x, z + e) - env.height(x, z - e)) / (2 * e);
  if ((Math.atan(g) * 180) / Math.PI > MOOR.maxSlope) return 0;
  return Math.min(1, (y - MOOR.minY) / MOOR.fade);
}

/** The clumps of cell (cx, cz). */
export function cellClumps(env: MoorEnv, seed: number, cx: number, cz: number): MoorClump[] {
  const out: MoorClump[] = [];
  const C = MOOR.cell;
  // a quick look at the cell's middle: no moor near it, nothing in it
  const mx = (cx + 0.5) * C, mz = (cz + 0.5) * C;
  if (env.height(mx, mz) < MOOR.minY - 6) return out;
  for (let k = 0; k < MOOR.perCell; k++) {
    const H = (q: number) => hash01(seed, cx, cz, k * 11 + q + 900);
    const x = (cx + H(1)) * C, z = (cz + H(2)) * C;
    const m = moorAt(env, x, z);
    if (m <= 0) continue;
    const n = mosaic(seed, x, z);
    const d = env.density(x, z);
    let kind: MoorKind | null = null;
    if (n > MOOR.heather) kind = H(3) < m * Math.min(1, (n - MOOR.heather) / 0.12) ? 'heather' : null;
    else if (n > MOOR.bilberry && d > 0.12) kind = H(3) < m * 0.7 ? 'bilberry' : null;
    if (!kind) continue;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < MOOR.campClear) continue;
    if (!env.ok(x, z)) continue;
    if (env.keep.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.6)) continue;
    if (env.clear && !env.clear(x, z)) continue;
    out.push({
      kind, x, z,
      yaw: H(4) * Math.PI * 2,
      // the cushions grow bigger toward the heart of a patch, so a patch closes into one dark carpet
      s: kind === 'heather' ? (0.75 + 0.5 * H(5)) * (0.75 + 0.25 * m) * (0.85 + Math.min(0.35, (n - MOOR.heather) * 2)) : 0.6 + 0.5 * H(5),
      // heather flowers in drifts (the patch's own age), bilberry reddens on the exposed tops
      // the drifts of flower (the patch's age) with each cushion's own share mixed in, so a drift is never one flat colour
      bloom: kind === 'heather' ? Math.max(0, Math.min(1, 0.65 * (noise2(x / 18, z / 18, (seed ^ 0x77b) | 0) - 0.25) * 1.8 + 0.35 * H(7) * 1.2)) : Math.max(0, Math.min(1, (env.height(x, z) - 70) / 50)),
      tint: H(6),
    });
  }
  return out;
}

/** Is this clump drawn at `share` (0..1)? A fixed per-clump choice, so raising the quality only adds clumps. */
export function keptAt(c: MoorClump, share: number): boolean {
  return share >= 1 || ((c.tint * 7919.13) % 1) < share;
}

/** Cells whose square touches the disc of radius `r` round (x, z). */
export function moorCellsAround(x: number, z: number, r: number): [number, number][] {
  const c = MOOR.cell;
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
 * H2 the muirburn mosaic: the moor is burnt in strips, a few at a time, so the grouse have young shoots to eat and old
 * cover to hide in. On a coarse grid, some moor cells hold a strip (a long rectangle with ragged ends, its long side
 * along the contour), of one age: freshly burnt (black ground, charred stems, no live heather), young (a few years: low
 * green ling, no flower) or building (shorter, denser cushions just starting to flower).
 */
export const BURN = {
  cell: 70,
  /** Chance a moor cell holds a strip. */
  chance: 0.5,
  len: [26, 48] as const,
  wide: [8, 15] as const,
  /** Share of the strips per age: fresh, young; the rest are building. */
  fresh: 0.3,
  young: 0.4,
  /** Charred stems per 100 m² of a fresh strip. */
  stems: 40,
};

export type BurnAge = 'fresh' | 'young' | 'building';

export interface BurnStrip {
  x: number;
  z: number;
  /** direction of the long side (rad, from +x toward +z) */
  yaw: number;
  len: number;
  wide: number;
  age: BurnAge;
  /** fixed per strip, for its art */
  seed: number;
}

/** The strip's local frame: (u along, v across), both from its centre. */
export function stripLocal(s: BurnStrip, x: number, z: number): { u: number; v: number } {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z;
  return { u: dx * c + dz * n, v: -dx * n + dz * c };
}

/** How far inside the strip (x, z) is: > 0 inside, ≤ 0 outside. The ends are ragged (a fire stopped by hand). */
export function stripIn(s: BurnStrip, x: number, z: number): number {
  const { u, v } = stripLocal(s, x, z);
  const rag = (noise2(v / 3 + s.seed * 0.01, u > 0 ? 1.7 : 5.3, s.seed | 0) - 0.5) * 6;
  const side = (noise2(u / 5, v > 0 ? 2.1 : 7.9, (s.seed + 3) | 0) - 0.5) * 2.2;
  return Math.min(s.len / 2 + rag - Math.abs(u), s.wide / 2 + side - Math.abs(v));
}

/** The strip of coarse cell (bx, bz), if it has one: centred on good moor, along the contour. */
export function cellStrip(env: MoorEnv, seed: number, bx: number, bz: number): BurnStrip | null {
  const H = (q: number) => hash01(seed ^ 0xb0e, bx, bz, q);
  if (H(1) > BURN.chance) return null;
  const C = BURN.cell;
  const x = (bx + 0.2 + 0.6 * H(2)) * C, z = (bz + 0.2 + 0.6 * H(3)) * C;
  // only where the heather already is (a keeper burns old ling, not grass)
  if (moorAt(env, x, z) < 1 || mosaic(seed, x, z) < MOOR.heather + 0.04) return null;
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < MOOR.campClear + 30) return null;
  const e = 3;
  const gx = env.height(x + e, z) - env.height(x - e, z), gz = env.height(x, z + e) - env.height(x, z - e);
  // along the contour: across the fall line (flat ground: any way)
  const yaw = Math.hypot(gx, gz) > 0.05 ? Math.atan2(gz, gx) + Math.PI / 2 : H(4) * Math.PI;
  const a = H(5);
  return {
    x, z, yaw,
    len: BURN.len[0] + (BURN.len[1] - BURN.len[0]) * H(6),
    wide: BURN.wide[0] + (BURN.wide[1] - BURN.wide[0]) * H(7),
    age: a < BURN.fresh ? 'fresh' : a < BURN.fresh + BURN.young ? 'young' : 'building',
    seed: Math.floor(H(8) * 1e6),
  };
}

/** The strips whose coarse cells touch the disc of radius r round (x, z). */
export function stripsAround(env: MoorEnv, seed: number, x: number, z: number, r: number): BurnStrip[] {
  const C = BURN.cell, out: BurnStrip[] = [];
  for (let bx = Math.floor((x - r) / C) - 1; bx <= Math.floor((x + r) / C) + 1; bx++) {
    for (let bz = Math.floor((z - r) / C) - 1; bz <= Math.floor((z + r) / C) + 1; bz++) {
      const s = cellStrip(env, seed, bx, bz);
      if (s) out.push(s);
    }
  }
  return out;
}

/** A clump as the burn left it: gone (fresh strip), young (small, green, no flower), building (shorter, a little flower). */
export function burnt(c: MoorClump, strips: readonly BurnStrip[]): MoorClump | null {
  if (c.kind !== 'heather') return c;
  for (const s of strips) {
    if (stripIn(s, c.x, c.z) <= 0) continue;
    if (s.age === 'fresh') return null;
    if (s.age === 'young') return { ...c, s: c.s * 0.55, bloom: 0, age: 'young' };
    return { ...c, s: c.s * 0.72, bloom: c.bloom * 0.5, age: 'building' };
  }
  return c;
}

/** The charred stems standing in a fresh strip (world coords), off the keep circles and whatever env refuses. */
export function charOf(env: MoorEnv, s: BurnStrip): { x: number; z: number; yaw: number; s: number }[] {
  const out: { x: number; z: number; yaw: number; s: number }[] = [];
  if (s.age !== 'fresh') return out;
  const n = Math.round((s.len * s.wide * BURN.stems) / 100);
  const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  for (let k = 0; k < n; k++) {
    const H = (q: number) => hash01(s.seed, k, q, 77);
    const u = (H(1) - 0.5) * s.len, v = (H(2) - 0.5) * s.wide;
    const x = s.x + u * c - v * sn, z = s.z + u * sn + v * c;
    if (stripIn(s, x, z) <= 0.3 || !env.ok(x, z) || (env.clear && !env.clear(x, z))) continue;
    if (env.keep.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.6)) continue;
    out.push({ x, z, yaw: H(3) * Math.PI * 2, s: 0.9 + 0.7 * H(4) });
  }
  return out;
}
