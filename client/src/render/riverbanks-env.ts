/**
 * GFX-RIVERBANKS: the river data and the ground rules (pure, no three.js; render/riverbanks.ts and the tests use it):
 * the world's rivers and bridges, the swim pool and the diving stone, the road crossings, the lake (river mouths), and
 * every other lane's keep circles (homesteads-env.ts).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { divingStone } from '@shared/world/diving-stone.ts';
import { bankR } from '@shared/world/croc-shore.ts';
import { homeEnv } from './homesteads-env.ts';
import type { BankEnv } from './riverbanks-model.ts';

export function bankEnv(st: GameState): BankEnv | null {
  if (st.worldV !== 2) return null;
  const c = createHeightContext(st.seed, st.mapId, 2);
  const w = c.world2;
  if (!w) return null;
  const keep = [...(homeEnv(st)?.keep ?? [])];
  if (w.pool) keep.push({ x: w.pool.x, z: w.pool.z, r: w.pool.r + 3 });
  const ds = divingStone(w);
  if (ds) keep.push({ x: ds.x, z: ds.z, r: 5 });
  return {
    rivers: w.rivers,
    bridges: w.bridges,
    keep,
    road: (x, z) => !!w.roadAt(x, z),
    inLake: (x, z) => waterAt(c, x, z, 1.3).source === 'lake',
    lake: { x: c.lake.x, z: c.lake.z, level: c.waterLevel, bank: (a) => bankR({ lake: c.lake, lakeRadius: c.lakeRadius, waterLevel: c.waterLevel, heightAt: c.heightAt }, a) },
  };
}
