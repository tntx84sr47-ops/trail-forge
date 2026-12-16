/**
 * GFX-MIST: the water the mist lies on (pure, no three.js): the v2 rivers (their centre lines with the water surface)
 * and the lake (centre, level, radius and a test that a point is lake water: shared/world/water.ts waterAt); on the
 * family (v1) world the drawn lake and the W112 brooks (WORLD's world2/v1-mist-env.ts).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import type { MistEnv } from './mist-model.ts';
import { v1MistEnv } from './world2/v1-mist-env.ts';
import { tarnEnv } from './tarns-env.ts';
import { tarns } from './tarns-model.ts';

export function mistEnv(st: GameState): MistEnv | null {
  // the family (v1) world: its lake and W112 brooks (WORLD's v1MistEnv)
  if (st.worldV !== 2) return v1MistEnv(st);
  const c = createHeightContext(st.seed, st.mapId, 2);
  const w = c.world2;
  if (!w) return null;
  return {
    rivers: w.rivers,
    height: c.heightAt,
    half: 990,
    lake: { x: c.lake.x, z: c.lake.z, level: c.waterLevel, radius: c.lakeRadius, inLake: (x, z) => waterAt(c, x, z, 1.3).source === 'lake' },
    // GFX-TARNS T3: the tarns of the high ground (tarns() is memoised per world: the tarn layer's own search)
    pools: (() => { const e = tarnEnv(st); return e ? tarns(e, st.seed).map((t) => ({ x: t.x, z: t.z, level: t.level, r: t.r })) : []; })(),
  };
}
