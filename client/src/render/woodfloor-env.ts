/**
 * GFX-WOODFLOOR: the ground rules of the forest floor (pure, no three.js; render/woodfloor.ts and the tests use it):
 * where a v2 Moontrail world may grow a tree (world2-spawn okGround with the world's villages), how wooded it is
 * (region-trees densityAt, the field the groves and the map woods follow), its region, and the keep circles every
 * other lane's things round the villages and the finds already have (homesteads-env.ts), plus the Meadow fields and the
 * villages' worked ring (gardens, orchards, walls) left as open ground.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { densityAt, treeCtx } from '@shared/world/region-trees.ts';
import { okGround, regionAt } from '@shared/world2-spawn.ts';
import { homeEnv } from './homesteads-env.ts';
import { lotRing } from './homesteads-model.ts';
import type { FloorEnv } from './woodfloor-model.ts';
import { v1FloorEnv } from './world2/v1-countryside-env.ts'; // ==== WORLD ==== W122 V1-COUNTRYSIDE

/** Beyond the homestead ring's outer edge the walls run on this far (homesteads-model WALLS.beyond) plus a margin. */
const VILLAGE_OPEN = 24;

export function floorEnv(st: GameState): FloorEnv | null {
  if (st.worldV !== 2 && st.mapId === 'moontrail') return v1FloorEnv(st); // ==== WORLD ==== W122: the family (v1) woods get their floor too
  if (st.worldV !== 2 || st.mapId !== 'moontrail') return null;
  const c = createHeightContext(st.seed, 'moontrail', 2);
  if (!c.world2) return null;
  const villages = st.villages.map((v) => ({ center: v.center, radius: v.radius }));
  const ctx = treeCtx(st.seed, c, villages);
  const h = homeEnv(st);
  const open = villages.map((v) => ({ x: v.center.x, z: v.center.z, r: lotRing(v.radius)[1] + VILLAGE_OPEN }));
  return {
    ok: (x, z) => okGround(ctx, x, z) && !(h?.blocked?.(x, z) ?? false) && !open.some((o) => Math.hypot(o.x - x, o.z - z) < o.r),
    density: (x, z) => densityAt(st.seed, x, z),
    region: (x, z) => regionAt(x, z),
    camp: c.camp,
    keep: h?.keep ?? [],
  };
}
