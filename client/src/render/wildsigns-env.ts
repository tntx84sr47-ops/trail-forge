/**
 * GFX-WILDSIGNS: the ground rules (pure, no three.js): the river data and keep circles of GFX-RIVERBANKS (bankEnv:
 * rivers, bridges, roads, the lake, every other lane's keep circles) plus the ground and where a thing may stand
 * (world2-spawn okGround with the world's villages); S2 adds the wood density, the region, the camp and the worked
 * ground (Meadow fields, the mill: homesteads-env blocked).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { densityAt, treeCtx } from '@shared/world/region-trees.ts';
import { okGround, regionAt } from '@shared/world2-spawn.ts';
import { homeEnv } from './homesteads-env.ts';
import { bankEnv } from './riverbanks-env.ts';
import type { WildEnv } from './wildsigns-model.ts';
import { v1WildEnv } from './world2/v1-countryside-env.ts'; // ==== WORLD ==== W122 V1-COUNTRYSIDE

export function wildEnv(st: GameState): WildEnv | null {
  if (st.worldV !== 2 && st.mapId === 'moontrail') return v1WildEnv(st); // ==== WORLD ==== W122: molehills and anthills on the family (v1) world too
  const b = bankEnv(st);
  if (!b || st.mapId !== 'moontrail') return null;
  const c = createHeightContext(st.seed, 'moontrail', 2);
  const villages = st.villages.map((v) => ({ center: v.center, radius: v.radius }));
  const ctx = treeCtx(st.seed, c, villages);
  const home = homeEnv(st);
  return {
    ...b,
    height: c.heightAt,
    ok: (x, z) => okGround(ctx, x, z),
    density: (x, z) => densityAt(st.seed, x, z),
    region: (x, z) => regionAt(x, z),
    camp: c.camp,
    blocked: (x, z) => home?.blocked?.(x, z) ?? false,
  };
}
