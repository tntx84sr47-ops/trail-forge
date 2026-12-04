/**
 * World v2 roads: every edge of the authored trail graph becomes a gently winding road with its own smoothed height profile.
 * The terrain is flattened across the road (cut and fill), so the cross slope disappears and the long slope is limited.
 */
import { hash01, polylineLength, segDist, segIntersect, type P2 } from './geom.ts';
import type { MapEdge, MapNode, Surface } from './map-data.ts';
import type { River } from './rivers.ts';

export interface RoadPoint {
  x: number;
  z: number;
  y: number;
  /** Distance from the road start, metres. */
  s: number;
  /** Width of the blend band beyond the core here: wider where the road cuts or fills more. */
  band: number;
}

export interface Road {
  id: string;
  a: string;
  b: string;
  surface: Surface;
  gate?: string;
  /** Half width of the fully flattened core (metres). */
  halfWidth: number;
  pts: RoadPoint[];
  length: number;
}

export interface Bridge {
  road: string;
  river: string;
  x: number;
  z: number;
  /** Deck height (= the road height at the crossing). */
  y: number;
  /** Yaw of the road direction (atan2(dx, dz)). */
  yaw: number;
  length: number;
  width: number;
  surface: Surface;
}

export interface RoadEnv {
  seed: number;
  baseHeightAt: (x: number, z: number) => number;
  lake: { x: number; z: number };
  lakeRadius: number;
  rivers: readonly River[];
}

export const ROAD_STEP = 8;
/** Blend band outside the flattened core where the road eases back into the terrain. */
export const ROAD_BAND = 3.5;
/** Steepest allowed long grade (rise / run) of a road; stone steps may climb steeper. */
export const MAX_GRADE = 0.42;
export const MAX_GRADE_STEPS = 0.6;
export const maxGrade = (s: Surface): number => (s === 'stone_steps' ? MAX_GRADE_STEPS : MAX_GRADE);
/** Roads keep at least this far from the lake shore circle. */
const LAKE_CLEAR = 10;

const HALF_WIDTH: Record<Surface, number> = {
  packed_earth: 1.7,
  gravel: 2.0,
  stone: 1.9,
  stone_steps: 1.5,
  roots: 1.3,
  grass: 1.3,
  bridge: 2.0,
  bridge_or_ferry: 1.7,
  boardwalk: 1.8,
  karst: 1.6,
  sand: 1.8,
};

/** Story-gated crossings keep the water: the road is not filled across the river (the ch1 bridge spans it). */
export const keepsWater = (s: Surface): boolean => s === 'bridge_or_ferry';

function meander(seed: number, idx: number, a: P2, b: P2, surface: Surface, env: RoadEnv): P2[] {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.ceil(L / ROAD_STEP));
  const straight = surface === 'bridge' || surface === 'boardwalk' || surface === 'bridge_or_ferry' || L < 45;
  const u = hash01(seed, idx * 7 + 1);
  // Steep edges become serpentines: more, wider bends make the road longer and its grade gentler.
  let climb = 0;
  for (let k = 1; k <= 16; k++) {
    const t0 = (k - 1) / 16;
    const t1 = k / 16;
    climb += Math.abs(env.baseHeightAt(a.x + (b.x - a.x) * t1, a.z + (b.z - a.z) * t1) - env.baseHeightAt(a.x + (b.x - a.x) * t0, a.z + (b.z - a.z) * t0));
  }
  const steep = !straight && climb / Math.max(1, L) > 0.18;
  const amp = straight ? 0 : steep ? Math.min(18, L * 0.13) : Math.min(17, L * 0.075) * (0.75 + 0.5 * u);
  const waves = steep ? Math.max(2, Math.round(L / 38)) : Math.max(1, Math.round(L / 105));
  const sign = hash01(seed, idx * 7 + 2) < 0.5 ? -1 : 1;
  const nx = -(b.z - a.z) / (L || 1);
  const nz = (b.x - a.x) / (L || 1);
  const pts: P2[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const off = sign * amp * (Math.sin(waves * Math.PI * t) * 0.85 + Math.sin(2 * waves * Math.PI * t + u * 6) * 0.15 * Math.sin(Math.PI * t));
    let x = a.x + (b.x - a.x) * t + nx * off;
    let z = a.z + (b.z - a.z) * t + nz * off;
    const dl = Math.hypot(x - env.lake.x, z - env.lake.z);
    if (dl < env.lakeRadius + LAKE_CLEAR && dl > 1e-6) {
      const k2 = (env.lakeRadius + LAKE_CLEAR) / dl;
      x = env.lake.x + (x - env.lake.x) * k2;
      z = env.lake.z + (z - env.lake.z) * k2;
    }
    pts.push({ x, z });
  }
  return pts;
}

/** Moving average with pinned ends. */
/** Limit |dy/ds| to `g` with pinned ends (forward/backward relaxation; converges when the end-to-end grade allows it). */
function clampGrade(ys: number[], ss: number[], g: number): number[] {
  const y = ys.slice();
  const n = y.length;
  for (let pass = 0; pass < 80; pass++) {
    let moved = 0;
    for (let i = 1; i < n - 1; i++) {
      const ds = ss[i]! - ss[i - 1]!;
      const v = Math.max(y[i - 1]! - g * ds, Math.min(y[i - 1]! + g * ds, y[i]!));
      moved += Math.abs(v - y[i]!);
      y[i] = v;
    }
    for (let i = n - 2; i > 0; i--) {
      const ds = ss[i + 1]! - ss[i]!;
      const v = Math.max(y[i + 1]! - g * ds, Math.min(y[i + 1]! + g * ds, y[i]!));
      moved += Math.abs(v - y[i]!);
      y[i] = v;
    }
    if (moved < 1e-6) break;
  }
  return y;
}

function smoothProfile(ys: number[], radius: number, passes: number): number[] {
  let cur = ys.slice();
  for (let p = 0; p < passes; p++) {
    const next = cur.slice();
    for (let i = 1; i < cur.length - 1; i++) {
      let sum = 0;
      let w = 0;
      for (let j = Math.max(0, i - radius); j <= Math.min(cur.length - 1, i + radius); j++) {
        sum += cur[j]!;
        w++;
      }
      next[i] = sum / w;
    }
    cur = next;
  }
  return cur;
}

export function buildRoads(nodes: ReadonlyMap<string, MapNode>, edges: readonly MapEdge[], env: RoadEnv): { roads: Road[]; bridges: Bridge[] } {
  const nodeY = new Map<string, number>();
  for (const [id, n] of nodes) nodeY.set(id, env.baseHeightAt(n.x, n.z));
  const roads: Road[] = [];
  const bridges: Bridge[] = [];
  edges.forEach((e, idx) => {
    const a = nodes.get(e.a)!;
    const b = nodes.get(e.b)!;
    const line = meander(env.seed, idx, a, b, e.surface, env);
    const raw = line.map((p) => env.baseHeightAt(p.x, p.z));
    raw[0] = nodeY.get(e.a)!;
    raw[raw.length - 1] = nodeY.get(e.b)!;
    const ss: number[] = [0];
    for (let i = 1; i < line.length; i++) ss.push(ss[i - 1]! + Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z));
    const ys = smoothProfile(clampGrade(smoothProfile(raw, 3, 3), ss, maxGrade(e.surface) * 0.97), 1, 1);
    const pts: RoadPoint[] = line.map((p, i) => ({ x: p.x, z: p.z, y: ys[i]!, s: ss[i]!, band: ROAD_BAND + Math.min(8, Math.abs(ys[i]! - raw[i]!)) }));
    const road: Road = { id: `${e.a}~${e.b}`, a: e.a, b: e.b, surface: e.surface, gate: e.gate, halfWidth: HALF_WIDTH[e.surface] ?? 1.6, pts, length: polylineLength(line) };
    // Crossings: the deck stays clear of the water; fill crossings become plank bridges in the client.
    for (const r of env.rivers) {
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1]!;
        const q = pts[i]!;
        for (let j = 1; j < r.pts.length; j++) {
          const c = r.pts[j - 1]!;
          const d = r.pts[j]!;
          const t = segIntersect(p.x, p.z, q.x, q.z, c.x, c.z, d.x, d.z);
          if (t < 0) continue;
          const x = p.x + (q.x - p.x) * t;
          const z = p.z + (q.z - p.z) * t;
          const surf = c.surface + (d.surface - c.surface) * segDist(x, z, c.x, c.z, d.x, d.z).t;
          const deck = surf + 0.6;
          if (!keepsWater(e.surface)) {
            // lift the profile around the crossing so the deck never dips into the water
            for (const rp of pts) {
              const dd = Math.hypot(rp.x - x, rp.z - z);
              const need = deck - Math.max(0, dd - r.width / 2 - 2) * 0.25;
              if (rp.y < need) rp.y = need;
            }
          }
          bridges.push({ road: road.id, river: r.id, x, z, y: deck, yaw: Math.atan2(q.x - p.x, q.z - p.z), length: r.width + 4, width: road.halfWidth * 2 + 0.6, surface: e.surface, seg: i, t } as Bridge & { seg: number; t: number });
        }
      }
    }
    // Deck height = the final road profile at the crossing (after every lift); story crossings stay at deck = water + 0.6.
    for (const b of bridges as (Bridge & { seg?: number; t?: number })[]) {
      if (b.road !== road.id || b.seg === undefined) continue;
      const p = pts[b.seg - 1]!;
      const q = pts[b.seg]!;
      if (!keepsWater(e.surface)) b.y = p.y + (q.y - p.y) * b.t!;
      delete b.seg;
      delete b.t;
    }
    roads.push(road);
  });
  return { roads, bridges };
}
