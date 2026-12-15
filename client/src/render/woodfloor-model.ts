/**
 * GFX-WOODFLOOR — pure placement (no three.js) for the forest floor of v2 Moontrail worlds. Under real woods the ground
 * is not meadow: it is needle or leaf litter, ferns and bracken, old stumps, fallen branches, mossy stones, toadstools
 * and cones. The woods themselves are drawn where MAP-REAL-8's densityAt field is high (region-forest.ts groves and the
 * map woods follow it), so the floor follows the same field: a cell of CELL m gets up to PER_CELL candidates, each kept
 * with a chance that grows with the wood density there, only on ground a tree may stand on (okGround: off roads and
 * rivers, out of the lake, villages and slopes), and clear of other lanes' keep circles. Which things lie there depends
 * on the region (pinewood: needles, cones, stumps; lake birch-alder wood: leaf litter, bracken, branches; ridge: mossy
 * stones). Deterministic per world and cell (seed, cell), so every client sees the same floor. Decorative only.
 */

export type FloorKind = 'litter' | 'fern' | 'stump' | 'branch' | 'toadstool' | 'cones' | 'stone';
export const FLOOR_KINDS: readonly FloorKind[] = ['litter', 'fern', 'stump', 'branch', 'toadstool', 'cones', 'stone'];

export const FLOOR = {
  /** Cell size (m). */
  cell: 12,
  /** Candidates per cell (at full wood density about this many are kept). */
  perCell: 9,
  /** Below this wood density nothing lies there (open meadow). */
  minDensity: 0.18,
  /** The camp has its own undergrowth (terrain.ts) within this many metres. */
  campClear: 45,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off). */
  reach: { low: 0, medium: 45, high: 70, ultra: 90 } as Readonly<Record<string, number>>,
  /** W2: share of the non-litter things drawn per quality (the phone's Medium keeps the floor readable but lighter). */
  share: { low: 0, medium: 0.6, high: 0.85, ultra: 1 } as Readonly<Record<string, number>>,
  /** Litter lies flat: beyond this it is a thin stripe at a grazing angle, so it is drawn only this near (m). */
  litterReach: 45,
} as const;

export const woodfloorOn = (search: string): boolean => new URLSearchParams(search).get('woodfloor') !== '0';

/** Relative weights of what lies on the floor, per region (RegionId of world2-spawn). */
export const FLOOR_MIX: Readonly<Record<string, Readonly<Partial<Record<FloorKind, number>>>>> = {
  forest: { litter: 5, fern: 3, stump: 1.2, branch: 1.4, cones: 1.6, toadstool: 0.7, stone: 0.6 },
  lake: { litter: 4, fern: 2.5, stump: 0.7, branch: 1.5, toadstool: 0.6, stone: 0.4 },
  meadow: { litter: 3, fern: 1, stump: 0.6, branch: 1, toadstool: 0.3 },
  ridge: { litter: 2.5, fern: 0.8, stump: 0.6, branch: 0.6, cones: 0.8, stone: 3 },
  wild: { litter: 3.5, fern: 2, stump: 0.8, branch: 1.2, cones: 0.6, toadstool: 0.5, stone: 0.8 },
};
/** Pine country drops needles and cones; the rest drops leaves. */
export const NEEDLES: ReadonlySet<string> = new Set(['forest', 'ridge']);

export interface FloorItem {
  kind: FloorKind;
  x: number;
  z: number;
  yaw: number;
  /** size factor around 1 */
  s: number;
  /** 0..1, picks a colour variant */
  tint: number;
  /** needle litter (pine) or leaf litter */
  needles: boolean;
  /** W2: the Ridge's bracken has turned rust (high, windy, poor soil) */
  rust: boolean;
}

export interface FloorEnv {
  /** ground a tree may stand on (world2-spawn okGround with the world's villages) */
  ok(x: number, z: number): boolean;
  /** wood density 0..1 (region-trees densityAt) */
  density(x: number, z: number): number;
  /** RegionId */
  region(x: number, z: number): string;
  camp: { x: number; z: number };
  keep?: readonly { x: number; z: number; r: number }[];
}

/** Fast deterministic hash → [0, 1). */
export function hash01(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function pick(mix: Readonly<Partial<Record<FloorKind, number>>>, u: number): FloorKind {
  let total = 0;
  for (const k of FLOOR_KINDS) total += mix[k] ?? 0;
  let t = u * total;
  for (const k of FLOOR_KINDS) {
    t -= mix[k] ?? 0;
    if (t <= 0 && (mix[k] ?? 0) > 0) return k;
  }
  return 'litter';
}

/** The floor items of cell (cx, cz) (cell origin cx * CELL, cz * CELL). */
export function cellItems(env: FloorEnv, seed: number, cx: number, cz: number): FloorItem[] {
  const out: FloorItem[] = [];
  for (let k = 0; k < FLOOR.perCell; k++) {
    const x = (cx + hash01(seed, cx, cz, k * 7 + 1)) * FLOOR.cell;
    const z = (cz + hash01(seed, cx, cz, k * 7 + 2)) * FLOOR.cell;
    const d = env.density(x, z);
    if (d < FLOOR.minDensity) continue;
    // kept with a chance that rises steeply with the wood density: deep woods are carpeted, the edge is sparse
    if (hash01(seed, cx, cz, k * 7 + 3) > ((d - FLOOR.minDensity) / (1 - FLOOR.minDensity)) ** 0.8) continue;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < FLOOR.campClear) continue;
    if (!env.ok(x, z)) continue;
    const kind = pick(FLOOR_MIX[env.region(x, z)] ?? FLOOR_MIX.wild!, hash01(seed, cx, cz, k * 7 + 4));
    const r = kind === 'litter' ? 2.2 : kind === 'branch' ? 1.6 : 0.8;
    if ((env.keep ?? []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) continue;
    const reg = env.region(x, z);
    out.push({
      kind, x, z,
      yaw: hash01(seed, cx, cz, k * 7 + 5) * Math.PI * 2,
      s: 0.75 + 0.5 * hash01(seed, cx, cz, k * 7 + 6),
      tint: hash01(seed, cx, cz, k * 7 + 7),
      needles: NEEDLES.has(reg),
      rust: reg === 'ridge',
    });
  }
  return out;
}

/** W2: is this item drawn at `share` (0..1)? A fixed per-item choice, so raising the quality only adds things. */
export function keptAt(it: FloorItem, share: number): boolean {
  if (it.kind === 'litter' || share >= 1) return true;
  return ((it.tint * 7919.13) % 1) < share;
}

/**
 * W2: how far a frond tip leans downwind (m, before the frond's own size): a steady lean from the wind strength, gusts
 * on top, and a small flutter of its own. The vertex shader in woodfloor.ts mirrors this.
 */
export function fernLean(strength: number, gust: number, t: number, phase: number): number {
  return 0.1 * strength + 0.12 * gust + 0.035 * Math.sin(t * 2.3 + phase) * (0.4 + strength);
}

/** Cells whose square touches the disc of radius `r` round (x, z). */
export function cellsAround(x: number, z: number, r: number): [number, number][] {
  const c = FLOOR.cell;
  const out: [number, number][] = [];
  for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
    for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
      const nx = Math.max(cx * c, Math.min(x, (cx + 1) * c)), nz = Math.max(cz * c, Math.min(z, (cz + 1) * c));
      if (Math.hypot(nx - x, nz - z) <= r) out.push([cx, cz]);
    }
  }
  return out;
}
