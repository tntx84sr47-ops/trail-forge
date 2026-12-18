/**
 * GFX-61 (ITEMS/GFX) «everything you carry is in the same weather», pure (no three.js): which GearWeather a person's carried
 * kit reads (the hero's GFX-48 outfit weather, or another member's GFX-59 one), and the weather look of each carry place.
 * The tools hung on the body (GFX-23) and the quiver (GFX-24) get wet in rain, snowed on, frosted, and dry by a fire,
 * exactly as the outfit they hang on. No mud: they do not touch the ground. Null weather (?gearweather=0) = plain look.
 */
import type { GameState } from '@shared/types.ts';
import { heroWeather, type GearWeather } from './gear-weather-model.ts';
import { memberWeathers } from '../net/remote-held-model.ts';

/** Carry places: GFX-23 hip tool / lasso coil / long tool across the back, GFX-24 quiver. */
export type CarryPlace = 'hip' | 'coil' | 'back' | 'quiver';

/** The outfit slot whose weather a carry place shares: hip items like the held tool, back items like the pack. */
export const CARRY_SLOT: Record<CarryPlace, string> = { hip: 'tool', coil: 'tool', back: 'bag', quiver: 'bag' };

/** The weather a person's kit reads: the hero's own for the active member, the member's GFX-59 weather otherwise. */
export function carriedWeather(state: Pick<GameState, 'activeId'>, id: string): GearWeather | null {
  if (!id) return null;
  if (id === state.activeId) return heroWeather.w;
  return memberWeathers.get(id)?.w ?? null;
}

/** The weather part of a carried item's look (merged over its wear look by the caller); null = dry, no change. */
export function carriedLook(w: GearWeather | null, place: CarryPlace): { wet: number; snow: number; rime: number; mud: 0 } | null {
  if (!w) return null;
  const l = w.look(CARRY_SLOT[place]);
  return { wet: l.wet, snow: l.snow, rime: l.rime, mud: 0 };
}

/** Quantised key (GearWeather.key) so a carried mesh is re-tinted only when its look really changes. */
export function carriedKey(w: GearWeather | null, place: CarryPlace): string {
  return w ? w.key(CARRY_SLOT[place]) : '';
}

/**
 * GFX-63: the snow on a hauled load (GFX-9/10/11/12). The load's own faces decide where it lies (load-snow-model: only
 * the upward ones), so it takes the full snow amount, not the pack slot's share.
 */
export function loadSnow(w: GearWeather | null): number {
  return w ? w.snow : 0;
}
