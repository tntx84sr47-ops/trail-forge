/**
 * GFX-37 (ITEMS/GFX): your tools on the rack at home. A crate's goods show as a heap on its lid (GFX-7), but tools and
 * gear put away in a crate were invisible. Now the nearest own crate that holds shaped tools gets a small wooden rack
 * beside it, and those tools hang on it head up with their real grade / wear look (GFX-15); a broken tool (durability 0)
 * carries a red repair tag — broken gear is never thrown away, it waits to be mended. Pure model, without three.
 */
import type { PlacedBuild } from '@shared/types.ts';
import type { Grade } from '@shared/quality.ts';
import { isDurable, itemMax } from '@shared/repair.ts';
import { lookKey } from '../actors/held-look-model.ts';
import { NO_RACK } from './hub-rack-model.ts';

type Row = { id?: string; qty?: number; uid?: string; g?: number; dur?: number; sg?: unknown };

/** Tools on one home rack (one crate only: each is a few small meshes). */
export const HOME_RACK_MAX = 5;
/** Rack size (m): bar length and height; a little lower and shorter than the hub rack. */
export const HOME_RACK = { w: 1.05, h: 1.15 } as const;
/** Centre of the rack from the crate centre (m) and the clearance it needs from other buildings. */
export const HOME_RACK_OUT = 0.95;
export const HOME_RACK_CLEAR = 0.7;

export type HomeRackItem = { key: string; id: string; g: Grade; cond: number; broken: boolean };

/** The shaped tools in a crate, broken ones first (they want attention), then by grade, at most HOME_RACK_MAX. */
export function homeRackItems(rows: ReadonlyArray<Row>, hasMesh: (id: string) => boolean): HomeRackItem[] {
  const out: HomeRackItem[] = [];
  rows.forEach((r, i) => {
    const id = r?.id;
    if (typeof id !== 'string' || NO_RACK.has(id) || !isDurable(id) || !hasMesh(id)) return; // goods with a hand mesh (wood, rope …) stay on the lid (GFX-7)
    const g = Math.max(0, Math.min(4, Math.floor(Number(r.g) || 0))) as Grade;
    const max = itemMax(id as never, g, r.sg as never);
    const dur = Number(r.dur);
    const cond = Number.isFinite(dur) && max > 0 ? Math.max(0, Math.min(1, dur / max)) : 1;
    const n = Math.max(1, Math.min(HOME_RACK_MAX, Math.floor(Number(r.qty) || 1)));
    for (let k = 0; k < n; k++) out.push({ key: `${r.uid ?? `${id}#${i}`}:${k}`, id, g, cond, broken: Number.isFinite(dur) && dur <= 0 });
  });
  out.sort((a, b) => Number(b.broken) - Number(a.broken) || b.g - a.g || a.id.localeCompare(b.id) || a.key.localeCompare(b.key));
  return out.slice(0, HOME_RACK_MAX);
}

/** Hook i of n along the bar, rack-local x (centred). */
export function homeHookX(i: number, n: number): number {
  if (n <= 1) return 0;
  return (i - (n - 1) / 2) * (HOME_RACK.w / HOME_RACK_MAX);
}

/**
 * Which side of the crate the rack stands on: crate-local turn 0 (+x), π (−x), −π/2, +π/2, the first whose rack spot is
 * clear of other buildings and of `taken` spots. Returns the world spot and the rack's yaw (its bar runs along the crate side).
 */
export function homeRackSpot(
  b: Pick<PlacedBuild, 'uid' | 'x' | 'z' | 'rot'>,
  others: ReadonlyArray<Pick<PlacedBuild, 'uid' | 'x' | 'z' | 'native'>>,
  taken: ReadonlyArray<{ x: number; z: number }> = [],
): { x: number; z: number; ry: number } {
  for (const t of [0, Math.PI, -Math.PI / 2, Math.PI / 2]) {
    const a = b.rot + t;
    const x = b.x + HOME_RACK_OUT * Math.cos(a);
    const z = b.z - HOME_RACK_OUT * Math.sin(a);
    const busy = others.some((o) => o.uid !== b.uid && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.4) + HOME_RACK_CLEAR);
    // GFX-38: a spot another home prop already stands on (the tool rack) is busy too.
    if (!busy && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < HOME_RACK_CLEAR)) return { x, z, ry: a + Math.PI / 2 };
  }
  const a = b.rot;
  return { x: b.x + HOME_RACK_OUT * Math.cos(a), z: b.z - HOME_RACK_OUT * Math.sin(a), ry: a + Math.PI / 2 };
}

/** Change key: which tools hang and how each looks (grade, condition in fifths, broken). */
export function homeRackKey(crate: string, items: ReadonlyArray<HomeRackItem>): string {
  return `${crate}:` + items.map((r) => `${lookKey(r.id, r.g, r.cond)}${r.broken ? '!' : ''}`).join(',');
}
