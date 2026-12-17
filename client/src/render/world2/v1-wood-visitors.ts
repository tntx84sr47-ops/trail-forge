/**
 * WORLD W138 V1-WOOD-VISITORS — now and then a villager walks out to an old giant (pure, no three). On the family (v1)
 * world each named wood has a trail to its giant (W131 v1Hearts, W134 v1WoodTrails); this gives each trail a visitor
 * from the nearest village by the ways a walker would take (the footpaths, then the trail, or the trail it branches off),
 * who walks in, stands under the giant a while facing it (W140: then sits on its glade's log), walks home and stays in the village a while (hidden there:
 * the village folk are many, the walker is not missed).
 *
 * The plans have the W107 wayfarer shape (shared/world/travellers.ts TravellerPlan, the same clock: travellerAt), so the
 * wayfarer view draws them (travellers-mesh.ts); ids `wv:<wood id>`. Client-side only: the trails exist only where the
 * trees are drawn. No gameplay effect. ?woodvisitors=0 off.
 * W142 V1-WOOD-FAMILIES: about half of the visitors bring a child (visitorHasKid). The child keeps the parent's plan a
 * little earlier on the clock (so walks the same footpath and trail a step behind), stands beside the parent under the
 * giant and sits next to them on the log; it eases into and out of those spots instead of jumping (visitorKidAt, ids
 * `wvk:<wood id>`). ?woodkids=0 off.
 * W143 V1-KIDS-PLAY: while the parent sits on the log, the child sits a little, then gets up and runs laps round the old
 * giant (inside the flower ring, outside the roots) and runs back to sit beside the parent before they leave (kidPlayAt).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1Paths, type P2 } from '@shared/world/v1-paths.ts';
import { travellerAt, type TravellerPlan, type TravellerPose } from '@shared/world/travellers.ts';
import { v1Hearts, v1WoodTrails } from './v1-woodland.ts';
import { v1Glades } from './v1-giant-glade.ts'; // W140: the log to sit on

export const V1_VISITORS = {
  /** at most this many visitors (one per trail, nearest woods first) */
  max: 4,
  /** an unhurried stroll (m/s) */
  speed: 1.0,
  /** standing under the giant (s) */
  lingerS: 45,
  /** W140: with a glade, a shorter stand, then sitting on its log facing the giant (s) */
  standS: 18,
  sitS: 35,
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
    const glade = v1Glades(st).find((g) => g.id === h.id); // W140
    if (glade) {
      stay(last, V.standS, `giant:${h.id}`, Math.atan2(h.x - last.x, h.z - last.z)); // a look at the old tree,
      walk(last, glade.seat); // then over to the log,
      segs.push({ t0: time, dur: V.sitS, ax: glade.seat.x, az: glade.seat.z, bx: glade.seat.x, bz: glade.seat.z, clip: 'sit', at: `glade:${h.id}`, yaw: glade.seatYaw });
      time += V.sitS;
      walk(glade.seat, last); // and back to the trail
    } else stay(last, V.lingerS, `giant:${h.id}`, Math.atan2(h.x - last.x, h.z - last.z)); // facing the old tree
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
  const m = at ? /^(?:giant|glade):(.*)$/.exec(at) : null; // W140: sitting on the glade's log, too
  if (!m) return null;
  const h = v1Hearts.find((q) => q.id === m[1]);
  return h ? { x: h.x, z: h.z } : null;
}

/** W142: the visitor's child — the share of visitors who bring one, how far behind on the clock it walks (s), how far
 * beside the standing parent (m, to the parent's right), how far along the log from the parent's seat (m), how high its
 * smaller figure sits above the villager seat height to reach the log's top (m). */
export const V1_KIDS = { share: 0.5, lagS: 1.3, besideM: 0.8, logM: 0.62, sitLift: 0.2 } as const;
/** W143: the play — sitting first (s), the run's speed (m/s) and its circle round the giant (m), at most this many laps, and
 * at least this long back on the log before the parent gets up (s). */
export const V1_KIDS_PLAY = { sitFirstS: 8, runSpeed: 2.4, lapR: 1.85, laps: 2, restS: 4 } as const;

/** A child's pose: a traveller pose, and it can run. */
export type KidPose = Omit<TravellerPose, 'clip'> & { clip: TravellerPose['clip'] | 'run' };

/**
 * W143: the child on the log, `into` seconds into a sit of `dur` seconds: sitting at `seat` (facing as `yaw`), then a run
 * out to the circle round `giant`, laps (direction `dir` ±1), the run back, sitting again. The laps are as many as fit.
 */
export function kidPlayAt(seat: { x: number; z: number }, yaw: number, giant: P2, dir: number, into: number, dur: number): { x: number; z: number; yaw: number; clip: KidPose['clip']; lift: number } {
  const P = V1_KIDS_PLAY, sit = { x: seat.x, z: seat.z, yaw, clip: 'sit' as const, lift: V1_KIDS.sitLift };
  const ox = seat.x - giant.x, oz = seat.z - giant.z, ol = Math.hypot(ox, oz) || 1;
  const a0 = Math.atan2(oz / ol, ox / ol), p0 = { x: giant.x + (ox / ol) * P.lapR, z: giant.z + (oz / ol) * P.lapR };
  const d1 = Math.hypot(p0.x - seat.x, p0.z - seat.z), t1 = d1 / P.runSpeed, lap = (2 * Math.PI * P.lapR) / P.runSpeed;
  const laps = Math.max(0, Math.min(P.laps, Math.floor((dur - P.sitFirstS - 2 * t1 - P.restS) / lap)));
  if (!laps) return sit;
  let u = into - P.sitFirstS;
  if (u < 0) return sit;
  const run = (x: number, z: number, hx: number, hz: number) => ({ x, z, yaw: Math.atan2(hx, hz), clip: 'run' as const, lift: 0 });
  if (u < t1) { const f = u / t1; return run(seat.x + (p0.x - seat.x) * f, seat.z + (p0.z - seat.z) * f, p0.x - seat.x, p0.z - seat.z); }
  u -= t1;
  if (u < laps * lap) {
    const a = a0 + dir * (u / lap) * 2 * Math.PI;
    return run(giant.x + Math.cos(a) * P.lapR, giant.z + Math.sin(a) * P.lapR, -Math.sin(a) * dir, Math.cos(a) * dir);
  }
  u -= laps * lap;
  if (u < t1) { const f = u / t1; return run(p0.x + (seat.x - p0.x) * f, p0.z + (seat.z - p0.z) * f, seat.x - p0.x, seat.z - p0.z); }
  return sit;
}

export function v1WoodKidsOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]woodkids=0/.test(location.search));
}

export function v1KidsPlayOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]kidsplay=0/.test(location.search));
}

/** W142: does this visitor bring a child (stable per seed and wood: the plan id carries the wood, the phase the seed). */
export function visitorHasKid(plan: TravellerPlan): boolean {
  return v1WoodKidsOn() && plan.id.startsWith('wv:') && hash01(`${plan.id}|${plan.phase.toFixed(3)}|kid`) < V1_KIDS.share;
}

/** The segment the plan is in at t, and how far into it (s). */
function segAt(p: TravellerPlan, t: number): { i: number; into: number } {
  const u = (((t + p.phase) % p.cycle) + p.cycle) % p.cycle;
  let lo = 0, hi = p.segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (p.segs[mid]!.t0 <= u) lo = mid;
    else hi = mid - 1;
  }
  return { i: lo, into: u - p.segs[lo]!.t0 };
}

/** Where the child is while the parent is stopped like this: beside them under the giant, next to them on the log. */
function kidSpot(pose: TravellerPose): { x: number; z: number; yaw: number; lift: number } {
  const K = V1_KIDS, fx = Math.sin(pose.yaw), fz = Math.cos(pose.yaw);
  if (pose.clip === 'sit' && pose.at?.startsWith('glade:')) {
    // the log runs square to the way the sitter faces; the child sits along it to the parent's right
    return { x: pose.x + fz * K.logM, z: pose.z - fx * K.logM, yaw: pose.yaw, lift: K.sitLift };
  }
  if (pose.clip !== 'walk' && pose.at?.startsWith('giant:')) return { x: pose.x + fz * K.besideM, z: pose.z - fx * K.besideM, yaw: pose.yaw, lift: 0 };
  return { x: pose.x, z: pose.z, yaw: pose.yaw, lift: 0 };
}

/**
 * W142: the child of a visitor at world time t, or null while at home (or with no child). The child is the plan at
 * t − lagS; at a stop it takes its own spot (kidSpot), easing over lagS from where it walked in, and out to the way on.
 */
export function visitorKidAt(plan: TravellerPlan, t: number): KidPose | null {
  if (!visitorHasKid(plan)) return null;
  const K = V1_KIDS;
  const then = travellerAt(plan, t - K.lagS);
  if (visitorAway(then.at)) return null;
  const id = `wvk:${plan.id.slice(3)}`;
  const mix = (a: { x: number; z: number }, b: { x: number; z: number }, f: number) => {
    const s = f * f * (3 - 2 * f);
    return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s };
  };
  if (then.clip === 'walk') {
    // on the way: the plan lagS earlier, easing out of the spot it had at the stop just left
    let walk: { x: number; z: number; yaw: number } = then;
    const { i, into } = segAt(plan, t - K.lagS), prev = plan.segs[(i - 1 + plan.segs.length) % plan.segs.length]!;
    if (prev.clip !== 'walk' && prev.at && !visitorAway(prev.at) && into < K.lagS) {
      const sp = kidSpot({ id, x: prev.bx, z: prev.bz, yaw: prev.yaw ?? 0, clip: prev.clip, at: prev.at, lift: 0 });
      walk = { ...mix(sp, then, into / K.lagS), yaw: then.yaw };
    }
    const now = travellerAt(plan, t);
    if (now.clip !== 'walk' && !visitorAway(now.at)) {
      // the parent has stopped: the child comes up to its spot over the last lagS
      const sp = kidSpot(now), f = Math.min(1, segAt(plan, t).into / K.lagS), p = mix(walk, sp, f);
      return { id, x: p.x, z: p.z, yaw: f > 0.5 ? sp.yaw : walk.yaw, clip: 'walk', at: null, lift: 0 };
    }
    return { id, x: walk.x, z: walk.z, yaw: walk.yaw, clip: 'walk', at: null, lift: 0 };
  }
  const sp = kidSpot(then);
  const giant = then.clip === 'sit' ? visitorGiant(then.at) : null;
  if (giant && v1KidsPlayOn()) { // W143: up from the log to run round the old giant, and back
    const { i, into } = segAt(plan, t - K.lagS);
    const q = kidPlayAt(sp, sp.yaw, giant, hash01(`${plan.id}|lap`) < 0.5 ? 1 : -1, into, plan.segs[i]!.dur);
    return { id, x: q.x, z: q.z, yaw: q.yaw, clip: q.clip, at: then.at, lift: q.lift };
  }
  return { id, x: sp.x, z: sp.z, yaw: sp.yaw, clip: then.clip, at: then.at, lift: sp.lift };
}
