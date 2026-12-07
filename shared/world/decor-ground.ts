/**
 * QUEUE-WORLD-4 W13 (2) — v2 decor stands on the ground the family shaped. Earthworks (WE10, off for now: owner
 * decision batch 1) change tiles of the live terrain; decor that took its height from the base terrain would then float
 * or sink. Decor reads its height here: the base height plus the world's committed terrain delta (the same
 * `withTerrainDelta` the game's live terrain uses), cached per terrain context and delta rev.
 *
 * Used by the region props (props drawn from `propsGrounded`) and the find stakes (game.heightAt, already live).
 * The decorative forest takes heights once when it is built (a rebuild after an earthwork is the UI stage's job).
 */
import type { GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { withTerrainDelta } from './terrain-delta.ts';
import { propsClear, type RegionProp } from './region-props.ts';

type HeightFn = (x: number, z: number) => number;
const cache = new WeakMap<HeightContext, { rev: number; tiles: number; at: HeightFn }>();

/** The height decor should stand at: base terrain + the world's committed earthworks (base terrain if none). */
export function decorHeightAt(state: GameState, base: HeightContext): HeightFn {
  const d = state.terrainDelta;
  const tiles = d ? Object.keys(d.tiles).length : 0;
  if (!d || !tiles) return base.heightAt;
  const hit = cache.get(base);
  if (hit && hit.rev === d.rev && hit.tiles === tiles) return hit.at;
  const at = withTerrainDelta(base.heightAt, d);
  cache.set(base, { rev: d.rev, tiles, at });
  return at;
}

/** The region props of this world (propsClear), each standing on the live ground. */
export function propsGrounded(state: GameState, base: HeightContext): RegionProp[] {
  const props = propsClear(state, base);
  const at = decorHeightAt(state, base);
  if (at === base.heightAt) return props;
  return props.map((p) => ({ ...p, y: at(p.x, p.z) }));
}
