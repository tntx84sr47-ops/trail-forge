/**
 * GFX-42c (ITEMS/GFX): a fresh repair shows, then weathers in. When a workbench is mended (repair.ts `sdur` goes up) or a
 * wooden wall, door, gate or crate gets its hp back (buildRepair), new boards are nailed on: pale, fresh-cut wood that
 * stands out against the old grey-brown, then darkens to match over FRESH_S seconds. The game keeps no repair time, so
 * the client notices the rise itself (FreshTracker): purely a look, nothing saved, a reload simply shows it weathered in.
 * Pure model, without three.
 */
import type { PlacedBuild } from '@shared/types.ts';
import { BUILDABLES } from '@shared/data.ts';
import { hpOf } from '@shared/building.ts';
import { isStation, stationDur } from '@shared/repair.ts';
import { DAMAGE_PIECES } from './build-damage-model.ts';

/** Seconds until new wood has weathered in to the old (real time). */
export const FRESH_S = 240;
/** Freshly mended pieces drawn at once (the newest). */
export const FRESH_MAX = 8;
/** Boards per piece at most (a wall: two on each face). */
export const BOARDS_MAX = 4;
/** Fresh-cut pine and the weathered wood it fades to (sRGB). */
export const FRESH_RGB = [0.86, 0.71, 0.49] as const;
export const OLD_RGB = [0.49, 0.33, 0.2] as const;

/** A box in piece-local metres (origin on the ground under the piece centre, front = +z), and its size. */
export type Board = { x: number; y: number; z: number; sx: number; sy: number; sz: number };

/** What a repair raises for this piece (station durability, or hp of a wooden plain piece); null = not tracked. */
export function mendValue(b: PlacedBuild): number | null {
  if (b.native || b.villageBuildingType || (b.stage && b.stage !== 'done')) return null;
  if (isStation(b)) return stationDur(b);
  if (DAMAGE_PIECES.has(b.id) && b.mat === 'wood') return hpOf(b);
  return null;
}

/**
 * Notices repairs between frames: a piece whose mend value rises is fresh from that moment. The first sight of a piece
 * only records it (a new build is not a repair); pieces that are gone or have weathered in are forgotten.
 */
export class FreshTracker {
  private last = new Map<string, number>();
  /** uid → when its repair was noticed (s). */
  readonly at = new Map<string, number>();

  /** Returns true when the set of fresh pieces changed. */
  update(builds: ReadonlyArray<PlacedBuild> | undefined, now: number): boolean {
    let changed = false;
    const seen = new Set<string>();
    for (const b of builds ?? []) {
      const v = mendValue(b);
      if (v === null) continue;
      seen.add(b.uid);
      const prev = this.last.get(b.uid);
      if (prev !== undefined && v > prev + 1e-6) {
        this.at.set(b.uid, now);
        changed = true;
      }
      this.last.set(b.uid, v);
    }
    for (const uid of [...this.last.keys()]) if (!seen.has(uid)) this.last.delete(uid);
    for (const [uid, t] of [...this.at]) {
      if (!seen.has(uid) || now - t >= FRESH_S) {
        this.at.delete(uid);
        changed = true;
      }
    }
    return changed;
  }

  /** The fresh pieces, newest first, at most FRESH_MAX, with how far they have weathered (0 = just mended, 1 = done). */
  fresh(now: number): { uid: string; age: number }[] {
    return [...this.at]
      .map(([uid, t]) => ({ uid, age: Math.max(0, Math.min(1, (now - t) / FRESH_S)) }))
      .sort((a, b) => a.age - b.age || a.uid.localeCompare(b.uid))
      .slice(0, FRESH_MAX);
  }
}

/** New wood colour at `age` (0..1): pale at first, most of the change in the first half (sun and rain act fast). */
export function freshRgb(age: number): [number, number, number] {
  const k = 1 - (1 - Math.max(0, Math.min(1, age))) ** 2;
  return [0, 1, 2].map((i) => FRESH_RGB[i]! + (OLD_RGB[i]! - FRESH_RGB[i]!) * k) as [number, number, number];
}

/** The new boards on a mended piece: two planks across a bench top, two battens on each big face of a wall/door/gate/crate. */
export function freshBoards(b: PlacedBuild): Board[] {
  const def = BUILDABLES.find((d) => d.id === b.id);
  if (!def) return [];
  const [w, h, d] = def.size as [number, number, number];
  if (isStation(b)) {
    // Across the top where the broken-out holes were (GFX-42a), proud of the slab by a board's thickness.
    return [-0.2, 0.17].map((f) => ({ x: 0, y: h + 0.011, z: d * f, sx: w * 0.94, sy: 0.022, sz: d * 0.26 }));
  }
  const t = 0.022;
  const face = b.id === 'crate' ? d * 0.455 : d / 2;
  const fw = b.id === 'crate' ? w * 0.9 : w;
  const out: Board[] = [];
  for (const side of [1, -1]) {
    for (const f of [-0.24, 0.2]) out.push({ x: fw * f * side, y: h / 2, z: side * (face + t / 2), sx: Math.min(0.16, fw * 0.14), sy: h * 0.86, sz: t });
  }
  return out;
}
