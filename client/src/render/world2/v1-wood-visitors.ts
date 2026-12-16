/**
 * WORLD W138 V1-WOOD-VISITORS — now and then a villager walks out to an old giant (pure, no three). On the family (v1)
 * world each named wood has a trail to its giant (W131 v1Hearts, W134 v1WoodTrails); this gives each trail a visitor
 * from the nearest village by the ways a walker would take (the footpaths, then the trail, or the trail it branches off),
 * who walks in, stands under the giant a while facing it, walks home and stays in the village a while (hidden there:
 * the village folk are many, the walker is not missed).
 *
 * The plans have the W107 wayfarer shape (shared/world/travellers.ts TravellerPlan, the same clock: travellerAt), so the
 * wayfarer view draws them (travellers-mesh.ts); ids `wv:<wood id>`. Client-side only: the trails exist only where the
 * trees are drawn. No gameplay effect. ?woodvisitors=0 off.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1Paths, type P2 } from '@shared/world/v1-paths.ts';
import type { TravellerPlan } from '@shared/world/travellers.ts';
import { v1Hearts, v1WoodTrails } from './v1-woodland.ts';

export const V1_VISITORS = {
  /** at most this many visitors (one per trail, nearest woods first) */
  max: 4,
  /** an unhurried stroll (m/s) */
  speed: 1.0,
  /** standing under the giant (s) */
  lingerS: 45,
  /** at home in the village between visits (s) */
  homeS: 150,
  /** two ways meet where their points are this close (m) */
  joinM: 2.5,
} as const;

type Seg = TravellerPlan['segs'][number];

export function v1WoodVisitorsOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]woodvisitors=0/.test(location.search));
}

/** A stable 0..1 from a string (the plan's clock phase and look). */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * The way home from `from` (a trail's giant end): over every footpath and trail as one graph (each polyline's own steps,
 * plus a link wherever two lines come within joinM), the shortest walk to a point inside a village. Returns the points
 * from the village to `from` and the village id, or null when no village is reachable.
 */
export function wayFromVillage(lines: readonly (readonly P2[])[], villages: readonly { id: string; x: number; z: number; r: number }[], from: P2): { pts: P2[]; village: string } | null {
  const pts: P2[] = [];
  const adj: [number, number][][] = [];
  for (const l of lines) {
    const base = pts.length;
    l.forEach((p, i) => {
      pts.push(p);
      adj.push([]);
      if (i) {
        const d = Math.hypot(p.x - l[i - 1]!.x, p.z - l[i - 1]!.z);
        adj[base + i]!.push([base + i - 1, d]);
        adj[base + i - 1]!.push([base + i, d]);
      }
    });
  }
  // links between lines (a grid of 8 m cells keeps it near-linear)
  const cell = 8, grid = new Map<string, number[]>();
  pts.forEach((p, i) => {
    const k = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(i);
  });
  pts.forEach((p, i) => {
    const cx = Math.floor(p.x / cell), cz = Math.floor(p.z / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const j of grid.get(`${cx + dx},${cz + dz}`) ?? []) {
      if (j <= i) continue;
      const d = Math.hypot(pts[j]!.x - p.x, pts[j]!.z - p.z);
      if (d < V1_VISITORS.joinM) { adj[i]!.push([j, d]); adj[j]!.push([i, d]); }
    }
  });
  let start = -1, sd = Infinity;
  pts.forEach((p, i) => { const d = Math.hypot(p.x - from.x, p.z - from.z); if (d < sd) { sd = d; start = i; } });
  if (start < 0) return null;
  const home = (p: P2) => villages.find((v) => Math.hypot(p.x - v.x, p.z - v.z) <= v.r);
  // Dijkstra (a few thousand nodes: a plain array scan is enough)
  const dist = new Float64Array(pts.length).fill(Infinity), prev = new Int32Array(pts.length).fill(-1), done = new Uint8Array(pts.length);
  dist[start] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < pts.length; i++) if (!done[i] && dist[i]! < best) { best = dist[i]!; u = i; }
    if (u < 0) return null;
    done[u] = 1;
    const v = home(pts[u]!);
    if (v) {
      const out: P2[] = [];
      for (let i = u; i >= 0; i = prev[i]!) out.push({ x: pts[i]!.x, z: pts[i]!.z });
      return { pts: out, village: v.id }; // already village → giant
    }
    for (const [w, d] of adj[u]!) if (dist[u]! + d < dist[w]!) { dist[w] = dist[u]! + d; prev[w] = u; }
  }
}

const memo: { trails: unknown; key: string; plans: TravellerPlan[] } = { trails: null, key: '', plans: [] };

export function v1WoodVisitorPlans(st: Pick<GameState, 'seed' | 'mapId' | 'camp' | 'villages'>): TravellerPlan[] {
  if (!v1WoodVisitorsOn()) return [];
  const trails = v1WoodTrails(st);
  const key = `${st.seed}|${st.mapId}|${st.villages.map((v) => v.id).join()}`;
  if (memo.trails === trails && memo.key === key) return memo.plans;
  const V = V1_VISITORS;
  const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const c = createHeightContext(st.seed, st.mapId, 1);
  const lines: P2[][] = [...v1Paths(c, st.seed, villages).map((p) => p.pts), ...trails.map((t) => t.pts)];
  const plans: TravellerPlan[] = [];
  for (const t of trails.slice(0, V.max)) {
    const h = v1Hearts.find((q) => `trail-${q.id}` === t.id);
    const end = t.pts[t.pts.length - 1];
    if (!h || !end) continue;
    const way = wayFromVillage(lines, villages, end);
    if (!way || way.pts.length < 2) continue;
    const segs: Seg[] = [];
    let time = 0;
    const walk = (a: P2, b: P2) => {
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < 1e-3) return;
      segs.push({ t0: time, dur: d / V.speed, ax: a.x, az: a.z, bx: b.x, bz: b.z, clip: 'walk' });
      time += d / V.speed;
    };
    const stay = (p: P2, dur: number, at: string, yaw?: number) => {
      segs.push({ t0: time, dur, ax: p.x, az: p.z, bx: p.x, bz: p.z, clip: 'idle', at, ...(yaw === undefined ? {} : { yaw }) });
      time += dur;
    };
    const w = way.pts;
    for (let i = 1; i < w.length; i++) walk(w[i - 1]!, w[i]!);
    const last = w[w.length - 1]!;
    stay(last, V.lingerS, `giant:${h.id}`, Math.atan2(h.x - last.x, h.z - last.z)); // facing the old tree
    for (let i = w.length - 1; i > 0; i--) walk(w[i]!, w[i - 1]!);
    stay(w[0]!, V.homeS, `away:${way.village}`);
    let len = 0;
    for (let i = 1; i < w.length; i++) len += Math.hypot(w[i]!.x - w[i - 1]!.x, w[i]!.z - w[i - 1]!.z);
    const r = hash01(`${st.seed}|${h.id}`);
    plans.push({
      id: `wv:${h.id}`, palette: Math.floor(r * 997) % 64, gender: r < 0.5 ? 'f' : 'm', elder: r > 0.7,
      from: way.village, to: `giant:${h.id}`, length: len, cycle: time, phase: r * time, segs,
    });
  }
  memo.trails = trails;
  memo.key = key;
  memo.plans = plans;
  return plans;
}

/** Visitors at home are not drawn. */
export const visitorAway = (at: string | null): boolean => !!at && at.startsWith('away:');
/** The giant a visitor stands under (for the figure to look at it), or null. */
export function visitorGiant(at: string | null): P2 | null {
  if (!at || !at.startsWith('giant:')) return null;
  const h = v1Hearts.find((q) => q.id === at.slice('giant:'.length));
  return h ? { x: h.x, z: h.z } : null;
}
