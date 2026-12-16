/**
 * T-36 W6 — graded terrain mesh for world v2 (pure, no three.js: unit-tested, also runs in the terrain worker).
 *
 * One regular (n x n) grid whose rows and columns are spaced finely next to the camera and coarser with distance
 * (bands of doubling step, e.g. 4 m to 96 m, 8 m to 288 m, 16 m to 672 m, 32 m beyond). It is one mesh, so it is one
 * draw call and it cannot crack: there are no LOD borders between separate meshes, only a change of row spacing.
 * The grid is centred on the camera, snapped to the coarsest step; every band starts on a multiple of its own step,
 * so every vertex sits on a fixed world lattice and the near ground never swims. When the centre moves, the new
 * heights are blended in from the old surface (`morphFrom`), so changing a row's spacing does not pop.
 * Vertices past the world edge are clamped to it (degenerate, invisible triangles).
 */
import { REGION_GROUND } from './ground-bake';
import { macroOnRegion, type LieField } from '@shared/world/v1-meadow-lie.ts'; // W121

export interface Band {
  step: number;
  count: number;
}
export type Tier = 'low' | 'medium' | 'high' | 'ultra';

/** Rows/columns on each side of the centre, per quality tier. Each must reach 2 x half (camera at the world edge). */
export const GRADED_BANDS: Record<Tier, readonly Band[]> = {
  // 'ultra' shares the 'high' rings (Record<Tier> had no entry: GRADED_BANDS.ultra was undefined at runtime).
  ultra: [
    { step: 4, count: 24 },
    { step: 8, count: 24 },
    { step: 16, count: 24 },
    { step: 32, count: 48 },
  ],
  high: [
    { step: 4, count: 24 },
    { step: 8, count: 24 },
    { step: 16, count: 24 },
    { step: 32, count: 48 },
  ],
  medium: [
    { step: 4, count: 16 },
    { step: 8, count: 16 },
    { step: 16, count: 24 },
    { step: 32, count: 52 },
  ],
  low: [
    { step: 8, count: 12 },
    { step: 16, count: 12 },
    { step: 32, count: 13 },
    { step: 64, count: 24 },
  ],
};

/** Offsets from the centre for one axis, ascending, symmetric, including 0. */
export function axisOffsets(bands: readonly Band[]): number[] {
  const side: number[] = [];
  let o = 0;
  for (const b of bands) for (let k = 0; k < b.count; k++) side.push((o += b.step));
  return [...side.map((v) => -v).reverse(), 0, ...side];
}

/** The centre snaps to this (the coarsest step). */
export function snapOf(bands: readonly Band[]): number {
  return Math.max(...bands.map((b) => b.step));
}

export function snapCentre(v: number, bands: readonly Band[]): number {
  const s = snapOf(bands);
  return Math.round(v / s) * s;
}

/** Same uv as a THREE.PlaneGeometry of `size` rotated flat (the terrain material's maps are tiled on it). */
export function uvAt(x: number, z: number, half: number): [number, number] {
  return [(x + half) / (2 * half), (half - z) / (2 * half)];
}

/** Triangle list for an n x n grid; diagonal from (i+1, j) to (i, j+1); faces +y. */
export function gradedIndex(n: number): Uint16Array | Uint32Array {
  const out = n * n <= 65536 ? new Uint16Array((n - 1) * (n - 1) * 6) : new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      out[k++] = a;
      out[k++] = c;
      out[k++] = b;
      out[k++] = b;
      out[k++] = c;
      out[k++] = d;
    }
  return out;
}

/** World-space heights and region paint for one point. Region values are cached by integer metre (lattice points). */
export interface Sampler {
  heightAt(x: number, z: number): number;
  regionAt(x: number, z: number): { id: string };
  waterLevel: number;
  lake: { x: number; z: number };
  /** Nearest river (v2): centre-line distance, water surface and the river's width. */
  riverAt?(x: number, z: number): { d: number; surface: number; river: { width: number } } | null;
  /** W121 V2-MEADOW-MACRO: the lie of the land for the macro grass tint (null = off). */
  lie?: LieField | null;
}

/** Fine grid steps only: on coarser rings a lowered vertex would pull a long dent out of the far banks. */
export const RIVER_CUT_MAX_STEP = 8;

/**
 * Half-width of river water over a grid of `step` metres. It is never narrower than 0.75 steps, so every crossing of
 * a narrow channel holds at least one grid vertex under the water (buildGraded lowers it). Without this a 4–8 m grid
 * bridges a 5 m channel at bank height: a dry ditch, with the water hidden under it. The drawn ribbon uses the
 * coarsest cut step (RIVER_CUT_MAX_STEP), so it covers every lowered vertex; its edges stay under the true banks.
 */
export function riverRibbonHalf(width: number, step: number = RIVER_CUT_MAX_STEP): number {
  return Math.max(width / 2 + 1.2, step * 0.75);
}

const BLEND: readonly (readonly [number, number])[] = [
  [0, 0],
  [45, 0],
  [-45, 0],
  [0, 45],
  [0, -45],
];

/** Cache of (height, tint r g b, rock, dirt, sand) per lattice point; cleared when it grows past `max`. */
export class SampleCache {
  private map = new Map<number, number>();
  private data: Float32Array;
  private n = 0;
  hits = 0;
  misses = 0;
  private s: Sampler;
  private max: number;
  constructor(s: Sampler, max = 300_000) {
    this.s = s;
    this.max = max;
    this.data = new Float32Array(Math.min(max, 65536) * 7);
  }
  /** WE10b: forget the samples of lattice points inside the rectangle (+1 m: normals read the neighbours). */
  dropRect(x0: number, z0: number, x1: number, z1: number): number {
    let n = 0;
    for (let x = Math.round(Math.min(x0, x1)) - 1; x <= Math.round(Math.max(x0, x1)) + 1; x++)
      for (let z = Math.round(Math.min(z0, z1)) - 1; z <= Math.round(Math.max(z0, z1)) + 1; z++)
        if (this.map.delete((x + 4096) * 8192 + (z + 4096))) n++;
    return n;
  }
  /** Returns an offset into `data` holding the 7 values. */
  get(x: number, z: number): number {
    const key = (Math.round(x) + 4096) * 8192 + (Math.round(z) + 4096);
    const at = this.map.get(key);
    if (at !== undefined) {
      this.hits++;
      return at;
    }
    this.misses++;
    if (this.n >= this.max) {
      this.map.clear();
      this.n = 0;
    }
    if ((this.n + 1) * 7 > this.data.length) {
      const grown = new Float32Array(Math.min(this.max, this.data.length / 7 * 2) * 7);
      grown.set(this.data);
      this.data = grown;
    }
    const o = this.n++ * 7;
    const d = this.data;
    d[o] = this.s.heightAt(x, z);
    let tr = 0;
    let tg = 0;
    let tb = 0;
    let rock = 0;
    let dirt = 0;
    let sand = 0;
    for (const [dx, dz] of BLEND) {
      const g = REGION_GROUND[this.s.regionAt(x + dx, z + dz).id]!;
      tr += g.tint[0];
      tg += g.tint[1];
      tb += g.tint[2];
      rock += g.rock;
      dirt += g.dirt;
      sand += g.sand;
    }
    const k = 1 / BLEND.length;
    d[o + 1] = tr * k;
    d[o + 2] = tg * k;
    d[o + 3] = tb * k;
    d[o + 4] = rock * k;
    d[o + 5] = dirt * k;
    d[o + 6] = sand * k;
    if (this.s.lie) macroOnRegion(this.s.lie, x, z, rock * k, sand * k, d, o + 1); // W121: hollows, crests, fields
    this.map.set(key, o);
    return o;
  }
  values(): Float32Array {
    return this.data;
  }
}

export interface GradedMesh {
  n: number;
  cx: number;
  cz: number;
  xs: Float32Array;
  zs: Float32Array;
  /** xyz per vertex */
  pos: Float32Array;
  /** normalized int8 xyz per vertex */
  nor: Int8Array;
  uv: Float32Array;
  /** normalized uint8 grass / dirt / rock (sand = the rest) */
  splat: Uint8Array;
  tint: Float32Array;
}

/** Build the graded grid around (cx, cz). Paint matches the v2 uniform mesh (render/terrain.ts paintWorld2). */
export function buildGraded(bands: readonly Band[], cx: number, cz: number, half: number, cache: SampleCache, s: Sampler): GradedMesh {
  const off = axisOffsets(bands);
  const n = off.length;
  const xs = new Float32Array(n);
  const zs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = Math.max(-half, Math.min(half, cx + off[i]!));
    zs[i] = Math.max(-half, Math.min(half, cz + off[i]!));
  }
  const N = n * n;
  const at = new Int32Array(N);
  const ys = new Float32Array(N);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const o = cache.get(xs[i]!, zs[j]!);
      at[j * n + i] = o;
    }
  const d = cache.values();
  for (let v = 0; v < N; v++) ys[v] = d[at[v]!]!;
  // Rivers: on the fine rings, vertices under the drawn ribbon go just below the water surface (see riverRibbonHalf).
  if (s.riverAt) {
    for (let j = 0; j < n; j++) {
      const sz = Math.max(zs[Math.min(n - 1, j + 1)]! - zs[j]!, zs[j]! - zs[Math.max(0, j - 1)]!);
      if (sz > RIVER_CUT_MAX_STEP) continue;
      for (let i = 0; i < n; i++) {
        const sx = Math.max(xs[Math.min(n - 1, i + 1)]! - xs[i]!, xs[i]! - xs[Math.max(0, i - 1)]!);
        if (sx > RIVER_CUT_MAX_STEP) continue;
        const rv = s.riverAt(xs[i]!, zs[j]!);
        if (rv && rv.d <= riverRibbonHalf(rv.river.width, Math.max(sx, sz)) - 0.2) {
          const v = j * n + i;
          // deeper on coarser cells: a cell with one lowered corner must still dip under the water at the centre line
          ys[v] = Math.min(ys[v]!, rv.surface - 0.12 - 0.3 * Math.max(sx, sz));
        }
      }
    }
  }
  const pos = new Float32Array(N * 3);
  const nor = new Int8Array(N * 3);
  const uv = new Float32Array(N * 2);
  const splat = new Uint8Array(N * 3);
  const tint = new Float32Array(N * 3);
  const wl = s.waterLevel;
  const lake = s.lake;
  for (let j = 0; j < n; j++) {
    const z = zs[j]!;
    const j0 = Math.max(0, j - 1);
    const j1 = Math.min(n - 1, j + 1);
    const dz = zs[j1]! - zs[j0]!;
    for (let i = 0; i < n; i++) {
      const x = xs[i]!;
      const v = j * n + i;
      const y = ys[v]!;
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(n - 1, i + 1);
      const dx = xs[i1]! - xs[i0]!;
      const gx = dx > 1e-3 ? (ys[j * n + i1]! - ys[j * n + i0]!) / dx : 0;
      const gz = dz > 1e-3 ? (ys[j1 * n + i]! - ys[j0 * n + i]!) / dz : 0;
      pos[v * 3] = x;
      pos[v * 3 + 1] = y;
      pos[v * 3 + 2] = z;
      const L = Math.hypot(gx, 1, gz);
      nor[v * 3] = Math.round((-gx / L) * 127);
      nor[v * 3 + 1] = Math.round((1 / L) * 127);
      nor[v * 3 + 2] = Math.round((-gz / L) * 127);
      uv[v * 2] = (x + half) / (2 * half);
      uv[v * 2 + 1] = (half - z) / (2 * half);
      // paint (same rules as paintWorld2; slope = |gradient| * 0.9)
      const o = at[v]!;
      tint[v * 3] = d[o + 1]!;
      tint[v * 3 + 1] = d[o + 2]!;
      tint[v * 3 + 2] = d[o + 3]!;
      const slope = Math.min(1, Math.hypot(gx, gz) * 0.9);
      let rock = d[o + 4]!;
      let dirt = d[o + 5]!;
      let sand = d[o + 6]!;
      rock = Math.max(rock, Math.min(0.85, Math.max(0, (y - 70) / 90)), slope > 0.55 ? 0.8 : slope > 0.38 ? 0.4 : 0);
      if (y < wl + 1.6 || Math.hypot(x - lake.x, z - lake.z) < 104) sand = Math.max(sand, y < wl + 1.6 ? 0.7 : 0);
      const nHash = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
      const noise = (nHash - Math.floor(nHash)) * 0.08 - 0.04;
      const grass = Math.max(0.05, 1 - rock - dirt - sand + noise);
      dirt = Math.max(0, dirt - noise * 0.5);
      const sum = grass + dirt + rock + sand || 1;
      splat[v * 3] = Math.round((grass / sum) * 255);
      splat[v * 3 + 1] = Math.round((dirt / sum) * 255);
      splat[v * 3 + 2] = Math.round((rock / sum) * 255);
    }
  }
  return { n, cx, cz, xs, zs, pos, nor, uv, splat, tint };
}

function cellOf(axis: Float32Array, v: number): [number, number] {
  let lo = 0;
  let hi = axis.length - 1;
  if (v <= axis[0]!) return [0, 0];
  if (v >= axis[hi]!) return [hi - 1, 1];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (axis[m]! <= v) lo = m;
    else hi = m;
  }
  const w = axis[lo + 1]! - axis[lo]!;
  return [lo, w > 1e-6 ? (v - axis[lo]!) / w : 0];
}

/** Height of the old mesh surface (same triangle split as gradedIndex) under each vertex of the new grid. */
export function morphFrom(old: GradedMesh, next: GradedMesh): Float32Array {
  const n = next.n;
  const on = old.n;
  const out = new Float32Array(n * n);
  const cols = next.xs.length;
  const ci = new Int32Array(cols);
  const cu = new Float32Array(cols);
  for (let i = 0; i < cols; i++) [ci[i], cu[i]] = cellOf(old.xs, next.xs[i]!);
  const p = old.pos;
  for (let j = 0; j < n; j++) {
    const [oj, v] = cellOf(old.zs, next.zs[j]!);
    for (let i = 0; i < n; i++) {
      const oi = ci[i]!;
      const u = cu[i]!;
      const a = oj * on + oi;
      const ha = p[a * 3 + 1]!;
      const hb = p[(a + 1) * 3 + 1]!;
      const hc = p[(a + on) * 3 + 1]!;
      const hd = p[(a + on + 1) * 3 + 1]!;
      out[j * n + i] = u + v <= 1 ? ha + u * (hb - ha) + v * (hc - ha) : hd + (1 - u) * (hc - hd) + (1 - v) * (hb - hd);
    }
  }
  return out;
}
