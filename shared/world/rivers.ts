/**
 * World v2 rivers: the authored polylines of data/world-map.json become carved channels whose water surface never rises downstream
 * and ends exactly at its outlet (the lake surface, the parent river, or the coastal pool at the sea end).
 * Rivers are shallow (wading depth, below BALANCE.swim.swimDepth), so they shape the land without becoming walls.
 */
import { smoothPolyline, polylineLength, type P2 } from './geom.ts';
import type { MapRiver } from './map-data.ts';

export interface RiverPoint {
  x: number;
  z: number;
  /** Distance from the source, metres. */
  s: number;
  /** Water surface height. Non-increasing along the river. */
  surface: number;
}

export interface River {
  id: string;
  width: number;
  /** Centre depth below the surface (metres). */
  depth: number;
  outlet: string;
  pts: RiverPoint[];
  length: number;
}

export interface RiverEnv {
  baseHeightAt: (x: number, z: number) => number;
  lake: { x: number; z: number };
  lakeRadius: number;
  waterLevel: number;
  /** Story stream crossing (computeStorySites); the 'quiet' river is bent to pass exactly through it. */
  stream?: P2;
}

export const RIVER_STEP = 6;
/** Water stays this far below the lowest bank sample. */
const FREEBOARD = 0.9;
/** Fall per metre used to ease into an outlet without a step (only over the last EASE_LEN metres). */
const EASE = 0.03;
const EASE_LEN = 60;
/** Ceiling for the surface `left` metres before an outlet at height `end`: grows with distance, so the surface never rises downstream. */
const easeCap = (end: number, left: number): number => end + left * EASE + Math.max(0, left - EASE_LEN) * 10;
/** How far the sea-end pool drops below the lake surface. */
const SEA_DROP = 1.6;

function bankMin(env: RiverEnv, p: P2, a: P2, b: P2, width: number): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  const nx = -dz / l;
  const nz = dx / l;
  const o = width / 2 + 2;
  const h = env.baseHeightAt;
  return Math.min(h(p.x, p.z), h(p.x + nx * o, p.z + nz * o), h(p.x - nx * o, p.z - nz * o));
}

/** Surface height of a built river at a point near it (by nearest centre-line sample). */
export function surfaceNear(r: River, x: number, z: number): number {
  let best = r.pts[0]!;
  let bd = Infinity;
  for (const p of r.pts) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best.surface;
}

export function buildRivers(defs: readonly MapRiver[], env: RiverEnv): River[] {
  const byId = new Map(defs.map((d) => [d.id, d]));
  const built = new Map<string, River>();
  // Rivers that drain into another river are built after their parent.
  const order = [...defs].sort((a, b) => (byId.has(a.outlet) ? 1 : 0) - (byId.has(b.outlet) ? 1 : 0));
  for (const def of order) {
    let ctrl: P2[] = def.polyline.map(([x, z]) => ({ x, z }));
    if (def.id === 'quiet' && env.stream) {
      // Bend the stream through the story crossing so the ch1 bridge spans real water.
      let bi = -1;
      let bd = 30;
      ctrl.forEach((p, i) => {
        const d = Math.hypot(p.x - env.stream!.x, p.z - env.stream!.z);
        if (d < bd && i > 0 && i < ctrl.length - 1) {
          bd = d;
          bi = i;
        }
      });
      if (bi >= 0) ctrl = ctrl.map((p, i) => (i === bi ? { x: env.stream!.x, z: env.stream!.z } : p));
    }
    const line = smoothPolyline(ctrl, RIVER_STEP);
    const fromLake = Math.hypot(line[0]!.x - env.lake.x, line[0]!.z - env.lake.z) <= env.lakeRadius + 4;
    const pts: RiverPoint[] = [];
    let s = 0;
    let ceil = Infinity;
    for (let i = 0; i < line.length; i++) {
      const p = line[i]!;
      if (i > 0) s += Math.hypot(p.x - line[i - 1]!.x, p.z - line[i - 1]!.z);
      const next = line[Math.min(line.length - 1, i + 1)]!;
      const prev = line[Math.max(0, i - 1)]!;
      ceil = Math.min(ceil, bankMin(env, p, prev, next, def.width) - FREEBOARD);
      pts.push({ x: p.x, z: p.z, s, surface: ceil });
    }
    const length = polylineLength(line);
    const parent = built.get(def.outlet);
    for (const p of pts) {
      let y = p.surface;
      if (fromLake) {
        // Leaves the lake at its surface and falls evenly to the sea pool.
        y = Math.min(y, env.waterLevel - (SEA_DROP * p.s) / Math.max(1, length));
      }
      if (def.outlet === 'lake') {
        y = Math.max(env.waterLevel, Math.min(y, easeCap(env.waterLevel, length - p.s)));
      } else if (parent) {
        const end = surfaceNear(parent, pts[pts.length - 1]!.x, pts[pts.length - 1]!.z);
        y = Math.max(end, Math.min(y, easeCap(end, length - p.s)));
      }
      p.surface = y;
    }
    built.set(def.id, { id: def.id, width: def.width, depth: def.width >= 7 ? 0.9 : 0.7, outlet: def.outlet, pts, length });
  }
  return defs.map((d) => built.get(d.id)!);
}

/** Channel profile: ground height the river allows at distance d from its centre line (min with the terrain is taken by the caller). */
export function channelHeight(r: River, surface: number, d: number): number {
  const hw = r.width / 2;
  if (d < hw) return surface - r.depth * (1 - (d / hw) ** 2);
  return surface + 0.15 + (d - hw) * 0.55;
}

/** Beyond this distance from the centre line a river no longer changes the ground. */
export const riverReach = (r: River): number => r.width / 2 + 13;

/**
 * WORLD W56 (S-5fcf810): one deep swim pool in a river — the bed only, deepened to `depth` in a round bowl of radius
 * `r` around (x, z), mid-river, well away from every road, ford, bridge, village and the lake, so no crossing ever
 * needs a swim. Banks, roads and anything built stay as they were.
 */
export interface RiverPool {
  river: string;
  x: number;
  z: number;
  r: number;
  /** Water depth at the centre, m (rivers elsewhere are 0.7–0.9 m; swimming starts at 1.3 m). */
  depth: number;
}

export const RIVER_POOL = {
  r: 7,
  depth: 1.7,
  /** Only rivers at least this wide (a pool in a narrow stream would read as a hole). */
  minWidth: 7,
  /** Clear of roads / fords / bridges, m. */
  roadClear: 40,
  /** Clear of village centres, m (plus the village radius). */
  villageClear: 40,
  /** Clear of the lake shore, m. */
  lakeClear: 60,
  /** Only the middle of the course (fractions of the length): not at a source or a mouth. */
  from: 0.2,
  to: 0.8,
} as const;

/** The pool spot: the mid-river point farthest from any road (deterministic), or null when no river qualifies. */
export function pickRiverPool(
  rivers: readonly River[],
  roads: readonly { pts: readonly { x: number; z: number }[] }[],
  villages: readonly { x: number; z: number; radius: number }[],
  lake: { x: number; z: number },
  lakeRadius: number,
): RiverPool | null {
  let best: RiverPool | null = null;
  let bestClear: number = RIVER_POOL.roadClear;
  for (const r of rivers) {
    if (r.width < RIVER_POOL.minWidth) continue;
    for (const p of r.pts) {
      if (p.s < r.length * RIVER_POOL.from || p.s > r.length * RIVER_POOL.to) continue;
      if (Math.hypot(p.x - lake.x, p.z - lake.z) < lakeRadius + RIVER_POOL.lakeClear) continue;
      if (villages.some((v) => Math.hypot(p.x - v.x, p.z - v.z) < v.radius + RIVER_POOL.villageClear)) continue;
      let clear = Infinity;
      for (const rd of roads) for (const q of rd.pts) clear = Math.min(clear, Math.hypot(p.x - q.x, p.z - q.z));
      if (clear > bestClear) {
        bestClear = clear;
        best = { river: r.id, x: p.x, z: p.z, r: RIVER_POOL.r, depth: RIVER_POOL.depth };
      }
    }
  }
  return best;
}

/** Extra depth the pool adds at distance `dp` from its centre and `d` from the river centre line (0 outside). */
export function poolExtra(pool: RiverPool, river: River, dp: number, d: number): number {
  const hw = river.width / 2;
  if (dp >= pool.r || d >= hw) return 0;
  return (pool.depth - river.depth) * (1 - (dp / pool.r) ** 2) * (1 - (d / hw) ** 2);
}
