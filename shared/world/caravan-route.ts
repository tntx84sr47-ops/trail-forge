/**
 * WORLD MAP-REAL-26 «caravans on the roads»: on v2 worlds a village caravan keeps to the trail graph (data/world-map.json)
 * instead of driving straight across woods, ridges and rivers. The road from one village centre to the other is a pure
 * function of the two ids (`routePath`, the same graph and story-gate rule as routeLength), cached here, so only the
 * waypoint index `leg` lives in the save and on the wire. Old saves and caravans placed off the road pick up the road at
 * the nearest point ahead. Where the graph is no use (v1 worlds, another map) the caller keeps the straight drive.
 */
import { routePath } from './route-length.ts';
import { WORLD_MAP } from './map-data.ts'; // MAP-REAL-31
import type { P2 } from './path.ts';
import { crossingAt, crossingsOn, CROSS_PACE, type Crossing } from './cart-crossings.ts'; // MAP-REAL-28

interface Ends { id: string; center: P2 }
interface Cart { fromId: string; toId: string; x: number; z: number; yaw: number; leg?: number }

/** A cart on a beaten trail rolls this much faster than across rough ground (the old straight drive), so the longer road costs little time. */
export const ROAD_PACE = 1.5;

/** MAP-REAL-27: what the land and the sky do to a cart on the road. */
export interface PaceEnv {
  heightAt?: ((x: number, z: number) => number) | null;
  wet?: ((x: number, z: number) => boolean) | null;
  weather?: string;
}
/** The same numbers as G-8a CARAVAN_WEATHER (shared/caravan.ts; a unit test keeps them equal) without pulling the market graph into the village sim. */
export const CART_WEATHER: Readonly<Record<string, number>> = { clear: 1, fog: 0.95, rain: 0.88, storm: 0.75 };
/** Metres ahead over which the grade is read; uphill and downhill limits; wading pace. */
export const GRADE_LOOK = 4;
export const CLIMB_MIN = 0.45;
export const DESCENT_MAX = 1.15;
export const WADE = 0.5;

/**
 * MAP-REAL-27: the cart's pace on its road (ROAD_PACE × grade × weather × wading). Up a 10 % grade a horse cart drops to
 * 60 %, never under 45 %; downhill it rolls up to 15 % faster (brakes hold it there); fog / rain / storm slow it; shallow
 * water halves it. Without a road the caller ignores this (straight drive, as on v1).
 */
export function paceAt(c: Cart, from: Ends, to: Ends, env: PaceEnv): number {
  const road = villageRoad(from, to);
  let mul = ROAD_PACE * (CART_WEATHER[env.weather ?? 'clear'] ?? 1);
  if (!road || road.length < 2) return mul;
  const leg = c.leg !== undefined && c.leg >= 1 && c.leg < road.length ? c.leg : pickUp(road, c);
  const t = road[leg]!;
  const d = Math.hypot(t.x - c.x, t.z - c.z);
  if (env.heightAt && d > 0.5) {
    const k = Math.min(GRADE_LOOK, d) / d;
    const ax = c.x + (t.x - c.x) * k, az = c.z + (t.z - c.z) * k;
    const grade = (env.heightAt(ax, az) - env.heightAt(c.x, c.z)) / Math.min(GRADE_LOOK, d);
    mul *= grade > 0 ? Math.max(CLIMB_MIN, 1 - 4 * grade) : Math.min(DESCENT_MAX, 1 - 1.5 * grade);
  }
  const cross = crossingAt(roadCrossings(from, to), c.x, c.z); // MAP-REAL-28: fords, bridges and the ferry are stops of their own
  if (cross) mul *= CROSS_PACE[cross.kind];
  else if (env.wet?.(c.x, c.z)) mul *= WADE;
  return mul;
}

const crossCache = new Map<P2[], Crossing[]>();
/** MAP-REAL-28: the river crossings on the road between two villages (cached with the road). */
export function roadCrossings(from: Ends, to: Ends): Crossing[] {
  const road = villageRoad(from, to);
  if (!road) return [];
  let list = crossCache.get(road);
  if (!list) crossCache.set(road, (list = crossingsOn(road)));
  return list;
}

/** MAP-REAL-28: the crossing a cart is on now, and the crossings still ahead of it (for the map). */
export function cartCrossings(c: Cart, from: Ends | undefined, to: Ends | undefined, v2: boolean): { now: Crossing | null; ahead: Crossing[] } {
  if (!v2 || !from || !to) return { now: null, ahead: [] };
  const list = roadCrossings(from, to);
  if (!list.length) return { now: null, ahead: [] };
  const road = villageRoad(from, to)!;
  let total = 0;
  for (let i = 1; i < road.length; i++) total += Math.hypot(road[i]!.x - road[i - 1]!.x, road[i]!.z - road[i - 1]!.z);
  const done = total - (roadLeft(c, from, to, v2) ?? total);
  const now = crossingAt(list, c.x, c.z);
  return { now, ahead: list.filter((q) => q !== now && q.s > done) };
}

/** MAP-REAL-27: road metres still ahead of the cart (null: no road). */
export function roadLeft(c: Cart, from: Ends | undefined, to: Ends | undefined, v2: boolean): number | null {
  const pts = roadAhead(c, from, to, v2);
  if (!pts) return null;
  let m = 0;
  for (let i = 1; i < pts.length; i++) m += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
  return m;
}

const cache = new Map<string, P2[] | null>();

/** The road between two village centres (null: no usable road — drive straight). */
export function villageRoad(from: Ends, to: Ends): P2[] | null {
  const key = `${from.id}>${to.id}|${Math.round(from.center.x)},${Math.round(from.center.z)}|${Math.round(to.center.x)},${Math.round(to.center.z)}`;
  if (!cache.has(key)) cache.set(key, routePath(from.center, to.center));
  return cache.get(key)!;
}

/** The waypoint a cart heads for when it has no `leg` yet: the one after the road point nearest to it. */
function pickUp(road: readonly P2[], c: P2): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < road.length; i++) {
    const d = Math.hypot(road[i]!.x - c.x, road[i]!.z - c.z);
    if (d < bd) [best, bd] = [i, d];
  }
  return Math.min(road.length - 1, best + 1);
}

/**
 * Moves the cart `step` metres along its road and turns it to face the way. Returns false (and changes nothing) when there
 * is no road — the caller then drives straight as before.
 */
export function followRoad(c: Cart, from: Ends, to: Ends, step: number, v2: boolean): boolean {
  if (!v2) return false;
  const road = villageRoad(from, to);
  if (!road || road.length < 2) return false;
  let leg = c.leg !== undefined && c.leg >= 1 && c.leg < road.length ? c.leg : pickUp(road, c);
  let left = step;
  for (let guard = 0; guard < 8 && left > 0; guard++) {
    const t = road[leg]!;
    const dx = t.x - c.x, dz = t.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d > 1e-6) c.yaw = Math.atan2(dx, dz);
    if (d <= left) {
      c.x = t.x;
      c.z = t.z;
      left -= d;
      if (leg >= road.length - 1) break; // at the village centre: the sim delivers
      leg++;
    } else {
      c.x += (dx / d) * left;
      c.z += (dz / d) * left;
      left = 0;
    }
  }
  c.leg = leg;
  return true;
}

/** The road still ahead of a cart, for the map's dotted line (null: draw the straight line). */
export function roadAhead(c: Cart, from: Ends | undefined, to: Ends | undefined, v2: boolean): P2[] | null {
  if (!v2 || !from || !to) return null;
  const road = villageRoad(from, to);
  if (!road) return null;
  const leg = c.leg !== undefined && c.leg >= 1 && c.leg < road.length ? c.leg : pickUp(road, c);
  return [{ x: c.x, z: c.z }, ...road.slice(leg)];
}

let nodeAt: Map<string, string> | null = null;
const cartKeyCache = new Map<string, Set<string>>();
/**
 * MAP-REAL-31: the trail edges village carts drive — every edge any road between two of these villages uses — as road ids
 * in both directions (`a~b` and `b~a`, as roads.ts names a road after its edge). The map draws them as cart roads.
 */
export function cartRoadKeys(villages: readonly Ends[]): Set<string> {
  const key = villages.map((v) => `${v.id}@${Math.round(v.center.x)},${Math.round(v.center.z)}`).join('|');
  const hit = cartKeyCache.get(key);
  if (hit) return hit;
  if (!nodeAt) nodeAt = new Map(WORLD_MAP.trailGraph.nodes.map((n) => [`${n.x},${n.z}`, n.id]));
  const out = new Set<string>();
  for (const a of villages) for (const b of villages) {
    if (a === b) continue;
    const road = villageRoad(a, b);
    if (!road) continue;
    let prev: string | undefined;
    for (const q of road) {
      const id = nodeAt.get(`${q.x},${q.z}`);
      if (id && prev && id !== prev) {
        out.add(`${prev}~${id}`);
        out.add(`${id}~${prev}`);
      }
      prev = id;
    }
  }
  cartKeyCache.clear(); // one world at a time
  cartKeyCache.set(key, out);
  return out;
}
