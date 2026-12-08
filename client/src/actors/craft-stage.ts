/** LEAD CRAFT-2 3b (owner 2026-12-07: "crafting must look and feel important"). Two small things that make a craft read as
 *  work at a real station, without touching rules:
 *  - stationYaw: while the hero crafts a recipe that needs a station, the rig turns to face the nearest such station
 *    (the bench, furnace or campfire), smoothly — he works AT it, not with his back to it;
 *  - craftParticle: which particle and sound material a craft stroke throws (chips for carving, sparks for the forge,
 *    steam for cooking, dust for grinding, fibres for sewing and rope) instead of sparks for everything. */
import { STATION_BUILDS } from '../../../shared/hints.ts';
import { RECIPES } from '../../../shared/data.ts';
import { craftStyle } from './craft-motion.ts';
import type { GameState } from '../../../shared/types.ts';

/** The nearest station (≤ 10 m) the recipe needs, with its kind; null when it needs none. */
export function stationOf(state: GameState, recipeId: string | undefined): { x: number; z: number; kind: string } | null {
  if (!recipeId) return null;
  const st = RECIPES.find((r) => r.id === recipeId)?.meta?.station;
  if (!st || st === 'none') return null;
  const ids = STATION_BUILDS[st] ?? [];
  const p = state.player.position;
  let best: { x: number; z: number } | null = null, bd = 10;
  for (const b of state.builds) {
    if (!ids.includes(b.id)) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d < bd && d > 0.3) { bd = d; best = b; }
  }
  return best ? { x: best.x, z: best.z, kind: st } : null;
}

export function stationYaw(state: GameState, recipeId: string | undefined): number | null {
  const st = stationOf(state, recipeId);
  const p = state.player.position;
  return st ? Math.atan2(st.x - p.x, st.z - p.z) : null;
}

/** CRAFT-2 3c: the station reacts to each stroke — embers rise from the furnace, steam from the cooking fire, dust and
 *  chips settle at the bench. Returns what to throw above the station (empty = nothing), never more than 6 particles. */
export function stationReaction(kind: string): { kind: CraftParticle['kind']; n: number; lift: number } | null {
  switch (kind) {
    case 'furnace': return { kind: 'spark', n: 4, lift: 1.1 };
    case 'campfire': return { kind: 'smoke', n: 5, lift: 0.9 };
    case 'workbench': case 'workbench_2': return { kind: 'dust', n: 3, lift: 0.85 };
    default: return null;
  }
}

/** Turn `cur` toward `target` by at most `rate` rad (shortest way). */
export function turnToward(cur: number, target: number, rate: number): number {
  let d = target - cur;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return cur + Math.max(-rate, Math.min(rate, d));
}

export type CraftParticle = { kind: 'wood' | 'spark' | 'smoke' | 'dust' | 'rope' | 'leaf'; n: number; metal: boolean };
export function craftParticle(recipeId: string | undefined): CraftParticle {
  switch (craftStyle(recipeId)) {
    case 'carve': return { kind: 'wood', n: 8, metal: false };
    case 'forge': return { kind: 'spark', n: 10, metal: true };
    case 'cook': return { kind: 'smoke', n: 5, metal: false };
    case 'grind': return { kind: 'dust', n: 7, metal: false };
    case 'sew': case 'twist': return { kind: 'rope', n: 4, metal: false };
    case 'scrape': return { kind: 'leaf', n: 5, metal: false };
    default: return { kind: 'dust', n: 6, metal: false };
  }
}
