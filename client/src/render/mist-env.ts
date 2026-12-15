/**
 * GFX-MIST: the water the mist lies on (pure, no three.js): the v2 rivers (their centre lines with the water surface)
 * and the lake (centre, level, radius and a test that a point is lake water: shared/world/water.ts waterAt).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import type { MistEnv } from './mist-model.ts';

export function mistEnv(st: GameState): MistEnv | null {
  if (st.worldV !== 2) return null;
  const c = createHeightContext(st.seed, st.mapId, 2);
  const w = c.world2;
  if (!w) return null;
  return {
    rivers: w.rivers,
    height: c.heightAt,
    half: 990,
    lake: { x: c.lake.x, z: c.lake.z, level: c.waterLevel, radius: c.lakeRadius, inLake: (x, z) => waterAt(c, x, z, 1.3).source === 'lake' },
  };
}
