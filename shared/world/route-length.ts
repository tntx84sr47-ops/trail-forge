/**
 * T-36 — road metres between two points of the v2 world, for price hints (ITEMS E11 frQuote asked for "a cheap
 * routeLength(from, dest) for real road metres"). Pure data: the trail graph of data/world-map.json and its edge
 * lengths, no height context, no A*, so it is safe to call from any UI refresh or shared rule.
 *
 * The route is: straight leg to the nearest trail node, shortest trail-graph path (story-gated edges such as the
 * ch1 bridge/ferry are avoided when another way exists, used only when nothing else connects), straight leg from
 * the destination's nearest node. Same numbers on client and server (no seed, no float drift between platforms
 * beyond Math.hypot). Null when the graph does not connect the two points (never happens on the shipped map).
 *
 * World v1 has no trail graph: callers keep their own estimate there (`routeLength` takes no world version; check
 * `state.worldV === 2` first).
 */
import type { P2 } from './path.ts';
import { WORLD_MAP } from './map-data.ts';

interface Graph {
  ids: string[];
  xs: Float64Array;
  zs: Float64Array;
  adj: { to: number; len: number; gate: boolean }[][];
}
let graph: Graph | null = null;

function g(): Graph {
  if (graph) return graph;
  const ids = WORLD_MAP.trailGraph.nodes.map((n) => n.id);
  const ix = new Map(ids.map((id, i) => [id, i]));
  const xs = new Float64Array(WORLD_MAP.trailGraph.nodes.map((n) => n.x));
  const zs = new Float64Array(WORLD_MAP.trailGraph.nodes.map((n) => n.z));
  const adj: Graph['adj'] = ids.map(() => []);
  for (const e of WORLD_MAP.trailGraph.edges) {
    const a = ix.get(e.a);
    const b = ix.get(e.b);
    if (a === undefined || b === undefined || !(e.length > 0)) continue;
    adj[a]!.push({ to: b, len: e.length, gate: !!e.gate });
    adj[b]!.push({ to: a, len: e.length, gate: !!e.gate });
  }
  graph = { ids, xs, zs, adj };
  return graph;
}

function nearest(G: Graph, p: P2): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < G.ids.length; i++) {
    const d = Math.hypot(G.xs[i]! - p.x, G.zs[i]! - p.z);
    if (d < bd) [best, bd] = [i, d];
  }
  return best;
}

function dijkstra(G: Graph, s: number, t: number, gates: boolean): number {
  const n = G.ids.length;
  const dist = new Float64Array(n).fill(Infinity);
  const done = new Uint8Array(n);
  dist[s] = 0;
  for (;;) {
    let u = -1;
    let bd = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i]! < bd) [u, bd] = [i, dist[i]!];
    if (u < 0 || u === t) return dist[t]!;
    done[u] = 1;
    for (const e of G.adj[u]!) {
      if (e.gate && !gates) continue;
      const nd = bd + e.len;
      if (nd < dist[e.to]!) dist[e.to] = nd;
    }
  }
}

/** Road metres from `a` to `b` over the v2 trail graph (legs to/from the nearest nodes included); null if unconnected. */
export function routeLength(a: P2, b: P2): number | null {
  const G = g();
  if (!G.ids.length) return null;
  const na = nearest(G, a);
  const nb = nearest(G, b);
  const direct = Math.hypot(b.x - a.x, b.z - a.z);
  if (na === nb) return direct;
  let mid = dijkstra(G, na, nb, false);
  if (!Number.isFinite(mid)) mid = dijkstra(G, na, nb, true);
  if (!Number.isFinite(mid)) return null;
  const legs = Math.hypot(G.xs[na]! - a.x, G.zs[na]! - a.z) + Math.hypot(G.xs[nb]! - b.x, G.zs[nb]! - b.z);
  // never shorter than the straight line (a node behind the start can make legs + graph shorter only on paper)
  return Math.max(direct, legs + mid);
}

/** Road metres between two v2 village centres by id (data/world-map.json); null for an unknown id. */
export function villageRouteLength(from: string, to: string): number | null {
  const a = WORLD_MAP.villages.find((v) => v.id === from);
  const b = WORLD_MAP.villages.find((v) => v.id === to);
  if (!a || !b) return null;
  return routeLength({ x: a.centre[0], z: a.centre[1] }, { x: b.centre[0], z: b.centre[1] });
}

/** MAP-REAL-26: the trail-graph nodes of the shortest path s → t (story-gated edges only when nothing else connects). */
function pathNodes(G: Graph, s: number, t: number, gates: boolean): number[] | null {
  const n = G.ids.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  dist[s] = 0;
  for (;;) {
    let u = -1;
    let bd = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i]! < bd) [u, bd] = [i, dist[i]!];
    if (u < 0) return null;
    if (u === t) break;
    done[u] = 1;
    for (const e of G.adj[u]!) {
      if (e.gate && !gates) continue;
      const nd = bd + e.len;
      if (nd < dist[e.to]!) { dist[e.to] = nd; prev[e.to] = u; }
    }
  }
  const out: number[] = [];
  for (let v = t; v >= 0; v = prev[v]!) out.unshift(v);
  return out[0] === s ? out : null;
}

/**
 * MAP-REAL-26: the road from `a` to `b` as points over the v2 trail graph — start, the trail nodes, end — for carts that
 * keep to the trails. Null when the graph is no use here: unconnected, the start or end far from any trail (another map,
 * e.g. a world whose villages the shipped graph does not cover), or the road over 3× the straight line.
 */
export function routePath(a: P2, b: P2, maxLeg = 160): P2[] | null {
  const G = g();
  if (!G.ids.length) return null;
  const na = nearest(G, a);
  const nb = nearest(G, b);
  const legA = Math.hypot(G.xs[na]! - a.x, G.zs[na]! - a.z);
  const legB = Math.hypot(G.xs[nb]! - b.x, G.zs[nb]! - b.z);
  if (legA > maxLeg || legB > maxLeg) return null;
  const direct = Math.hypot(b.x - a.x, b.z - a.z);
  if (na === nb) return [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
  const nodes = pathNodes(G, na, nb, false) ?? pathNodes(G, na, nb, true);
  if (!nodes) return null;
  const pts: P2[] = [{ x: a.x, z: a.z }, ...nodes.map((i) => ({ x: G.xs[i]!, z: G.zs[i]! })), { x: b.x, z: b.z }];
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
  return len > Math.max(3 * direct, direct + 200) ? null : pts;
}
