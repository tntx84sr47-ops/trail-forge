/**
 * GFX-27 (ITEMS/GFX): the hub rack — gear for sale. Gear lots (shared/orderbook-lots.ts, IQ4b: one exact tool by UID with
 * its grade, condition and maker) rest on the exchange at a hub, but only the panel showed them. Now a wooden rack
 * stands at the end of the GFX-26 table and the listed tools hang on it, head up, as their real shaped meshes with the
 * GFX-15 grade / wear look. Pure model, without three: which lots hang where, and their look.
 */
import type { GameState } from '@shared/types.ts';
import type { Grade } from '@shared/quality.ts';
import { itemMax } from '@shared/repair.ts';
import { lookKey } from '../actors/held-look-model.ts';

type Row = { id?: string; uid?: string; g?: number; dur?: number; sg?: unknown };
type Lot = { id?: string; v?: string; row?: Row; t?: number };

/** Tools on one rack (the nearest hub only: each is a few small meshes). */
export const RACK_MAX = 6;
/** Never shown on a rack (no firearms anywhere; these are QA / legacy tools). */
export const NO_RACK: ReadonlySet<string> = new Set(['dart_rifle', 'net_gun']);
/** Rack size: hook bar length and height (m); hooks spaced evenly along it. */
export const RACK = { w: 1.3, h: 1.35 } as const;

export type RackItem = { lot: string; id: string; g: Grade; cond: number };

/** The lots resting at a hub that can hang on a rack (a shaped mesh exists), newest first, at most RACK_MAX. */
export function rackItems(state: GameState, hub: string, hasMesh: (id: string) => boolean): RackItem[] {
  const lots = (state as { market?: { book?: { lots?: Lot[] } } }).market?.book?.lots ?? [];
  const out: RackItem[] = [];
  for (const l of [...lots].sort((a, b) => (b.t ?? 0) - (a.t ?? 0) || String(a.id).localeCompare(String(b.id)))) {
    const id = l?.row?.id;
    if (l?.v !== hub || typeof id !== 'string' || typeof l.id !== 'string' || NO_RACK.has(id) || !hasMesh(id)) continue;
    const g = Math.max(0, Math.min(4, Math.floor(Number(l.row!.g) || 0))) as Grade;
    const max = itemMax(id as never, g, l.row!.sg as never);
    const dur = Number(l.row!.dur);
    out.push({ lot: l.id, id, g, cond: Number.isFinite(dur) && max > 0 ? Math.max(0, Math.min(1, dur / max)) : 1 });
    if (out.length >= RACK_MAX) break;
  }
  return out;
}

/** Hook i of n along the bar, rack-local x (centred). */
export function hookX(i: number, n: number): number {
  if (n <= 1) return 0;
  const step = RACK.w / RACK_MAX;
  return (i - (n - 1) / 2) * step;
}

/** Change key: which lots hang and how each looks (grade, condition in fifths). */
export function rackKey(hub: string, items: ReadonlyArray<RackItem>): string {
  return `${hub}:` + items.map((r) => `${r.lot}=${lookKey(r.id, r.g, r.cond)}`).join(',');
}
