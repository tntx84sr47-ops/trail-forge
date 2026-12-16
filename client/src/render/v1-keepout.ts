/**
 * GFX-FAMILY-LAND F3 (LIVEOPS): the circles the v1 windfall keeps off (pure, no three.js; any v1 layer may read it): every
 * other LIVEOPS site (liveops-sites.ts: hearths, woodcutters' clearings, bee yards, folds, monuments, ruins, meadows…)
 * and the ponds with their banks, from the same v1 ground rules the other layers read (v1-wood-env.ts), so a fallen
 * trunk never lies across a woodcutter's stack or in a pond. Cached per world, trees and builds.
 */
import type { GameState } from '@shared/types.ts';
import { liveopsSites, type Site } from './liveops-sites.ts';
import { ponds } from './ponds-model.ts';
import { wallEnv } from './quarry-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import type { TreeIndex } from './windthrow-model.ts';

/** Kept this far (m) beyond a site's circle and a pond's shore. */
export const V1_KEEPOUT_MARGIN = 2;

const cache = new WeakMap<TreeIndex, Map<string, Site[]>>();

export function v1Keepout(st: GameState, trees: TreeIndex): Site[] {
  const key = `${st.seed}|${st.mapId}|${st.builds?.length ?? 0}`;
  let byKey = cache.get(trees);
  if (!byKey) cache.set(trees, (byKey = new Map()));
  const hit = byKey.get(key);
  if (hit) return hit;
  const env = v1WoodEnv(st);
  let out: Site[] = [];
  if (env) {
    const fields = wallEnv(st)?.fields ?? [];
    const s = liveopsSites(env, st.seed, trees, fields);
    out = [
      ...s.all.map((q) => ({ x: q.x, z: q.z, r: q.r + V1_KEEPOUT_MARGIN })),
      ...ponds(env, st.seed, trees, s.all, fields, s.meadows, s.shielings).map((p) => ({ x: p.x, z: p.z, r: Math.max(p.r, ...p.radii) + V1_KEEPOUT_MARGIN })),
    ];
  }
  byKey.set(key, out);
  return out;
}

/** Is (x, z) inside any of the circles? */
export function inKeepout(sites: readonly Site[], x: number, z: number, pad = 0): boolean {
  return sites.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + pad);
}
