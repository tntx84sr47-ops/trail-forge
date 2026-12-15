/**
 * GFX-MARSH — pure placement (no three.js) for wet ground on v2 Moontrail worlds. Flat low ground by the lake and the
 * rivers (a little above the water, nearly level) is not meadow in the real world: the water table is at the surface,
 * so it grows sedge in tussocks between dark standing pools, on a darker ground of wet moss. M1: the wet cells (a
 * MARSH.cell grid near the water), how wet each is, and what stands in them (tussocks, pools, the wet ground).
 * Only where a tree could stand otherwise (okGround: off roads, out of the lake, villages), not on worked ground,
 * clear of the camp and every keep circle. Deterministic per world and cell. Decorative only.
 */
import { hash01 } from './woodfloor-model.ts';
import type { BankRiver } from './riverbanks-model.ts';

export const MARSH = {
  /** Grid cell (m). */
  cell: 4,
  /** Only within this many metres of the water's edge. */
  near: 50,
  /** Wet where the ground lies at most this far above the water surface (m) … */
  above: 1.5,
  /** … and is this level at most (rise per metre over ±3 m). */
  slope: 0.06,
  /** A cell is marsh from this wetness. */
  minWet: 0.18,
  /** Tussocks per cell at full wetness. */
  tussocks: 2.6,
  /** A pool in a very wet cell (wet ≥ poolWet) with this chance; pools at least poolGap m apart. */
  poolWet: 0.5,
  poolChance: 0.22,
  poolGap: 7,
  campClear: 40,
  /** Drawn within this many metres of the camera, per graphics quality. */
  reach: { low: 0, medium: 70, high: 110, ultra: 150 } as Readonly<Record<string, number>>,
} as const;

export const marshOn = (search: string): boolean => new URLSearchParams(search).get('marsh') !== '0';

export interface MarshEnv {
  rivers: readonly BankRiver[];
  lake?: { x: number; z: number; level: number; bank(ang: number): number | null };
  height(x: number, z: number): number;
  ok(x: number, z: number): boolean;
  blocked(x: number, z: number): boolean;
  road(x: number, z: number): boolean;
  keep: readonly { x: number; z: number; r: number }[];
  camp: { x: number; z: number };
}

export interface WetCell {
  /** cell centre */
  x: number;
  z: number;
  /** 0..1 */
  wet: number;
  /** the water surface it drains to (the water table under it) */
  level: number;
  cx: number;
  cz: number;
}

export interface Tussock { x: number; z: number; s: number; yaw: number; tint: number }
export interface Pool { x: number; z: number; r: number; level: number; yaw: number; stretch: number }

/** Nearest water to (x, z): distance to its edge and its surface level. Rivers by their points, the lake by its shore. */
export function waterNear(env: MarshEnv, x: number, z: number, pts: readonly { x: number; z: number; surface: number; half: number }[]): { d: number; level: number } | null {
  let best: { d: number; level: number } | null = null;
  for (const p of pts) {
    const d = Math.hypot(p.x - x, p.z - z) - p.half;
    if (!best || d < best.d) best = { d, level: p.surface };
  }
  const L = env.lake;
  if (L) {
    const br = L.bank(Math.atan2(z - L.z, x - L.x));
    if (br !== null) {
      const d = Math.hypot(x - L.x, z - L.z) - br;
      if (!best || d < best.d) best = { d, level: L.level };
    }
  }
  return best;
}

/** How wet the ground at (x, z) is (0 dry .. 1 waterlogged), with the water level under it. */
export function wetness(env: MarshEnv, x: number, z: number, near: { d: number; level: number } | null): { wet: number; level: number } {
  if (!near || near.d > MARSH.near || near.d < 0.5) return { wet: 0, level: 0 };
  const y = env.height(x, z);
  const above = y - near.level;
  if (above < -0.1 || above > MARSH.above) return { wet: 0, level: near.level };
  const sl = Math.hypot(env.height(x + 3, z) - env.height(x - 3, z), env.height(x, z + 3) - env.height(x, z - 3)) / 6;
  if (sl > MARSH.slope) return { wet: 0, level: near.level };
  const byHeight = 1 - Math.max(0, above) / MARSH.above;
  const bySlope = 1 - sl / MARSH.slope;
  const byDist = 1 - 0.4 * (near.d / MARSH.near);
  return { wet: Math.max(0, Math.min(1, byHeight * (0.4 + 0.6 * bySlope) * byDist * 1.6)), level: near.level };
}

function allowed(env: MarshEnv, x: number, z: number): boolean {
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < MARSH.campClear) return false;
  if (!env.ok(x, z) || env.blocked(x, z) || env.road(x, z)) return false;
  return !env.keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 1);
}

/** Every marsh cell of the world (computed once per world): only cells near water are even looked at. */
export function wetCells(env: MarshEnv): WetCell[] {
  const C = MARSH.cell;
  const pts = env.rivers.flatMap((r) => r.pts.map((p) => ({ x: p.x, z: p.z, surface: p.surface, half: r.width / 2 })));
  const cand = new Set<string>();
  const mark = (x: number, z: number) => {
    const R = Math.ceil((MARSH.near + 6) / C);
    const cx0 = Math.floor(x / C), cz0 = Math.floor(z / C);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) cand.add(`${cx0 + i},${cz0 + j}`);
  };
  for (const p of pts) mark(p.x, p.z);
  const L = env.lake;
  if (L) for (let k = 0; k < 96; k++) {
    const a = (k / 96) * Math.PI * 2;
    const br = L.bank(a);
    if (br !== null) mark(L.x + Math.cos(a) * br, L.z + Math.sin(a) * br);
  }
  // a coarse index of the river points so the nearest search stays local
  const G = 40;
  const grid = new Map<string, typeof pts>();
  for (const p of pts) {
    const k = `${Math.floor(p.x / G)},${Math.floor(p.z / G)}`;
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(p);
  }
  const local = (x: number, z: number) => {
    const out: typeof pts = [];
    const gx = Math.floor(x / G), gz = Math.floor(z / G);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) out.push(...(grid.get(`${gx + i},${gz + j}`) ?? []));
    return out;
  };
  const out: WetCell[] = [];
  for (const key of cand) {
    const [cx, cz] = key.split(',').map(Number) as [number, number];
    const x = (cx + 0.5) * C, z = (cz + 0.5) * C;
    const w = wetness(env, x, z, waterNear(env, x, z, local(x, z)));
    if (w.wet < MARSH.minWet || !allowed(env, x, z)) continue;
    out.push({ x, z, wet: w.wet, level: w.level, cx, cz });
  }
  out.sort((a, b) => a.cx - b.cx || a.cz - b.cz);
  return out;
}

/** The sedge tussocks of a wet cell: more the wetter, never in a pool. */
export function cellTussocks(c: WetCell, seed: number, pools: readonly Pool[]): Tussock[] {
  const out: Tussock[] = [];
  const n = Math.floor(MARSH.tussocks * c.wet + hash01(seed, c.cx, c.cz, 91));
  for (let k = 0; k < n + 1; k++) {
    const x = (c.cx + hash01(seed, c.cx, c.cz, k * 5 + 1)) * MARSH.cell, z = (c.cz + hash01(seed, c.cx, c.cz, k * 5 + 2)) * MARSH.cell;
    if (k === n && hash01(seed, c.cx, c.cz, k * 5 + 6) > c.wet - Math.floor(c.wet)) continue;
    if (pools.some((p) => Math.hypot(p.x - x, p.z - z) < p.r * Math.max(1, p.stretch) + 0.3)) continue;
    out.push({ x, z, s: 0.6 + 0.6 * hash01(seed, c.cx, c.cz, k * 5 + 3) * (0.5 + 0.5 * c.wet), yaw: hash01(seed, c.cx, c.cz, k * 5 + 4) * Math.PI * 2, tint: hash01(seed, c.cx, c.cz, k * 5 + 5) });
  }
  return out;
}

/** The standing pools of the marsh (once per world): in the wettest cells, spaced apart. */
export function marshPools(cells: readonly WetCell[], seed: number): Pool[] {
  const out: Pool[] = [];
  for (const c of cells) {
    if (c.wet < MARSH.poolWet || hash01(seed, c.cx, c.cz, 71) > MARSH.poolChance * (0.5 + c.wet)) continue;
    const x = c.x + (hash01(seed, c.cx, c.cz, 72) - 0.5) * MARSH.cell * 0.6, z = c.z + (hash01(seed, c.cx, c.cz, 73) - 0.5) * MARSH.cell * 0.6;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < MARSH.poolGap)) continue;
    out.push({ x, z, r: 1 + 1.8 * hash01(seed, c.cx, c.cz, 74) * c.wet, level: c.level, yaw: hash01(seed, c.cx, c.cz, 75) * Math.PI, stretch: 1 + 0.8 * hash01(seed, c.cx, c.cz, 76) });
  }
  return out;
}

// ---- M2: what flowers and dies in the marsh ----

export type BloomKind = 'cotton' | 'marigold' | 'deadwood';

export const BLOOM = {
  /** Cotton grass tufts per cell (in cells at least this wet), marigolds round the pool rims, dead trunks in the wettest. */
  cottonWet: 0.45,
  cotton: 1.6,
  marigoldPerPool: 4,
  deadWet: 0.6,
  deadChance: 0.035,
  deadGap: 18,
} as const;

export interface Bloom { kind: BloomKind; x: number; z: number; s: number; yaw: number; tint: number; h: number }

/** Cotton grass in the wet cells, marsh marigolds round the pools' rims, dead grey trunks standing in the wettest ground. */
export function marshBlooms(cells: readonly WetCell[], pools: readonly Pool[], seed: number): Bloom[] {
  const out: Bloom[] = [];
  const inPool = (x: number, z: number) => pools.some((p) => Math.hypot(p.x - x, p.z - z) < p.r * Math.max(1, p.stretch) + 0.2);
  for (const c of cells) {
    if (c.wet >= BLOOM.cottonWet) {
      const n = Math.floor(BLOOM.cotton * c.wet + hash01(seed, c.cx, c.cz, 201));
      for (let k = 0; k < n; k++) {
        const x = (c.cx + hash01(seed, c.cx, c.cz, 210 + k * 3)) * MARSH.cell, z = (c.cz + hash01(seed, c.cx, c.cz, 211 + k * 3)) * MARSH.cell;
        if (inPool(x, z)) continue;
        out.push({ kind: 'cotton', x, z, s: 0.8 + 0.4 * hash01(seed, c.cx, c.cz, 212 + k * 3), yaw: hash01(seed, c.cx, c.cz, 230 + k) * Math.PI * 2, tint: hash01(seed, c.cx, c.cz, 240 + k), h: 0 });
      }
    }
    if (c.wet >= BLOOM.deadWet && hash01(seed, c.cx, c.cz, 250) < BLOOM.deadChance) {
      const x = c.x + (hash01(seed, c.cx, c.cz, 251) - 0.5) * 2, z = c.z + (hash01(seed, c.cx, c.cz, 252) - 0.5) * 2;
      if (!inPool(x, z) && !out.some((b) => b.kind === 'deadwood' && Math.hypot(b.x - x, b.z - z) < BLOOM.deadGap)) {
        out.push({ kind: 'deadwood', x, z, s: 0.14 + 0.1 * hash01(seed, c.cx, c.cz, 253), yaw: hash01(seed, c.cx, c.cz, 254) * Math.PI * 2, tint: hash01(seed, c.cx, c.cz, 255), h: 2.5 + 3.5 * hash01(seed, c.cx, c.cz, 256) });
      }
    }
  }
  // marigolds: on the rim of each pool, where the mud stays wet
  pools.forEach((p, i) => {
    for (let k = 0; k < BLOOM.marigoldPerPool; k++) {
      if (hash01(seed, i, k, 261) < 0.3) continue;
      const a = hash01(seed, i, k, 262) * Math.PI * 2;
      // just outside the ragged rim of the (stretched, turned) pool
      const lx = Math.cos(a) * p.r * p.stretch * 1.08, lz = Math.sin(a) * p.r * 1.08;
      const ca = Math.cos(p.yaw), sa = Math.sin(p.yaw);
      out.push({ kind: 'marigold', x: p.x + lx * ca + lz * sa, z: p.z - lx * sa + lz * ca, s: 0.7 + 0.5 * hash01(seed, i, k, 263), yaw: hash01(seed, i, k, 264) * Math.PI * 2, tint: hash01(seed, i, k, 265), h: 0 });
    }
  });
  return out;
}
