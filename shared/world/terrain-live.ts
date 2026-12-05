/**
 * T-36 WE10b (pure part) — one game's live ground: the memoised base terrain plus its earthworks delta, with the
 * caches that read heights refreshed only where a committed project changed tiles. NOT wired into the game yet: the
 * create-game hook, the room broadcast and the client refresh need Lead approval (docs/world/WE10-EARTHWORKS-FEASIBILITY.md).
 *
 *  - `createLiveTerrain(base, delta)` returns a HeightContext of its own (same water, lake, camp and world2 as the
 *    base) whose heightAt is base + delta. The base context and its golden heights are never touched. With no tiles
 *    it returns exactly the base numbers. `ctx.heightAt` is ONE stable function for the life of the game: whoever
 *    copied it (the game's destructured `heightAt`, `game.heightAt`, client samplers) sees every later `apply`.
 *  - The delta is compiled to numeric tile keys, so a height read inside earthworks costs one Map lookup and a
 *    bilinear step, and a read outside every tile costs one bounding-box test (no string building per call).
 *  - `apply(next)` swaps in a newer delta (rev must grow), returns the keys of the tiles that changed and resets the
 *    nav-grid cells under them; `regroundInTiles` puts resource nodes / builds back on the new ground there.
 */
import type { HeightContext } from '../terrain.ts';
import { navInvalidateRect } from './path.ts';
import { decodeTile, DELTA_POSTS, DELTA_TILE, sanitizeDelta, type TerrainDelta } from './terrain-delta.ts';

const tileKey = (tx: number, tz: number) => (tx + 4096) * 8192 + (tz + 4096);

interface Compiled {
  tiles: Map<number, Int16Array>;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** `prev` = the delta compiled last time and its tiles: a tile whose base64 is unchanged is reused, not decoded again. */
function compile(d: TerrainDelta | null | undefined, prev: { d: TerrainDelta | null; c: Compiled | null } | null = null): Compiled | null {
  if (!d) return null;
  const tiles = new Map<number, Int16Array>();
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const [k, s] of Object.entries(d.tiles)) {
    const m = /^(-?\d+),(-?\d+)$/.exec(k);
    if (!m) continue;
    const tx = Number(m[1]);
    const tz = Number(m[2]);
    const t = prev?.d?.tiles[k] === s ? (prev.c?.tiles.get(tileKey(tx, tz)) ?? decodeTile(s)) : decodeTile(s);
    if (!t) continue; // a malformed tile reads as base ground (never throws on a save)
    tiles.set(tileKey(tx, tz), t);
    x0 = Math.min(x0, tx * DELTA_TILE);
    z0 = Math.min(z0, tz * DELTA_TILE);
    x1 = Math.max(x1, (tx + 1) * DELTA_TILE);
    z1 = Math.max(z1, (tz + 1) * DELTA_TILE);
  }
  return tiles.size ? { tiles, x0, z0, x1, z1 } : null;
}

/** Same numbers as `deltaAt`, read from the compiled tiles. */
function compiledAt(c: Compiled, x: number, z: number): number {
  if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) return 0;
  const tx = Math.floor(x / DELTA_TILE);
  const tz = Math.floor(z / DELTA_TILE);
  const t = c.tiles.get(tileKey(tx, tz));
  if (!t) return 0;
  const u = x - tx * DELTA_TILE;
  const v = z - tz * DELTA_TILE;
  const i = Math.min(DELTA_TILE - 1, Math.floor(u));
  const j = Math.min(DELTA_TILE - 1, Math.floor(v));
  const fu = u - i;
  const fv = v - j;
  const a = t[j * DELTA_POSTS + i]!;
  const b = t[j * DELTA_POSTS + i + 1]!;
  const cc = t[(j + 1) * DELTA_POSTS + i]!;
  const e = t[(j + 1) * DELTA_POSTS + i + 1]!;
  return ((a + (b - a) * fu) * (1 - fv) + (cc + (e - cc) * fu) * fv) / 100;
}

/** World-space rectangle of a tile key "tx,tz". */
export function tileRect(key: string): { x0: number; z0: number; x1: number; z1: number } {
  const [tx, tz] = key.split(',').map(Number) as [number, number];
  return { x0: tx * DELTA_TILE, z0: tz * DELTA_TILE, x1: (tx + 1) * DELTA_TILE, z1: (tz + 1) * DELTA_TILE };
}

/** Keys of tiles whose content differs between two deltas (added, removed or rewritten), sorted. */
export function changedTiles(prev: TerrainDelta | null | undefined, next: TerrainDelta | null | undefined): string[] {
  const a = prev?.tiles ?? {};
  const b = next?.tiles ?? {};
  const out = new Set<string>();
  for (const k of Object.keys(a)) if (a[k] !== b[k]) out.add(k);
  for (const k of Object.keys(b)) if (a[k] !== b[k]) out.add(k);
  return [...out].sort();
}

export interface LiveTerrain {
  /** The game's height context: base + delta. Pass it wherever the game used the base context. */
  readonly ctx: HeightContext;
  /** The delta currently applied (null = none). */
  readonly delta: TerrainDelta | null;
  /**
   * Apply a newer committed delta. Refuses (returns null, changes nothing) a delta for another world version or with
   * a rev not above the current one, so a stale or replayed frame can never roll the ground back.
   * Returns the changed tile keys; the nav cells under them are already reset.
   */
  apply(next: TerrainDelta): string[] | null;
  /**
   * Whole-world load (a save opened, a save code imported, a room snapshot restored): take this delta, or none,
   * whatever its rev, because the save IS the world. The input is untrusted and goes through `sanitizeDelta`; a
   * malformed delta or one for another world version leaves the base ground. Returns the changed tile keys; the nav
   * cells under them are reset.
   */
  load(d: unknown): string[];
}

export function createLiveTerrain(base: HeightContext, delta: TerrainDelta | null | undefined = null): LiveTerrain {
  const baseHeight = base.heightAt;
  let cur: TerrainDelta | null = delta && delta.base === 2 && base.world2 ? delta : null;
  let comp = compile(cur);
  const heightAt = (x: number, z: number) => (comp ? baseHeight(x, z) + compiledAt(comp, x, z) : baseHeight(x, z));
  const ctx: HeightContext = { ...base, heightAt };
  return {
    ctx,
    get delta() {
      return cur;
    },
    apply(next) {
      if (!base.world2 || next.v !== 1 || next.base !== 2 || next.rev <= (cur?.rev ?? 0)) return null;
      const keys = changedTiles(cur, next);
      comp = compile(next, { d: cur, c: comp }); // before `cur` moves on: reuse only tiles equal in both
      cur = next;
      for (const k of keys) {
        const r = tileRect(k);
        navInvalidateRect(ctx, r.x0, r.z0, r.x1, r.z1);
      }
      return keys;
    },
    load(d) {
      const clean = base.world2 ? sanitizeDelta(d) : null;
      // keep the caller's object when it was already clean (same bytes), so `delta` stays the state's own object
      const next = clean && JSON.stringify(clean) === JSON.stringify(d) ? (d as TerrainDelta) : clean;
      const keys = changedTiles(cur, next);
      comp = compile(next, { d: cur, c: comp });
      cur = next;
      for (const k of keys) {
        const r = tileRect(k);
        navInvalidateRect(ctx, r.x0, r.z0, r.x1, r.z1);
      }
      return keys;
    },
  };
}

/** Sets `y` to the current ground for every object standing inside one of the tiles; returns how many moved. */
export function regroundInTiles(objs: Iterable<{ x: number; y: number; z: number }>, heightAt: (x: number, z: number) => number, keys: readonly string[]): number {
  if (!keys.length) return 0;
  const rects = keys.map(tileRect);
  let n = 0;
  for (const o of objs) {
    for (const r of rects)
      if (o.x >= r.x0 && o.x <= r.x1 && o.z >= r.z0 && o.z <= r.z1) {
        const y = heightAt(o.x, o.z);
        if (y !== o.y) {
          o.y = y;
          n++;
        }
        break;
      }
  }
  return n;
}
