/**
 * T-36 W4 — navigation on world v2: A* on a coarse nav grid (4 m cells over the play square).
 *
 * Cost of a cell: roads are cheap (so routes follow trails), slopes add cost and cliffs block, deep water and fords
 * block (a planned route never asks a child to wade or swim) unless a bridge deck is there. Shallow edges are fine.
 * Cells are evaluated lazily and cached in typed arrays per height context, so a short tap-to-walk only pays for the
 * cells A* looks at. Deterministic (no RNG, no clocks): server and phone plan the same route.
 *
 * `findPath` returns `{ ok: true, points }` or an explicit `{ ok: false, reason, partial }` (partial = the route to the
 * reachable cell closest to the goal, so a walker can still go as far as the ground allows).
 */
import type { HeightContext } from '../terrain.ts';
import { WORLD2_PLAY_HALF } from './model.ts';
import { bridgeDeckAt } from './water.ts';

export const NAV_CELL = 4;
const N = Math.ceil((WORLD2_PLAY_HALF * 2) / NAV_CELL);
const ORIGIN = -WORLD2_PLAY_HALF;
/** Rise over run between neighbouring cells that blocks a cell (≈ 45°). */
export const NAV_MAX_SLOPE = 1.0;
/** Cost factor of a road cell (off-road ground is 1). */
export const NAV_ROAD_COST = 0.45;
/** Extra margin (m) around a bridge deck that still counts as the bridge on the coarse grid. */
const BRIDGE_PAD = 2.5;
/** Planning blocks water deeper than this (below SHALLOW_MAX, so lines between cell centres keep a margin). */
export const NAV_PLAN_DEPTH = 0.2;

export interface P2 {
  x: number;
  z: number;
}
export type PathFail = 'start_blocked' | 'goal_blocked' | 'no_route' | 'budget';
export type PathOutcome = { ok: true; points: P2[]; length: number } | { ok: false; reason: PathFail; partial: P2[] };
export interface PathOpts {
  /** Search box margin around start and goal (m); default: whole map. */
  margin?: number;
  /** Max expanded cells; default 250k (the whole grid). */
  maxExpand?: number;
}

interface NavGrid {
  c: HeightContext;
  /** Ground height at cell centres (NaN = not sampled yet). */
  h: Float32Array;
  /** Terrain cost factor (NaN = not evaluated, Infinity = blocked). */
  cost: Float32Array;
  /** 1 = water cell admitted only because a bridge deck is there (shortcut lines must not pass through it). */
  wet: Uint8Array;
  /** A* scratch (reused; `stamp` marks which entries belong to the current search). */
  g: Float32Array;
  from: Int32Array;
  stamp: Uint32Array;
  closed: Uint32Array;
  heap: Int32Array;
  heapF: Float32Array;
  run: number;
}

const grids = new WeakMap<HeightContext, NavGrid>();

function gridOf(c: HeightContext): NavGrid {
  let g = grids.get(c);
  if (!g) {
    const n = N * N;
    g = {
      c,
      h: new Float32Array(n).fill(NaN),
      cost: new Float32Array(n).fill(NaN),
      wet: new Uint8Array(n),
      g: new Float32Array(n),
      from: new Int32Array(n),
      stamp: new Uint32Array(n),
      closed: new Uint32Array(n),
      heap: new Int32Array(n * 2),
      heapF: new Float32Array(n * 2),
      run: 0,
    };
    grids.set(c, g);
  }
  return g;
}

const cx = (i: number) => ORIGIN + ((i % N) + 0.5) * NAV_CELL;
const cz = (i: number) => ORIGIN + (Math.floor(i / N) + 0.5) * NAV_CELL;
const cellOf = (x: number, z: number) => {
  const ix = Math.min(N - 1, Math.max(0, Math.floor((x - ORIGIN) / NAV_CELL)));
  const iz = Math.min(N - 1, Math.max(0, Math.floor((z - ORIGIN) / NAV_CELL)));
  return iz * N + ix;
};

function heightOf(g: NavGrid, i: number): number {
  let h = g.h[i]!;
  if (Number.isNaN(h)) {
    h = g.c.heightAt(cx(i), cz(i));
    g.h[i] = h;
  }
  return h;
}

/**
 * WE10b: forget the cached heights and costs of every cell overlapping the rectangle (grown by one cell, because a
 * cell's cost reads its 4 neighbours' heights). Use after the context's heightAt changed there (earthworks). Cells are
 * re-evaluated lazily on the next search, so the result equals a fresh grid. Returns the number of cells reset.
 */
export function navInvalidateRect(c: HeightContext, x0: number, z0: number, x1: number, z1: number): number {
  const g = grids.get(c);
  if (!g) return 0;
  const a = cellOf(Math.min(x0, x1) - NAV_CELL, Math.min(z0, z1) - NAV_CELL);
  const b = cellOf(Math.max(x0, x1) + NAV_CELL, Math.max(z0, z1) + NAV_CELL);
  let n = 0;
  for (let iz = Math.floor(a / N); iz <= Math.floor(b / N); iz++)
    for (let ix = a % N; ix <= b % N; ix++) {
      const i = iz * N + ix;
      g.h[i] = NaN;
      g.cost[i] = NaN;
      g.wet[i] = 0;
      n++;
    }
  return n;
}

/** Inside a bridge deck rectangle grown by `pad` (coarse cells rarely hit a narrow deck exactly). */
export function nearBridge(c: HeightContext, x: number, z: number, pad = BRIDGE_PAD): boolean {
  const w = c.world2;
  if (!w) return false;
  for (const b of w.bridges) {
    const dx = x - b.x;
    const dz = z - b.z;
    if (dx * dx + dz * dz > (b.length / 2 + b.width + pad) ** 2) continue;
    const along = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw);
    const across = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw);
    if (Math.abs(along) <= b.length / 2 + pad && Math.abs(across) <= b.width / 2 + pad) return true;
  }
  return false;
}

/** The point moved onto the centre line of a bridge whose padded deck contains it (else unchanged). */
function onBridgeAxis(c: HeightContext, x: number, z: number): P2 {
  const w = c.world2;
  if (w)
    for (const b of w.bridges) {
      const dx = x - b.x;
      const dz = z - b.z;
      const along = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw);
      const across = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw);
      if (Math.abs(along) <= b.length / 2 + BRIDGE_PAD && Math.abs(across) <= b.width / 2 + BRIDGE_PAD)
        return { x: b.x + Math.sin(b.yaw) * along, z: b.z + Math.cos(b.yaw) * along };
    }
  return { x, z };
}

/** River water deeper than shallow at an exact point, not on a bridge deck (cheap: no heightAt). */
function riverWet(c: HeightContext, x: number, z: number): boolean {
  const rv = c.world2?.riverAt(x, z);
  return !!rv && rv.depth > NAV_PLAN_DEPTH && !bridgeDeckAt(c, x, z);
}

/** Water depth at a point for planning (lake or river, whichever is deeper); the ground height is passed in. */
function planDepth(c: HeightContext, x: number, z: number, ground: number): number {
  let depth = 0;
  if (Math.hypot(x - c.lake.x, z - c.lake.z) < c.lakeRadius) depth = c.waterLevel - ground;
  // rivers can be narrower than a cell: sample the centre, corners and edge midpoints (riverAt is cheap)
  const w = c.world2;
  if (w) {
    const r = NAV_CELL * 0.5;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const rv = w.riverAt(x + a * r, z + b * r);
        if (rv && rv.depth > depth) depth = rv.depth;
      }
  }
  return depth;
}

function costOf(g: NavGrid, i: number): number {
  let k = g.cost[i]!;
  if (!Number.isNaN(k)) return k;
  const c = g.c;
  const x = cx(i);
  const z = cz(i);
  const h = heightOf(g, i);
  const ix = i % N;
  const iz = Math.floor(i / N);
  const deep = planDepth(c, x, z, h) > NAV_PLAN_DEPTH;
  if (deep && !nearBridge(c, x, z)) k = Infinity;
  else {
    if (deep) g.wet[i] = 1;
    const bridge = nearBridge(c, x, z, 0.5);
    // steepest rise to a 4-neighbour (bridges are flat decks over a carved riverbed: skip the slope there)
    let slope = 0;
    if (!bridge) {
      if (ix > 0) slope = Math.max(slope, Math.abs(heightOf(g, i - 1) - h));
      if (ix < N - 1) slope = Math.max(slope, Math.abs(heightOf(g, i + 1) - h));
      if (iz > 0) slope = Math.max(slope, Math.abs(heightOf(g, i - N) - h));
      if (iz < N - 1) slope = Math.max(slope, Math.abs(heightOf(g, i + N) - h));
      slope /= NAV_CELL;
    }
    if (slope > NAV_MAX_SLOPE) k = Infinity;
    else {
      const rd = c.world2?.roadAt(x, z);
      const onRoad = bridge || (rd != null && rd.w > 0.3);
      k = (onRoad ? NAV_ROAD_COST : 1) * (1 + slope * 3);
    }
  }
  g.cost[i] = k;
  return k;
}

/** True when the nav grid lets a walker stand at (x, z). */
export function navPassable(c: HeightContext, x: number, z: number): boolean {
  return Number.isFinite(costOf(gridOf(c), cellOf(x, z)));
}

/** Nearest passable cell within `rings` rings of cell `i` (deterministic ring order), or -1. */
function snap(g: NavGrid, i: number, rings: number): number {
  if (Number.isFinite(costOf(g, i))) return i;
  const ix = i % N;
  const iz = Math.floor(i / N);
  for (let r = 1; r <= rings; r++) {
    let best = -1;
    let bestD = Infinity;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = ix + dx;
        const z = iz + dz;
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const j = z * N + x;
        const d = dx * dx + dz * dz;
        if (d < bestD && Number.isFinite(costOf(g, j))) {
          bestD = d;
          best = j;
        }
      }
    if (best >= 0) return best;
  }
  return -1;
}

function heapPush(g: NavGrid, size: number, i: number, f: number): number {
  if (size >= g.heap.length) return size; // lazy-deletion duplicates: never seen in practice, guarded anyway
  let k = size;
  g.heap[k] = i;
  g.heapF[k] = f;
  while (k > 0) {
    const p = (k - 1) >> 1;
    if (g.heapF[p]! <= f) break;
    g.heap[k] = g.heap[p]!;
    g.heapF[k] = g.heapF[p]!;
    k = p;
  }
  g.heap[k] = i;
  g.heapF[k] = f;
  return size + 1;
}
function heapPop(g: NavGrid, size: number): number {
  const top = g.heap[0]!;
  const last = g.heap[size - 1]!;
  const lf = g.heapF[size - 1]!;
  const n = size - 1;
  let k = 0;
  for (;;) {
    let ch = 2 * k + 1;
    if (ch >= n) break;
    if (ch + 1 < n && g.heapF[ch + 1]! < g.heapF[ch]!) ch++;
    if (g.heapF[ch]! >= lf) break;
    g.heap[k] = g.heap[ch]!;
    g.heapF[k] = g.heapF[ch]!;
    k = ch;
  }
  g.heap[k] = last;
  g.heapF[k] = lf;
  return top;
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
const STEP = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
/** Heuristic weight: a bit above the road cost keeps long searches fast while routes still bend to roads. */
const H_W = 0.6;

/** Straight segment a→b stays on passable cells and never leaves road-cost ground when both ends are on a road. */
function clearLine(g: NavGrid, a: number, b: number): boolean {
  // validate the line between the waypoints the walker will really use (bridge cells sit on the bridge axis)
  const pa = onBridgeAxis(g.c, cx(a), cz(a));
  const pb = onBridgeAxis(g.c, cx(b), cz(b));
  const ax = pa.x;
  const az = pa.z;
  const bx = pb.x;
  const bz = pb.z;
  const roadEnds = costOf(g, a) <= NAV_ROAD_COST * 1.5 && costOf(g, b) <= NAV_ROAD_COST * 1.5;
  const lim = Math.max(costOf(g, a), costOf(g, b)) * 1.25;
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (NAV_CELL * 0.5));
  for (let s = 1; s < n; s++) {
    const x = ax + ((bx - ax) * s) / n;
    const z = az + ((bz - az) * s) / n;
    const j = cellOf(x, z);
    const k = costOf(g, j);
    if (!Number.isFinite(k) || g.wet[j] === 1 || riverWet(g.c, x, z)) return false;
    if (roadEnds ? k > NAV_ROAD_COST * 1.5 : k > lim) return false;
  }
  return true;
}

function trace(g: NavGrid, end: number, start: number, from: P2, to: P2 | null): P2[] {
  const cells: number[] = [];
  for (let i = end; ; i = g.from[i]!) {
    cells.push(i);
    if (i === start) break;
  }
  cells.reverse();
  // string pulling: keep a cell only when the line from the last kept one to the next would cross bad ground
  const kept: number[] = [cells[0]!];
  for (let k = 1; k < cells.length - 1; k++) if (!clearLine(g, kept[kept.length - 1]!, cells[k + 1]!)) kept.push(cells[k]!);
  if (cells.length > 1) kept.push(cells[cells.length - 1]!);
  const pts: P2[] = [{ x: from.x, z: from.z }];
  for (let k = 1; k < kept.length; k++) pts.push(onBridgeAxis(g.c, cx(kept[k]!), cz(kept[k]!)));
  if (to) {
    if (pts.length > 1) pts[pts.length - 1] = { x: to.x, z: to.z };
    else pts.push({ x: to.x, z: to.z });
  }
  return pts;
}

/** Route from `from` to `to` on the v2 nav grid. */
export function findPath(c: HeightContext, from: P2, to: P2, opts: PathOpts = {}): PathOutcome {
  const g = gridOf(c);
  const s0 = snap(g, cellOf(from.x, from.z), 3);
  if (s0 < 0) return { ok: false, reason: 'start_blocked', partial: [] };
  const goalRaw = cellOf(to.x, to.z);
  const t0 = snap(g, goalRaw, 3);
  if (t0 < 0) return { ok: false, reason: 'goal_blocked', partial: [] };
  // exact goal when its own cell is open, else the centre of the snapped cell
  const goalPt: P2 = t0 === goalRaw ? { x: to.x, z: to.z } : { x: cx(t0), z: cz(t0) };
  if (s0 === t0) return { ok: true, points: [{ x: from.x, z: from.z }, goalPt], length: Math.hypot(goalPt.x - from.x, goalPt.z - from.z) };

  const m = opts.margin;
  const minX = m == null ? 0 : Math.max(0, Math.floor((Math.min(from.x, to.x) - m - ORIGIN) / NAV_CELL));
  const maxX = m == null ? N - 1 : Math.min(N - 1, Math.floor((Math.max(from.x, to.x) + m - ORIGIN) / NAV_CELL));
  const minZ = m == null ? 0 : Math.max(0, Math.floor((Math.min(from.z, to.z) - m - ORIGIN) / NAV_CELL));
  const maxZ = m == null ? N - 1 : Math.min(N - 1, Math.floor((Math.max(from.z, to.z) + m - ORIGIN) / NAV_CELL));
  const maxExpand = opts.maxExpand ?? N * N;

  const run = ++g.run;
  const tx = t0 % N;
  const tz = Math.floor(t0 / N);
  const hOf = (i: number) => {
    const dx = Math.abs((i % N) - tx);
    const dz = Math.abs(Math.floor(i / N) - tz);
    return (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)) * NAV_CELL * H_W;
  };
  g.stamp[s0] = run;
  g.g[s0] = 0;
  g.from[s0] = s0;
  let size = heapPush(g, 0, s0, hOf(s0));
  let best = s0;
  let bestH = hOf(s0);
  let expanded = 0;
  let reason: PathFail = 'no_route';
  while (size > 0) {
    const i = heapPop(g, size);
    size--;
    if (g.closed[i] === run) continue;
    g.closed[i] = run;
    if (i === t0) {
      const points = trace(g, t0, s0, from, goalPt);
      let length = 0;
      for (let k = 1; k < points.length; k++) length += Math.hypot(points[k]!.x - points[k - 1]!.x, points[k]!.z - points[k - 1]!.z);
      return { ok: true, points, length };
    }
    const hi = hOf(i);
    if (hi < bestH) {
      bestH = hi;
      best = i;
    }
    if (++expanded > maxExpand) {
      reason = 'budget';
      break;
    }
    const ix = i % N;
    const iz = Math.floor(i / N);
    const ki = costOf(g, i);
    for (let d = 0; d < 8; d++) {
      const x = ix + DX[d]!;
      const z = iz + DZ[d]!;
      if (x < minX || z < minZ || x > maxX || z > maxZ) continue;
      const j = z * N + x;
      if (g.closed[j] === run) continue;
      const kj = costOf(g, j);
      if (!Number.isFinite(kj)) continue;
      // no diagonal corner cutting past a blocked cell
      if (d >= 4 && (!Number.isFinite(costOf(g, iz * N + x)) || !Number.isFinite(costOf(g, z * N + ix)))) continue;
      const ng = g.g[i]! + STEP[d]! * NAV_CELL * (ki + kj) * 0.5;
      if (g.stamp[j] === run && ng >= g.g[j]!) continue;
      g.stamp[j] = run;
      g.g[j] = ng;
      g.from[j] = i;
      size = heapPush(g, size, j, ng + hOf(j));
    }
  }
  return { ok: false, reason, partial: best === s0 ? [] : trace(g, best, s0, from, null) };
}

/** Length of a polyline. */
export function pathLength(pts: readonly P2[]): number {
  let l = 0;
  for (let k = 1; k < pts.length; k++) l += Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.z - pts[k - 1]!.z);
  return l;
}

/**
 * T-36 W4c — route for the map's goal line: a local A* leg to the nearest trail node, the trail graph between nodes
 * (story gates closed first, then open), and a local leg to the goal. Short trips are a plain A*. Cheap enough for a
 * UI refresh (the trail graph is tiny; the legs are bounded). Null when there is no world v2.
 */
export function trailRoute(c: HeightContext, from: P2, to: P2): P2[] | null {
  const w = c.world2;
  if (!w) return null;
  const leg = (a: P2, b: P2): P2[] => {
    const r = findPath(c, a, b, { margin: 60, maxExpand: 20000 });
    if (r.ok === true) return r.points;
    return r.ok === false && r.partial.length > 1 ? [...r.partial, { x: b.x, z: b.z }] : [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
  };
  const na = w.nearestNode(from.x, from.z);
  const nb = w.nearestNode(to.x, to.z);
  if (na.id === nb.id || Math.hypot(to.x - from.x, to.z - from.z) < 120) return leg(from, to);
  const mid = w.path(na.id, nb.id, { openGates: false }) ?? w.path(na.id, nb.id, { openGates: true });
  if (!mid || mid.points.length < 2) return leg(from, to);
  const head = leg(from, { x: na.x, z: na.z });
  const tail = leg({ x: nb.x, z: nb.z }, to);
  return [...head, ...mid.points.slice(1).map((p) => ({ x: p.x, z: p.z })), ...tail.slice(1)];
}

/**
 * WQ4 A1 — on-foot reach: flood fill over the nav grid from the start points (8-neighbour, the same passable cells the
 * walkers use; `links` join two points as one step, e.g. the ferry's two piers). Returns a test for "can a walker get
 * to (x, z)" with the same 3-cell snap findPath allows at a goal. Costly on a full grid (tests and audits, not ticks).
 */
export function navReach(c: HeightContext, starts: P2[], links: [P2, P2][] = []): { reached(x: number, z: number): boolean; cells: number } {
  const g = gridOf(c);
  const seen = new Uint8Array(N * N);
  const q = new Int32Array(N * N);
  let head = 0;
  let tail = 0;
  const push = (i: number) => {
    if (i < 0 || seen[i] || !Number.isFinite(costOf(g, i))) return;
    seen[i] = 1;
    q[tail++] = i;
  };
  const linkCells = links.map(([a, b]) => [snap(g, cellOf(a.x, a.z), 3), snap(g, cellOf(b.x, b.z), 3)] as const);
  for (const s of starts) push(snap(g, cellOf(s.x, s.z), 3));
  const drain = () => {
    while (head < tail) {
      const i = q[head++]!;
      const ix = i % N;
      const iz = Math.floor(i / N);
      for (let d = 0; d < 8; d++) {
        const x = ix + DX[d]!;
        const z = iz + DZ[d]!;
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        if (d >= 4 && (!Number.isFinite(costOf(g, iz * N + x)) || !Number.isFinite(costOf(g, z * N + ix)))) continue; // no corner cutting
        push(z * N + x);
      }
    }
  };
  drain();
  for (let changed = true; changed; ) {
    changed = false;
    for (const [a, b] of linkCells) {
      if (a >= 0 && b >= 0 && seen[a] !== seen[b]) {
        push(seen[a] ? b : a);
        changed = true;
      }
    }
    drain();
  }
  return {
    cells: tail,
    reached(x: number, z: number) {
      const i = snap(g, cellOf(x, z), 3);
      if (i >= 0 && seen[i]) return true;
      // the goal's own cell may be blocked (a steep spot): any reached cell within 3 rings counts, as for findPath
      const ix = i >= 0 ? i % N : Math.floor((x - ORIGIN) / NAV_CELL);
      const iz = i >= 0 ? Math.floor(i / N) : Math.floor((z - ORIGIN) / NAV_CELL);
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const xx = ix + dx, zz = iz + dz;
        if (xx >= 0 && zz >= 0 && xx < N && zz < N && seen[zz * N + xx]) return true;
      }
      return false;
    },
  };
}
