/**
 * T-33 T33f — arriving in a region (v2 Moontrail). The first time anyone of the family stands inside a region's polygon
 * the world remembers it (`region:<id>` in the saved discovered list, no schema change) and the client shows the
 * region's card: its map name and the pack's own identity line ("Ancient timber, work yards, mossed boulders…"),
 * with the finds count. Later crossings only show a small name chip (client).
 *
 * Carried by the existing `regionFind` command (no new hot-file line): with no find at hand, the same command (sent by
 * the client on arrival) marks the region you stand in. Only an authored polygon counts (the buffer between polygons is "wild land").
 */
import type { GameEvent, GameState } from '../types.ts';
import { regionAt, regionList } from './regions.ts';
import { REGION_PACKS, findsOn } from './region-packs.ts';
import { gainXpP2 } from '../progression.ts';

export const ARRIVAL = {
  /** XP for the family's first arrival in a region. */
  xp: 5,
} as const;

export const regionKey = (id: string): string => `region:${id}`;

export interface RegionCard {
  id: string;
  name: { ru: string; en: string };
  ru: string;
  en: string;
}

// built on first use: region-packs.ts imports this module (cycle), so nothing here may read REGION_PACKS at load
let cards: Map<string, RegionCard> | null = null;
function allCards(): Map<string, RegionCard> {
  return (cards ??= new Map(
    REGION_PACKS.map((p) => {
      const r = regionList().find((q) => q.id === p.id);
      const pack = p as unknown as { id: string; ru: string; en: string };
      const name = (r as unknown as { name?: { ru: string; en: string } } | undefined)?.name ?? { ru: pack.id, en: pack.id };
      return [pack.id, { id: pack.id, name, ru: pack.ru, en: pack.en }];
    }),
  ));
}

/** The card of a region with a pack (null = none). */
export function regionCard(id: string): RegionCard | null {
  return allCards().get(id) ?? null;
}

/** The pack region you stand inside (null = wild land between polygons, or a world without regions). */
export function regionHere(state: GameState, x: number, z: number): string | null {
  if (!findsOn(state)) return null;
  const h = regionAt(x, z);
  return h.inside && allCards().has(h.id) ? h.id : null;
}

/** Mark the region the player stands in as arrived (once per world, for the whole family). */
export function regionArriveClaim(state: GameState, events: GameEvent[]): boolean {
  const p = state.player.position;
  const id = regionHere(state, p.x, p.z);
  if (!id) return false;
  const key = regionKey(id);
  if ((state.discovered ?? []).includes(key)) return false;
  (state.discovered ??= ['camp']).push(key);
  gainXpP2(state, ARRIVAL.xp, events);
  return true;
}
