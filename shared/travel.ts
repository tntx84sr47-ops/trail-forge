import type { GameState } from './types.ts';
import { WORLD_MAP } from './world/map-data.ts';

export interface Signpost {
  id: string;
  x: number;
  z: number;
  name: { ru: string; en: string };
}

export const SIGNPOST_USE_RADIUS = 3.2;
export const DISCOVER_RADIUS = 34;
export const HORSE_BY_SECONDS = 600;
export const HORSE_CALL_MAX = 160;

/** Camp sign plus one on the camp-facing edge of every village. */
export function signposts(state: GameState): Signpost[] {
  const list: Signpost[] = [{ id: 'camp', x: state.camp.x + 4.5, z: state.camp.z - 3.5, name: { ru: 'Лагерь', en: 'Camp' } }];
  for (const v of state.villages) {
    const dx = state.camp.x - v.center.x;
    const dz = state.camp.z - v.center.z;
    const d = Math.hypot(dx, dz) || 1;
    const r = Math.max(8, v.radius * 0.9);
    list.push({ id: v.id, x: v.center.x + (dx / d) * r, z: v.center.z + (dz / d) * r, name: v.name });
  }
  return list;
}

export function nearestSignpost(state: GameState, maxDist = SIGNPOST_USE_RADIUS): Signpost | null {
  const p = state.player.position;
  let best: Signpost | null = null;
  let bd = maxDist;
  for (const s of signposts(state)) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

export function discoveredPosts(state: GameState): Signpost[] {
  const known = new Set(state.discovered ?? ['camp']);
  return signposts(state).filter((s) => known.has(s.id));
}

/** T-36 W3: in world v2 a place (POI) counts as found once someone walks this close; the map shows found places only. */
export const POI_DISCOVER_RADIUS = 45;
export const poiKey = (id: string): string => `poi:${id}`;

/** v2 only: marks every map POI within reach of the player as `poi:<id>` in `discovered` (family-shared, saved). */
export function updatePoiDiscovery(state: GameState): string[] {
  if (state.worldV !== 2) return [];
  const known = (state.discovered ??= ['camp']);
  const p = state.player.position;
  const found: string[] = [];
  for (const poi of WORLD_MAP.poi) {
    if (poi.dynamicAnchor) continue;
    if (Math.hypot(poi.x - p.x, poi.z - p.z) > POI_DISCOVER_RADIUS + (poi.radius ?? 0)) continue;
    const k = poiKey(poi.id);
    if (known.includes(k)) continue;
    known.push(k);
    found.push(poi.id);
  }
  return found;
}

/** Mark the camp and every village the player has walked up to as open for fast travel (and, in v2, nearby places). */
export function updateDiscovery(state: GameState): string | null {
  updatePoiDiscovery(state);
  const known = (state.discovered ??= ['camp']);
  const p = state.player.position;
  for (const s of signposts(state)) {
    if (known.includes(s.id)) continue;
    if (Math.hypot(s.x - p.x, s.z - p.z) <= DISCOVER_RADIUS) {
      known.push(s.id);
      return s.id;
    }
  }
  return null;
}
