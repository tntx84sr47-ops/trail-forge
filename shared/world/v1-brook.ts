/**
 * WORLD W112 V1-BROOK — the pure part (no three.js, root-testable). The family's v1 world had no running water but the
 * lake (and the story's straight «quiet stream» strip in chapter 1). Real water gathers in the low lines of the land: this
 * file finds them. The ground round the lake is sampled on a grid; a priority flood from the lake (and from low dry ground and the map edge)
 * fills every hollow just enough to drain, which gives each cell the neighbour its water runs to; counting the cells that
 * drain through each cell (flow accumulation) shows the valleys. The brooks are the strongest inflows of the lake (or,
 * when the lake has none fit, a brook that soaks away into low flat ground),
 * followed upstream (always into the donor that carries most water) until the catchment is too small to keep a brook
 * running: that is the spring. The course keeps clear of the camp, the villages and the story stream; it is smoothed,
 * sampled, and given a width that grows with the water it carries, and a fall (steep reaches = rapids, flat = calm).
 * Also: stones on the banks and in fast water, reeds in the calm reaches and at the mouth, and stepping stones where a
 * W106 footpath crosses. Deterministic per seed. Decorative: walk-through, the ground is not cut (family worlds and
 * everything built on them stay as they are).
 */
import { createHeightContext, type HeightContext } from '../terrain.ts';
import type { MapId } from '../types.ts';
import { hash01 } from './geom.ts';
import { resample, v1Paths, type P2, type V1Path, type V1Village } from './v1-paths.ts';

export const V1_BROOK = {
  /** Hydrology grid cell (m) and half-size of the square round the lake centre (m). */
  cellM: 6,
  halfM: 420,
  /** Half-side of the drawn lake square (m). */
  lakeHalfM: 106,
  /** Fill step that makes flats drain (m per cell). */
  eps: 0.002,
  /** Spring: the brook starts where fewer cells than this drain through it. */
  springCells: 140,
  /** A brook mouth must carry at least this many cells, and a brook must be at least this long (m). */
  mouthCells: 420,
  minLenM: 90,
  /** At most this many brooks, mouths at least this far apart along the shore (m). */
  max: 2,
  mouthGapM: 130,
  /** Keep-clear: camp circle (m), villages (radius + m), the story stream line (m). */
  campClearM: 30,
  villageClearM: 6,
  storyClearM: 12,
  /** Ribbon sample spacing (m). */
  sampleM: 1.5,
  /** Width (m) = a + b·sqrt(catchment m² / 10 000), clamped. */
  widthA: 0.35,
  widthB: 0.8,
  widthMin: 0.45,
  widthMax: 2.4,
  /** The mouth runs on into the lake this far below the water level (m). */
  mouthDepthM: 0.25,
  /** A brook that seeps away into low dry ground narrows over its last this many metres. */
  seepM: 22,
  /** Fall over ±4 m: rapids from this slope, calm below that one. */
  rapidSlope: 0.055,
  calmSlope: 0.02,
  /** Stones every this many metres (chance), reed clumps (chance) in calm reaches / within mouthReedM of the mouth. */
  stoneEveryM: 2.6,
  reedChance: 0.42,
  mouthReedM: 26,
  /** A stepping stone every this many metres across a path crossing. */
  stepM: 0.62,
  /** Ponds: a course cell this far below its spill level starts one (m); at most this many cells (else the water just runs). */
  pondMinM: 0.12,
  pondMinCells: 3,
  pondMaxCells: 220,
  /** …and at most this deep (m): a child can wade it. */
  pondMaxDepthM: 0.9,
  /** A world whose lake has no inflow that strong still gets its strongest one, with a smaller spring catchment. */
  fallbackMouthCells: 60,
  fallbackSpringCells: 25,
  /** Keep-clear round the family's own builds and farm plots (m): no water runs or stands on them. */
  builtClearM: 5,
} as const;

export interface BrookPoint { x: number; z: number; /** width (m) */ w: number; /** fall per metre downstream (≥ 0 = downhill) */ slope: number; /** metres from the spring */ s: number }
export interface BrookStone { x: number; z: number; r: number; /** 1 = in the water (foam round it) */ wet: number; yaw: number }
export interface BrookReed { x: number; z: number; n: number; h: number }
/** A hollow on the course the water fills before it spills on: flat water at `level` over these grid cells. */
export interface BrookPond { level: number; cell: number; cells: P2[]; x: number; z: number }
export interface BrookCrossing { x: number; z: number; /** along the path (radians, atan2(dx, dz)) */ yaw: number; pathId: string; stones: BrookStone[] }
export interface Brook {
  id: string;
  pts: BrookPoint[];
  length: number;
  spring: P2;
  mouth: P2;
  /** the brook ends seeping into low ground (no lake mouth) */
  seep: boolean;
  /** total climb of the ground along the course (m): ~0 means the water never runs uphill */
  climb: number;
  stones: BrookStone[];
  reeds: BrookReed[];
  crossings: BrookCrossing[];
  ponds: BrookPond[];
}
export interface BrookAvoid {
  /** the story stream strip (story sites.stream): centre, direction, half length */
  story?: { x: number; z: number; dx: number; dz: number; half: number } | null;
  /** the family's builds and farm plots (state.builds, state.farms) */
  built?: readonly P2[];
}

/** Min-heap of cell indices keyed by a Float64 priority (filled height). */
class Heap {
  private k: number[] = [];
  private v: number[] = [];
  get size(): number { return this.k.length; }
  push(i: number, p: number): void {
    const k = this.k, v = this.v;
    let n = k.length;
    k.push(i); v.push(p);
    while (n > 0) {
      const up = (n - 1) >> 1;
      if (v[up]! <= p) break;
      k[n] = k[up]!; v[n] = v[up]!;
      n = up;
    }
    k[n] = i; v[n] = p;
  }
  pop(): number {
    const k = this.k, v = this.v;
    const top = k[0]!;
    const li = k.pop()!, lv = v.pop()!;
    const n = k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && v[c + 1]! < v[c]!) c++;
        if (v[c]! >= lv) break;
        k[i] = k[c]!; v[i] = v[c]!;
        i = c;
      }
      k[i] = li; v[i] = lv;
    }
    return top;
  }
}

export interface Drainage {
  n: number;
  x0: number;
  z0: number;
  cell: number;
  h: Float32Array;
  filled: Float32Array;
  /** receiver cell (−1 = outlet) */
  rec: Int32Array;
  /** 1 = the drawn lake, 2 = dry ground below the lake level (a brook seeps away there), 0 = land / map edge */
  lake: Uint8Array;
  acc: Int32Array;
}

const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** The drainage of the ground round the lake: heights, filled heights, receivers and flow accumulation. */
export function drainage(c: HeightContext): Drainage {
  const cell = V1_BROOK.cellM, n = Math.round((2 * V1_BROOK.halfM) / cell) + 1;
  const x0 = c.lake.x - V1_BROOK.halfM, z0 = c.lake.z - V1_BROOK.halfM;
  const N = n * n;
  const h = new Float32Array(N), filled = new Float32Array(N), rec = new Int32Array(N).fill(-2), lake = new Uint8Array(N), acc = new Int32Array(N).fill(1);
  const heap = new Heap();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * cell, z = z0 + j * cell;
    h[k] = c.heightAt(x, z);
    // the lake is drawn over a 216 m square round its centre (render/terrain.ts createWater): lower ground elsewhere is dry
    // (2 = dry ground below the lake level: a brook seeps away into it); the map edge drains away too
    const low = h[k]! <= c.waterLevel + 0.02;
    const drawn = low && Math.abs(x - c.lake.x) < V1_BROOK.lakeHalfM && Math.abs(z - c.lake.z) < V1_BROOK.lakeHalfM;
    const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1;
    if (low || edge) {
      lake[k] = drawn ? 1 : low ? 2 : 0;
      rec[k] = -1;
      filled[k] = h[k]!;
      heap.push(k, h[k]!);
    }
  }
  const order: number[] = [];
  while (heap.size) {
    const k = heap.pop();
    order.push(k);
    const i = k % n, j = (k - i) / n;
    for (const [di, dj] of D8) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const q = jj * n + ii;
      if (rec[q] !== -2) continue;
      rec[q] = k;
      filled[q] = Math.max(h[q]!, filled[k]! + V1_BROOK.eps * (di && dj ? 1.414 : 1));
      heap.push(q, filled[q]!);
    }
  }
  for (let o = order.length - 1; o >= 0; o--) {
    const k = order[o]!, r = rec[k]!;
    if (r >= 0) acc[r]! += acc[k]!;
  }
  return { n, x0, z0, cell, h, filled, rec, lake, acc };
}

function chaikin(pts: P2[], rounds: number): P2[] {
  let p = pts;
  for (let k = 0; k < rounds; k++) {
    if (p.length < 3) return p;
    const out: P2[] = [p[0]!];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!, b = p[i + 1]!;
      out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    out.push(p[p.length - 1]!);
    p = out;
  }
  return p;
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/** Where two segments cross: the parameter along a→b and the point, or null. */
function segCross(a: P2, b: P2, c: P2, d: P2): { t: number; x: number; z: number } | null {
  const r = { x: b.x - a.x, z: b.z - a.z }, s = { x: d.x - c.x, z: d.z - c.z };
  const den = r.x * s.z - r.z * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * s.z - (c.z - a.z) * s.x) / den, u = ((c.x - a.x) * r.z - (c.z - a.z) * r.x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, x: a.x + r.x * t, z: a.z + r.z * t };
}

/** Is (x, z) somewhere a brook must not run (camp, a village, the story stream)? */
function blocked(c: HeightContext, villages: readonly V1Village[], avoid: BrookAvoid, x: number, z: number): boolean {
  if (Math.hypot(x - c.camp.x, z - c.camp.z) < V1_BROOK.campClearM) return true;
  for (const v of villages) if (Math.hypot(x - v.x, z - v.z) < v.r + V1_BROOK.villageClearM) return true;
  const s = avoid.story;
  if (s) {
    const ax = s.x - s.dx * s.half, az = s.z - s.dz * s.half, bx = s.x + s.dx * s.half, bz = s.z + s.dz * s.half;
    if (segDist(x, z, ax, az, bx, bz) < V1_BROOK.storyClearM) return true;
  }
  if (avoid.built) for (const b of avoid.built) if (Math.abs(b.x - x) < V1_BROOK.builtClearM && Math.abs(b.z - z) < V1_BROOK.builtClearM && Math.hypot(b.x - x, b.z - z) < V1_BROOK.builtClearM) return true;
  return false;
}

const cache = new Map<string, Brook[]>();

/** The brooks of a v1 world (cached per seed, lake, camp, villages, story stream and path set). */
export function v1Brooks(c: HeightContext, seed: number, villages: readonly V1Village[], avoid: BrookAvoid = {}, paths: readonly V1Path[] = []): Brook[] {
  const s = avoid.story;
  const key = `${seed}|${Math.round(c.camp.x)},${Math.round(c.camp.z)}|${Math.round(c.lake.x)},${Math.round(c.lake.z)}|${c.waterLevel.toFixed(2)}|` +
    villages.map((v) => `${v.id}:${Math.round(v.x)},${Math.round(v.z)},${Math.round(v.r)}`).join(',') +
    `|${s ? `${s.x.toFixed(1)},${s.z.toFixed(1)}` : '-'}|${(avoid.built ?? []).map((b) => `${Math.round(b.x)},${Math.round(b.z)}`).join(';')}|${paths.map((p) => `${p.id}:${p.pts.length}`).join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const D = drainage(c);
  const { n, x0, z0, cell, rec, lake, acc } = D;
  const X = (k: number): number => x0 + (k % n) * cell, Z = (k: number): number => z0 + Math.floor(k / n) * cell;
  // donors of each cell (CSR lists): the cells whose water runs into it
  const N = n * n;
  const start = new Int32Array(N + 1);
  for (let k = 0; k < N; k++) if (rec[k]! >= 0) start[rec[k]! + 1]!++;
  for (let k = 0; k < N; k++) start[k + 1]! += start[k]!;
  const fill = start.slice(0, N);
  const donors = new Int32Array(start[N]!);
  for (let k = 0; k < N; k++) if (rec[k]! >= 0) donors[fill[rec[k]!]!++] = k;
  // mouths: land cells that drain straight into the lake (or, second choice, into low dry ground), strongest first
  const mouths: number[] = [];
  for (let k = 0; k < n * n; k++) {
    const r = rec[k]!;
    if (r >= 0 && lake[r] && !lake[k] && acc[k]! >= V1_BROOK.fallbackMouthCells) mouths.push(k);
  }
  mouths.sort((a, b) => lake[rec[a]!]! - lake[rec[b]!]! || acc[b]! - acc[a]! || a - b);
  // the hollow round a filled cell: its cells, spill level, and whether it may hold a pond (small, shallow, clear)
  const hollows = new Map<number, { ok: boolean; cells: number[]; level: number }>();
  const hollow = (k0: number): { ok: boolean; cells: number[]; level: number } => {
    const hit = hollows.get(k0);
    if (hit) return hit;
    const lvl = D.filled[k0]!;
    const region: number[] = [k0];
    const seen = new Set<number>([k0]);
    let ok = true, level = lvl, low = D.h[k0]!;
    for (let r = 0; r < region.length && ok; r++) {
      const k1 = region[r]!, i1 = k1 % n, j1 = (k1 - i1) / n;
      for (const [di, dj] of D8) {
        const ii = i1 + di, jj = j1 + dj;
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const q2 = jj * n + ii;
        if (seen.has(q2)) continue;
        seen.add(q2);
        if (D.filled[q2]! - D.h[q2]! > 0.02 && Math.abs(D.filled[q2]! - lvl) < 0.3) {
          region.push(q2);
          level = Math.max(level, D.filled[q2]!);
          low = Math.min(low, D.h[q2]!);
          if (region.length > V1_BROOK.pondMaxCells || lake[q2] || blocked(c, villages, avoid, X(q2), Z(q2))) { ok = false; break; }
        }
      }
    }
    if (level - low > V1_BROOK.pondMaxDepthM) ok = false;
    const res = { ok, cells: region, level };
    for (const q2 of region) hollows.set(q2, res);
    return res;
  };
  const out: Brook[] = [];
  const used: P2[] = [];
  for (const pass of [0, 1, 2]) for (const m of mouths) {
    // pass 0: strong inflows of the lake; pass 1 (none yet): strong ones that seep away in low ground;
    // pass 2 (still none): the strongest small one, from a smaller spring
    if (pass > 0 && out.length) break;
    const seep = lake[rec[m]!] === 2;
    if (pass === 0 && (seep || acc[m]! < V1_BROOK.mouthCells)) continue;
    if (pass === 1 && acc[m]! < V1_BROOK.mouthCells) continue;
    const springCells = pass < 2 ? V1_BROOK.springCells : V1_BROOK.fallbackSpringCells;
    if (out.length >= V1_BROOK.max) break;
    const mx = X(m), mz = Z(m);
    if (used.some((u) => Math.hypot(u.x - mx, u.z - mz) < V1_BROOK.mouthGapM)) continue;
    // upstream from the mouth, always into the strongest donor, until the spring or a keep-clear zone
    // a cell the brook may run through: enough water, clear ground, and not in a hollow too big or deep to wade
    const fit = (k: number): boolean => acc[k]! >= springCells && !blocked(c, villages, avoid, X(k), Z(k)) && !(D.filled[k]! - D.h[k]! >= V1_BROOK.pondMinM && !hollow(k).ok);
    const cells: number[] = [];
    let k = fit(m) ? m : -1;
    while (k >= 0) {
      cells.push(k);
      // upstream into the strongest donor it may run through (a side valley when the main one comes out of a basin)
      let nk = -1;
      for (let d = start[k]!; d < start[k + 1]!; d++) {
        const q = donors[d]!;
        if ((nk < 0 || acc[q]! > acc[nk]!) && fit(q)) nk = q;
      }
      k = nk;
    }
    if (cells.length < 3) continue;
    cells.reverse(); // spring → mouth
    const raw: P2[] = cells.map((q) => ({ x: X(q), z: Z(q) }));
    // on into the lake until the water is mouthDepth deep (a seeping brook just ends)
    const last = raw[raw.length - 1]!, prev = raw[raw.length - 2]!;
    const dl = Math.hypot(last.x - prev.x, last.z - prev.z) || 1;
    const ux = (last.x - prev.x) / dl, uz = (last.z - prev.z) / dl;
    for (let e = 1; e <= (seep ? 0 : 8); e++) {
      const p = { x: last.x + ux * e * 2, z: last.z + uz * e * 2 };
      raw.push(p);
      if (c.heightAt(p.x, p.z) < c.waterLevel - V1_BROOK.mouthDepthM) break;
    }
    const line = resample(chaikin(raw, 3), V1_BROOK.sampleM);
    let length = 0;
    for (let i = 1; i < line.length; i++) length += Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z);
    if (length < V1_BROOK.minLenM) continue;
    // width from the catchment of the nearest drainage cell along the course, fall from the ground (±4 m)
    const accAt = (x: number, z: number): number => {
      let bestK = cells[0]!, bd = Infinity;
      for (const q of cells) {
        const d = (X(q) - x) ** 2 + (Z(q) - z) ** 2;
        if (d < bd) { bd = d; bestK = q; }
      }
      return acc[bestK]!;
    };
    const pts: BrookPoint[] = [];
    let sAcc = 0, climb = 0;
    const H = (p: P2): number => c.heightAt(p.x, p.z);
    for (let i = 0; i < line.length; i++) {
      const p = line[i]!;
      if (i) sAcc += Math.hypot(p.x - line[i - 1]!.x, p.z - line[i - 1]!.z);
      const a = line[Math.max(0, i - 3)]!, b = line[Math.min(line.length - 1, i + 3)]!;
      const run = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const slope = (H(a) - H(b)) / run;
      const A = accAt(p.x, p.z) * cell * cell;
      let w = Math.max(V1_BROOK.widthMin, Math.min(V1_BROOK.widthMax, V1_BROOK.widthA + V1_BROOK.widthB * Math.sqrt(A / 10000)));
      if (seep) w *= Math.max(0.15, Math.min(1, (length - sAcc) / V1_BROOK.seepM)); // narrows to a trickle as it soaks away
      pts.push({ x: p.x, z: p.z, w, slope, s: sAcc });
      if (i) climb += Math.max(0, H(p) - H(line[i - 1]!)); // the ground's climb (ponds cover the hollows: see pondAt)
    }
    const id = `brook${out.length + 1}`;
    const bi = out.length;
    // stones: on the banks everywhere, in the channel where the water is fast
    const stones: BrookStone[] = [];
    const reeds: BrookReed[] = [];
    let q = 0;
    for (let sm = V1_BROOK.stoneEveryM * 0.5; sm < length - 2; sm += V1_BROOK.stoneEveryM, q++) {
      const i = Math.min(pts.length - 2, Math.round(sm / V1_BROOK.sampleM));
      const p = pts[i]!, nx = pts[i + 1]!;
      if (c.heightAt(p.x, p.z) < c.waterLevel) break;
      const tl = Math.hypot(nx.x - p.x, nx.z - p.z) || 1, tx = (nx.x - p.x) / tl, tz = (nx.z - p.z) / tl;
      const r1 = hash01(seed + 301 + bi, q), r2 = hash01(q + 17, seed + 7 + bi), r3 = hash01(seed + 911, q * 3 + bi);
      const side = r1 < 0.5 ? -1 : 1;
      const fast = p.slope >= V1_BROOK.rapidSlope;
      if (fast && r2 < 0.75) {
        // in the channel: the water breaks white round it
        const off = (r3 - 0.5) * p.w * 0.7;
        stones.push({ x: p.x - tz * off, z: p.z + tx * off, r: 0.16 + 0.22 * r2, wet: 1, yaw: r1 * 6.283 });
      }
      if (r3 < 0.62) {
        const off = side * (p.w / 2 + 0.15 + 0.45 * r2);
        stones.push({ x: p.x - tz * off, z: p.z + tx * off, r: 0.12 + 0.3 * r3, wet: 0, yaw: r2 * 6.283 });
      }
      const calm = p.slope < V1_BROOK.calmSlope || length - p.s < V1_BROOK.mouthReedM;
      if (calm && r2 > 1 - V1_BROOK.reedChance) {
        const off = -side * (p.w / 2 + 0.05 + 0.35 * r1);
        reeds.push({ x: p.x - tz * off, z: p.z + tx * off, n: 5 + Math.floor(r3 * 7), h: 0.9 + 0.7 * r1 });
      }
    }
    // stepping stones where a footpath crosses the brook
    const crossings: BrookCrossing[] = [];
    for (const path of paths) {
      for (let i = 0; i < path.pts.length - 1; i++) {
        const a = path.pts[i]!, b = path.pts[i + 1]!;
        for (let j = 0; j < pts.length - 1; j++) {
          const hit2 = segCross(a, b, pts[j]!, pts[j + 1]!);
          if (!hit2) continue;
          if (crossings.some((x) => Math.hypot(x.x - hit2.x, x.z - hit2.z) < 6)) continue;
          const yaw = Math.atan2(b.x - a.x, b.z - a.z);
          const w = pts[j]!.w, sx = Math.sin(yaw), sz = Math.cos(yaw);
          const nStones = Math.max(2, Math.ceil((w + 0.5) / V1_BROOK.stepM));
          const cs: BrookStone[] = [];
          for (let e = 0; e < nStones; e++) {
            const t = (e - (nStones - 1) / 2) * V1_BROOK.stepM;
            const jit = (hash01(seed + 55 + e, i + j) - 0.5) * 0.16;
            cs.push({ x: hit2.x + sx * t - sz * jit, z: hit2.z + sz * t + sx * jit, r: 0.26 + 0.06 * hash01(e, seed + i), wet: 1, yaw: hash01(e + 9, j) * 6.283 });
          }
          crossings.push({ x: hit2.x, z: hit2.z, yaw, pathId: path.id, stones: cs });
        }
      }
    }
    // ponds: hollows on the course, filled to their spill level
    const ponds: BrookPond[] = [];
    const inPond = new Set<number>();
    for (const k0 of cells) {
      if (inPond.has(k0) || D.filled[k0]! - D.h[k0]! < V1_BROOK.pondMinM) continue;
      const r = hollow(k0);
      if (!r.ok || r.cells.length < V1_BROOK.pondMinCells) continue;
      for (const q2 of r.cells) inPond.add(q2);
      let cx = 0, cz = 0;
      for (const q2 of r.cells) { cx += X(q2); cz += Z(q2); }
      ponds.push({ level: r.level, cell, cells: r.cells.map((q2) => ({ x: X(q2), z: Z(q2) })), x: cx / r.cells.length, z: cz / r.cells.length });
    }
    out.push({ id, pts, length, spring: { x: pts[0]!.x, z: pts[0]!.z }, mouth: { x: mx, z: mz }, seep, climb, stones, reeds, crossings, ponds });
    used.push({ x: mx, z: mz });
  }
  if (cache.size >= 6) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}

/** Distance from (x, z) to the nearest brook centre line minus its half width there (≤ 0 = in the water); Infinity when none. */
export function brookDist(brooks: readonly Brook[], x: number, z: number): number {
  let d = Infinity;
  for (const b of brooks) {
    const p = b.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!, q = p[i + 1]!;
      if (Math.abs(a.x - x) > 12 && Math.abs(q.x - x) > 12) continue;
      const dd = segDist(x, z, a.x, a.z, q.x, q.z) - (a.w + q.w) / 4;
      if (dd < d) d = dd;
    }
  }
  return d;
}

/** The brooks as path-like strips for the ground's path field (their beds: bare wet earth, no plants), split by width. */
export function brookBeds(brooks: readonly Brook[]): V1Path[] {
  const out: V1Path[] = [];
  for (const b of brooks) {
    let start = 0;
    for (let i = 1; i <= b.pts.length; i++) {
      const end = i === b.pts.length || Math.abs(b.pts[i]!.w - b.pts[start]!.w) > 0.25 || i - start > 24;
      if (!end) continue;
      const seg = b.pts.slice(start, Math.min(b.pts.length, i + 1));
      if (seg.length >= 2) {
        const w = seg.reduce((s, p) => s + p.w, 0) / seg.length;
        out.push({ id: `${b.id}-bed${out.length}`, width: w + 0.15, pts: seg.map((p) => ({ x: p.x, z: p.z })), length: seg[seg.length - 1]!.s - seg[0]!.s });
      }
      start = i;
    }
  }
  return out;
}

/** The pond (if any) whose cells cover (x, z). */
export function pondAt(b: Brook, x: number, z: number): BrookPond | null {
  for (const p of b.ponds) {
    const h = p.cell / 2;
    for (const q of p.cells) if (Math.abs(q.x - x) <= h && Math.abs(q.z - z) <= h) return p;
  }
  return null;
}

/** Highest climb of the water along the course: the ground's rises outside ponds, and none under a pond's flat surface. */
export function waterRise(c: HeightContext, b: Brook): number {
  let run = 0, worst = 0, prev = NaN;
  for (const p of b.pts) {
    const pond = pondAt(b, p.x, p.z);
    const y = pond ? Math.max(pond.level, c.heightAt(p.x, p.z)) : c.heightAt(p.x, p.z);
    if (y < c.waterLevel) break; // in the lake
    if (!isNaN(prev)) {
      if (y > prev + 1e-4) run += y - prev; else run = 0;
      worst = Math.max(worst, run);
    }
    prev = pond ? pond.level : y;
  }
  return worst;
}

/** What the brooks of a world depend on (a GameState fits). */
export interface BrookWorld {
  seed: number;
  mapId: MapId;
  worldV?: 1 | 2;
  villages?: readonly { id: string; center: { x: number; z: number }; radius: number }[];
  story?: { sites?: { stream?: { x: number; z: number; dx: number; dz: number; half: number } } } | null;
  builds?: readonly { x: number; z: number }[];
  farms?: readonly { x: number; z: number }[];
}

/** The brooks of a v1 world from its state (none on v2: it has real rivers). The 3D layer and the ground bake share it. */
export function v1BrooksOf(st: BrookWorld): Brook[] {
  if (st.worldV === 2) return [];
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const built = [...(st.builds ?? []), ...(st.farms ?? [])].map((b) => ({ x: b.x, z: b.z }));
  return v1Brooks(c, st.seed, villages, { story: st.story?.sites?.stream ?? null, built }, v1Paths(c, st.seed, villages));
}

/**
 * W113 BROOK-WEATHER: the brook lives with the rain. `swell` 0..1 is the ground's wetness (the rain-puddle clock: full
 * after 90 s of rain / 40 s of storm, back to dry over 5 min): the water spreads wider, stands higher and runs faster.
 */
export const BROOK_SWELL = {
  /** At full swell: this much wider (share of the width), this much higher (m), this much faster (share of the pace). */
  widthK: 0.45,
  riseM: 0.08,
  paceK: 0.9,
  /** Ponds rise this much (m) at full swell. */
  pondRiseM: 0.1,
} as const;

/** The water's half width (m) at a brook point for a swell. */
export const swellHalf = (w: number, swell: number): number => (w / 2) * (1 + BROOK_SWELL.widthK * Math.max(0, Math.min(1, swell)));

export interface BrookWater { kind: 'brook' | 'pond'; brook: Brook; pond: BrookPond | null }

/** Is (x, z) in a brook's water (its swollen width) or in one of its ponds? Null on dry ground. */
export function brookWaterAt(brooks: readonly Brook[], x: number, z: number, swell = 0): BrookWater | null {
  for (const b of brooks) {
    for (const pd of b.ponds) {
      if (Math.abs(pd.x - x) > 70 || Math.abs(pd.z - z) > 70) continue;
      if (pondAt({ ponds: [pd] } as Brook, x, z)) return { kind: 'pond', brook: b, pond: pd };
    }
    const p = b.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!, q = p[i + 1]!;
      if ((a.x - x > 4 && q.x - x > 4) || (x - a.x > 4 && x - q.x > 4) || (a.z - z > 4 && q.z - z > 4) || (z - a.z > 4 && z - q.z > 4)) continue;
      if (segDist(x, z, a.x, a.z, q.x, q.z) <= swellHalf((a.w + q.w) / 2, swell)) return { kind: 'brook', brook: b, pond: null };
    }
  }
  return null;
}
