/**
 * GFX-CRAGS: the ground rules (pure, no three.js; render/crags.ts and the tests use it): the v2 Moontrail ground
 * (heightAt), where a thing may stand (world2-spawn okGround with the world's villages: the play area, off roads, river
 * banks, villages and the lake bowl), the wood density (region-trees densityAt), the camp, and every other lane's keep
 * circles (homesteads-env.ts) plus the gatherable nodes, so no crag swallows a tree or an ore rock you can mine.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { densityAt, treeCtx } from '@shared/world/region-trees.ts';
import { okGround, regionAt } from '@shared/world2-spawn.ts';
import { homeEnv } from './homesteads-env.ts';
import type { CragEnv } from './crags-model.ts';

export function cragEnv(st: GameState): CragEnv | null {
  if (st.worldV !== 2 || st.mapId !== 'moontrail') return null;
  const c = createHeightContext(st.seed, 'moontrail', 2);
  if (!c.world2) return null;
  const villages = st.villages.map((v) => ({ center: v.center, radius: v.radius }));
  const ctx = treeCtx(st.seed, c, villages);
  const keep = [...(homeEnv(st)?.keep ?? [])];
  for (const n of st.resources ?? []) keep.push({ x: n.x, z: n.z, r: 2.5 });
  return {
    height: c.heightAt,
    ok: (x, z) => okGround(ctx, x, z),
    density: (x, z) => densityAt(st.seed, x, z),
    camp: c.camp,
    keep,
    region: (x, z) => regionAt(x, z),
  };
}
