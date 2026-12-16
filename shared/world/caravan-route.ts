/**
 * WORLD MAP-REAL-26 «caravans on the roads»: on v2 worlds a village caravan keeps to the trail graph (data/world-map.json)
 * instead of driving straight across woods, ridges and rivers. The road from one village centre to the other is a pure
 * function of the two ids (`routePath`, the same graph and story-gate rule as routeLength), cached here, so only the
 * waypoint index `leg` lives in the save and on the wire. Old saves and caravans placed off the road pick up the road at
 * the nearest point ahead. Where the graph is no use (v1 worlds, another map) the caller keeps the straight drive.
 */
import { routePath } from './route-length.ts';
import type { P2 } from './path.ts';

interface Ends { id: string; center: P2 }
interface Cart { fromId: string; toId: string; x: number; z: number; yaw: number; leg?: number }

/** A cart on a beaten trail rolls this much faster than across rough ground (the old straight drive), so the longer road costs little time. */
export const ROAD_PACE = 1.5;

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
