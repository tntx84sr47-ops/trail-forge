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
