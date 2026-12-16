/**
 * GFX-TARNS: the ground rules (pure, no three.js): the v2 Moontrail ground (heightAt), the play square, off the roads,
 * the river banks and the lake bowl (WORLD's world2 model, read only; unlike okGround the high ground above the
 * regions' spawn heights is fine: that is where tarns lie), the camp, the villages and every other lane's keep circles
 * (homesteads-env.ts) plus the gatherable nodes.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { WORLD2_PLAY_HALF } from '@shared/world/model.ts';
import { LAKE_CLEAR_R, regionAt } from '@shared/world2-spawn.ts';
import { homeEnv } from './homesteads-env.ts';
import type { TarnEnv } from './tarns-model.ts';

/** Kept this far (m) off a road's edge and a river's water. */
const ROAD = 3, RIVER = 5;

export function tarnEnv(st: GameState): TarnEnv | null {
  if (st.worldV !== 2 || st.mapId !== 'moontrail') return null;
  const c = createHeightContext(st.seed, 'moontrail', 2);
  const w = c.world2;
  if (!w) return null;
  const half = WORLD2_PLAY_HALF - 12;
  const keep = [...(homeEnv(st)?.keep ?? [])];
  for (const n of st.resources ?? []) keep.push({ x: n.x, z: n.z, r: 2.5 });
  return {
    height: c.heightAt,
    ok: (x, z) => {
      if (Math.abs(x) > half || Math.abs(z) > half) return false;
      if (Math.hypot(x - c.lake.x, z - c.lake.z) < LAKE_CLEAR_R) return false;
      const rd = w.roadAt(x, z);
      if (rd && rd.d < rd.road.halfWidth + ROAD) return false;
      const rv = w.riverAt(x, z);
      return !(rv && rv.d < rv.river.width / 2 + RIVER);
    },
    region: (x, z) => regionAt(x, z),
    camp: c.camp,
    keep,
    villages: st.villages.map((v) => ({ x: v.center.x, z: v.center.z, r: v.radius })),
  };
}
