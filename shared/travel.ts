import type { GameState } from './types.ts';
import { TOOL_FOR } from './data.ts';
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
  // S-4118eb4: the Action / hint radius only (the travel window's own 6 m lookup is untouched) — a node the tool in hand
  // can gather that is clearly nearer than the post (by GATHER_MARGIN) takes Action, so chopping the tree beside a signpost no
  // longer opens Travel; at a near tie the post still wins (K4: the camp tree stands 1.79 m away, the post 1.82 m).
  if (best && maxDist <= SIGNPOST_USE_RADIUS && gatherNodeWithin(state, bd - GATHER_MARGIN)) return null;
  return best;
}

/** S-4118eb4: how much nearer (m) than the signpost a gatherable node must be to take Action. */
export const GATHER_MARGIN = 0.5;

/** S-4118eb4, pure: an axe / pick / sickle is in hand and a live node it can gather is closer than `dist` (m). */
export function gatherNodeWithin(state: GameState, dist: number): boolean {
  const tool = state.hotbar?.[state.hotbarIndex];
  if (tool !== 'axe' && tool !== 'pick' && tool !== 'sickle') return false;
  const p = state.player.position;
  for (const n of state.resources ?? []) {
    if (n.hp <= 0) continue;
    const fits = n.kind === 'carcass' ? tool === 'axe' || tool === 'pick' : TOOL_FOR[n.kind] === tool;
    if (fits && Math.hypot(n.x - p.x, n.z - p.z) < dist) return true;
  }
  return false;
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
