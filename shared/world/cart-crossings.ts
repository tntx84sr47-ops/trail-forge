/**
 * WORLD MAP-REAL-28 «crossings on the cart roads»: where a village cart's road (MAP-REAL-26) meets a river of
 * data/world-map.json it crosses by a bridge, a ferry or a ford. A trail edge over a river is a bridge: roads.ts lays a
 * plank deck at every such crossing, and an edge of surface `bridge` is a long bridge as a whole. The ch1 edge
 * `bridge_or_ferry` keeps the water: a ferry. The short legs off the trail graph (village centre ↔ nearest trail node)
 * have no deck: there the cart fords. Pure data and geometry, no height context: the same answer on client and server.
 *
 * A crossing is a named stop on the road: the cart crawls through a ford, goes carefully over a narrow bridge and
 * waits for the ferry; the map card names it while the cart is there and the road line marks it ahead.
 */
import type { P2 } from './path.ts';
import { WORLD_MAP } from './map-data.ts';

export type CrossKind = 'bridge' | 'ford' | 'ferry';
export interface Crossing {
  kind: CrossKind;
  x: number;
  z: number;
  /** Road metres from the road's start to the crossing. */
  s: number;
  /** Half the length of road the crossing takes (half the river's width plus the banks). */
  half: number;
}

/** Pace multipliers while the cart is on a crossing (they replace the wading pace there). */
export const CROSS_PACE: Readonly<Record<CrossKind, number>> = { ford: 0.35, bridge: 0.8, ferry: 0.2 };
const BANK = 3;

function hit(a: P2, b: P2, c: P2, d: P2): number | null {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den;
  const u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

type Seg = { a: P2; b: P2; surface: string };
let edgeSegs: Seg[] | null = null;
function edges(): Seg[] {
  if (edgeSegs) return edgeSegs;
  const nodes = new Map(WORLD_MAP.trailGraph.nodes.map((n) => [n.id, { x: n.x, z: n.z }]));
  edgeSegs = [];
  for (const e of WORLD_MAP.trailGraph.edges) {
    const a = nodes.get(e.a), b = nodes.get(e.b);
    if (a && b) edgeSegs.push({ a, b, surface: e.surface });
  }
  return edgeSegs;
}
const same = (p: P2, q: P2) => Math.abs(p.x - q.x) < 0.5 && Math.abs(p.z - q.z) < 0.5;

/** The crossings along a road (points as from routePath), in road order. */
export function crossingsOn(road: readonly P2[]): Crossing[] {
  const out: Crossing[] = [];
  let s0 = 0;
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1]!, b = road[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const edge = edges().find((q) => (same(q.a, a) && same(q.b, b)) || (same(q.a, b) && same(q.b, a)));
    if (edge && (edge.surface === 'bridge' || edge.surface === 'bridge_or_ferry')) {
      // a long bridge or the ferry: one stop at the edge's middle, as long as the edge (landing to landing)
      out.push({ kind: edge.surface === 'bridge' ? 'bridge' : 'ferry', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, s: s0 + len / 2, half: len / 2 });
    } else {
      for (const r of WORLD_MAP.rivers) {
        for (let k = 1; k < r.polyline.length; k++) {
          const p = r.polyline[k - 1]!, q = r.polyline[k]!;
          const t = hit(a, b, { x: p[0], z: p[1] }, { x: q[0], z: q[1] });
          if (t === null) continue;
          out.push({ kind: edge ? 'bridge' : 'ford', x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, s: s0 + len * t, half: r.width / 2 + BANK });
        }
      }
    }
    s0 += len;
  }
  return out.sort((p, q) => p.s - q.s);
}

/** The crossing the cart is on now (within its half-length of road), or null. */
export function crossingAt(list: readonly Crossing[], x: number, z: number): Crossing | null {
  for (const c of list) if (Math.hypot(c.x - x, c.z - z) <= c.half) return c;
  return null;
}

/** «at the ford» / «на броде» … for the map card. */
export function crossingText(k: CrossKind, ru: boolean): string {
  if (k === 'ford') return ru ? 'на броде' : 'at the ford';
  if (k === 'bridge') return ru ? 'на мосту' : 'on the bridge';
  return ru ? 'на пароме' : 'on the ferry';
}
