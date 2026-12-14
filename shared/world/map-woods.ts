/**
 * WORLD MAP-REAL-5, pure: how wooded a v2 map pixel is (0..1), for the woodland green and canopy dots of the world map
 * relief. The same numbers the 3D forest places its trees by (shared/world/region-trees.ts): the tree density
 * (MAP-REAL-8: region densities with natural, blurred and noisy edges),
 * and nothing where a tree may not stand (okGround: trails, rivers and their banks, villages, the camp core, the open
 * lake, cliffs, above the region's tree line). So a forest on the map is a forest in the world, and a trail through it
 * shows as a clear line.
 */
import { okGround, type World2Ctx } from '../world2-spawn.ts';
import { densityAt, v1WoodsDensity } from './region-trees.ts';

/** MAP-REAL-8: the same natural-edge density as the 3D forest (densityAt), 0 where a tree may not stand. */
export function woodsCoverAt(ctx: World2Ctx, x: number, z: number): number {
  const d = densityAt(ctx.seed, x, z);
  if (d <= 0.02) return 0;
  return okGround(ctx, x, z) ? d : 0;
}

/**
 * Cover sampled on a coarser grid of `cell` m (memoised): woods are a region-scale pattern, so the world map relief
 * asks okGround once per 2 × 2 pixels instead of every pixel (a quarter of the cost on a phone).
 */
export function coarseWoods(f: (x: number, z: number) => number, cell: number): (x: number, z: number) => number {
  const memo = new Map<number, number>();
  return (x, z) => {
    const i = Math.floor(x / cell);
    const j = Math.floor(z / cell);
    const key = (i + 32768) * 65536 + (j + 32768);
    let v = memo.get(key);
    if (v === undefined) {
      v = f((i + 0.5) * cell, (j + 0.5) * cell);
      memo.set(key, v);
    }
    return v;
  };
}

/** MAP-REAL-9: v1 map woods — the v1 forest's own rule: the 5.5–22 m band, off the lake and the camp core. */
export function v1WoodsCoverAt(
  seed: number,
  heightAt: (x: number, z: number) => number,
  camp: { x: number; z: number },
  lake: { x: number; z: number },
  x: number,
  z: number,
): number {
  if (Math.hypot(x - camp.x, z - camp.z) < 10 || Math.hypot(x - lake.x, z - lake.z) < 98) return 0;
  const y = heightAt(x, z);
  if (y < 5.5 || y > 22) return 0;
  return v1WoodsDensity(seed, x, z);
}
