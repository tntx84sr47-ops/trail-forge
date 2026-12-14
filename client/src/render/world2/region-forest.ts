/**
 * T-33 T33c — the decorative forest of a v2 Moontrail world by region (shared/world/region-trees.ts). The GLB forest
 * (render/glb-forest.ts) asks here for its templates and positions: the same five instanced templates as before
 * (so the same draw calls), with the broadleaf CommonTree in place of the low plant (undergrowth is drawn on its own).
 * About a third of the trees ring the camp (the first view stays wooded); the rest spread over the map where each
 * region wants them: dense pines in the forest, sparse oaks on the meadow, pines among rock on the ridge.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { densityAt, regionTreeAt, treeCtx, type TreeTemplate } from '@shared/world/region-trees.ts';
import { regionAt } from '@shared/world2-spawn.ts';
import { treeCull } from './sector-cull.ts';

type Spec = { url: string; weight: number; scale: [number, number] };

const n = (f: string) => `./assets/nature/${f}`;
const SPEC: Record<TreeTemplate, Spec> = {
  pine: { url: n('PineTree_1.glb'), weight: 4, scale: [1.15, 1.7] },
  birch: { url: n('BirchTree_1.glb'), weight: 3, scale: [1.0, 1.45] },
  broadleaf: { url: n('CommonTree_1.glb'), weight: 2, scale: [1.0, 1.5] },
  bush: { url: n('Bush_1.glb'), weight: 2, scale: [0.85, 1.25] },
  rock: { url: n('Rock_1.glb'), weight: 1, scale: [0.8, 1.3] },
};

/** Share of the trees placed near the camp (inside CAMP_RING_M). */
const CAMP_SHARE = 0.15;
/**
 * The v2 map is 2.2 km wide, four times the old forest's square, and its forest and ridge were bare: v2 places this
 * many times the quality's tree count. Far trees are impostors (one draw call for all of them) on medium and up;
 * on low every tree is a full mesh, so low gets a smaller factor. Draw calls do not change, only instance counts.
 */
export function world2TreeFactor(quality: string | undefined): number {
  return quality === 'low' ? 4 : 6;
}
/** At least this many decorative trees in a v2 world (low-poly GLBs: ~0.1 M triangles more on low, measured). */
export const WORLD2_TREES_MIN = 500;
/** And at most this many (impostor update cost, memory). */
export const WORLD2_TREES_MAX = 1400;
const CAMP_RING_M = 160;
/** Tree draw distance where there are no impostors (v2 Low, battery saver): the far groves are left to the fog. */
export const LOW_TREES_M = 260;
/**
 * QUEUE-WORLD-4 W12: on Low / battery saver, cells farther than this draw every second tree, and beyond 2.5x this every
 * third (sector-cull THIN3_MUL). Nothing changes inside it (the queue asks for no pop-in inside 25 m).
 */
export const LOW_THIN_M = 40;
/** Play area half extent for the rest (the v2 map's walkable square). */
const SPREAD = 1060;

/** v2 Moontrail: the five templates for the decorative forest; null = not a v2 Moontrail world (old behaviour). */
export function world2ForestSpecs(game: Game): Spec[] | null {
  if (game.state.worldV !== 2 || game.state.mapId === 'florida') {
    treeCull.maxDist = null;
    treeCull.thinDist = null;
    return null;
  }
  // no impostors on Low / battery saver (render/quality.ts): full-mesh trees stop at LOW_TREES_M (read live: quality can change)
  const lowTier = () => game.state.quality === 'low' || game.state.batterySaver;
  treeCull.maxDist = () => (lowTier() ? LOW_TREES_M : Infinity);
  // W12: beyond LOW_THIN_M every second tree of a cell, beyond 2.5x every third (groves keep their outline)
  treeCull.thinDist = () => (lowTier() ? LOW_THIN_M : Infinity);
  return Object.values(SPEC);
}

export const regionForestStats: { placed: number; byRegion: Record<string, number>; byTemplate: Record<string, number> } = { placed: 0, byRegion: {}, byTemplate: {} };

/**
 * Fill the forest buckets (url → instance matrices) for a v2 Moontrail world; returns how many trees were placed.
 * `templates` holds the urls that loaded (a missing GLB is skipped, as before).
 */
export function fillWorld2Forest(
  game: Game,
  count: number,
  rnd: () => number,
  templates: ReadonlyMap<string, unknown>,
  buckets: Map<string, THREE.Matrix4[]>,
  dummy: THREE.Object3D,
): number {
  const st = game.state;
  const c = createHeightContext(st.seed, st.mapId, 2);
  const ctx = treeCtx(st.seed, c, st.villages.map((v) => ({ center: v.center, radius: v.radius })));
  regionForestStats.placed = 0;
  regionForestStats.byRegion = {};
  regionForestStats.byTemplate = {};
  let placed = 0;
  count = Math.min(WORLD2_TREES_MAX, Math.max(WORLD2_TREES_MIN, Math.round(count * world2TreeFactor(st.quality))));
  const near = Math.floor(count * CAMP_SHARE);
  /** `uDensity` 0 = always (a grove member); otherwise the region's density decides. */
  const tryAt = (x: number, z: number, uDensity = rnd()): void => {
    const t = regionTreeAt(ctx, x, z, uDensity, rnd());
    if (!t) return;
    const spec = SPEC[t];
    if (!templates.has(spec.url)) return;
    const s = spec.scale[0] + rnd() * (spec.scale[1] - spec.scale[0]);
    dummy.position.set(x, game.heightAt(x, z), z);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    buckets.get(spec.url)?.push(dummy.matrix.clone());
    placed++;
    regionForestStats.byTemplate[t] = (regionForestStats.byTemplate[t] ?? 0) + 1;
    const r = regionAt(x, z);
    regionForestStats.byRegion[r] = (regionForestStats.byRegion[r] ?? 0) + 1;
  };
  let guard = 0;
  while (placed < near && guard++ < near * 60) {
    const a = rnd() * Math.PI * 2;
    const d = 14 + Math.sqrt(rnd()) * (CAMP_RING_M - 14);
    tryAt(st.camp.x + Math.sin(a) * d, st.camp.z + Math.cos(a) * d);
  }
  // groves: a centre where the region wants trees (its density), then a clump round it; a forest is many big groves,
  // the meadow a few small windbreak clumps, the ridge scattered pines among rock
  guard = 0;
  while (placed < count && guard++ < count * 40) {
    const gx = (rnd() * 2 - 1) * SPREAD, gz = (rnd() * 2 - 1) * SPREAD;
    const density = densityAt(st.seed, gx, gz); // MAP-REAL-8: grove centres follow the natural forest edges too
    if (rnd() >= density) continue;
    const size = 3 + Math.floor(density * 9 * (0.6 + rnd() * 0.8));
    const spread = 7 + density * 12;
    for (let k = 0; k < size && placed < count; k++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * spread;
      tryAt(gx + Math.sin(a) * d, gz + Math.cos(a) * d, 0);
    }
  }
  regionForestStats.placed = placed;
  return placed;
}

if (typeof window !== 'undefined') (window as unknown as { __tfRegionForest?: unknown }).__tfRegionForest = regionForestStats;
