/**
 * T-33 T33c — which trees grow where in a v2 Moontrail world, from the region packs (data/regions/*.json `trees`).
 * The decorative forest (client/src/render/glb-forest.ts) keeps its five instanced templates, so no draw call is
 * added. In v2 those five are pine, birch, a broadleaf (CommonTree: the packs' oak / alder / live oak), a bush and a
 * rock. Each region picks among them with its own weights and has its own density: dense pines with mossed rocks in
 * the forest, a few oaks and birches on the open meadow, spruce-like pines among rock on the ridge, birch / alder by
 * the lake, broadleaf and scrub on the lighthouse coast (Moontrail has no palms; the pack's palms are for Florida).
 *
 * Before T33c the decorative forest used the v1 height band (5.5–22 m) everywhere, so the v2 forest and ridge, which
 * lie higher, had no decorative trees at all. Placement now uses the same ground rule as v2 spawning (okGround: not on
 * a trail, not in a river, not in a village, the region's own height band, not a cliff), with a small camp core.
 * Pure and deterministic (the caller passes its own seeded random numbers).
 */
import { noise2, type HeightContext } from '../terrain.ts';
import { okGround, regionAt, type RegionId, type World2Ctx } from '../world2-spawn.ts';

export type TreeTemplate = 'pine' | 'birch' | 'broadleaf' | 'bush' | 'rock';

export interface RegionTrees {
  /** Pack tree names this region shows, as the pack lists them (for docs and tests). */
  pack: readonly string[];
  /** Weights of the five templates. */
  mix: Readonly<Record<TreeTemplate, number>>;
  /** Chance a candidate spot here gets a tree (0..1): how wooded the region looks. */
  density: number;
}

/** Region tables. `wild` (land between the authored polygons) keeps the old mix. Numbers are proposals. */
export const REGION_TREES: Readonly<Record<RegionId, RegionTrees>> = {
  lake: { pack: ['birch', 'pine', 'alder'], mix: { birch: 4, pine: 2, broadleaf: 3, bush: 2, rock: 0.4 }, density: 0.55 },
  forest: { pack: ['pine', 'spruce', 'birch', 'fallen_oak'], mix: { pine: 7, birch: 2, broadleaf: 1, bush: 1.5, rock: 1.2 }, density: 1 },
  meadow: { pack: ['oak', 'birch', 'windbreak'], mix: { broadleaf: 5, birch: 2, pine: 0.5, bush: 2, rock: 0.3 }, density: 0.22 },
  ridge: { pack: ['spruce', 'pine', 'dead_snag'], mix: { pine: 5, rock: 3, birch: 0.3, broadleaf: 0, bush: 0.6 }, density: 0.45 },
  lighthouse: { pack: ['royal_palm', 'sabal', 'mangrove', 'live_oak'], mix: { broadleaf: 4, bush: 3, pine: 1, rock: 1, birch: 0 }, density: 0.35 },
  // the open land between the authored regions (half the map): scattered trees, so the regions read as places
  wild: { pack: [], mix: { pine: 4, birch: 3, broadleaf: 2, bush: 2, rock: 1 }, density: 0.15 },
};

/** Pack tree names → template (every name in the packs' `trees` is covered; the test checks it). */
export const PACK_TREE_TEMPLATE: Readonly<Record<string, TreeTemplate>> = {
  pine: 'pine',
  spruce: 'pine',
  birch: 'birch',
  alder: 'broadleaf',
  oak: 'broadleaf',
  fallen_oak: 'broadleaf',
  windbreak: 'broadleaf',
  live_oak: 'broadleaf',
  mangrove: 'broadleaf',
  dead_snag: 'pine',
  royal_palm: 'broadleaf',
  sabal: 'broadleaf',
};

/** The camp keeps its own grove rings; v2 placement only stays this far from the tent pad (m). */
export const TREE_CAMP_CORE = 10;

/** Ground context for tree placement in a v2 world (villages place their own trees). */
export function treeCtx(seed: number, c: HeightContext, villages: readonly { center: { x: number; z: number }; radius: number }[]): World2Ctx {
  return { seed, mapId: 'moontrail', heightAt: c.heightAt, camp: c.camp, lake: c.lake, villages, coreRadius: TREE_CAMP_CORE };
}

const pick = (mix: Readonly<Record<TreeTemplate, number>>, u: number): TreeTemplate => {
  const keys = Object.keys(mix) as TreeTemplate[];
  const total = keys.reduce((a, k) => a + mix[k], 0);
  let t = u * total;
  for (const k of keys) {
    t -= mix[k];
    if (t <= 0 && mix[k] > 0) return k;
  }
  return keys.find((k) => mix[k] > 0)!;
};

/**
 * The tree at a candidate spot, or null: `uDensity` decides whether this region wants a tree here, `uKind` which one.
 * Both are the caller's seeded random numbers in [0, 1).
 */
export function regionTreeAt(ctx: World2Ctx, x: number, z: number, uDensity: number, uKind: number): TreeTemplate | null {
  if (!okGround(ctx, x, z)) return null;
  if (uDensity >= densityAt(ctx.seed, x, z)) return null; // MAP-REAL-8: natural edges
  return pick(REGION_TREES[regionAt(x, z)].mix, uKind);
}

/**
 * MAP-REAL-8 «forest edges»: how wooded a spot is (0..1). Real woods do not stop on a surveyor's line: the region
 * densities are blurred over EDGE_M (centre ×2 + 8 samples on a ring), so a forest thins out into the meadow over
 * ~40–60 m, and a low-frequency noise (two octaves, ~140 m and ~55 m) adds clearings inside and tongues of trees
 * outside. Mean factor ≈ 1, so each region keeps its overall density. Used by the 3D forest (regionTreeAt, grove
 * centres) and by the map woods (map-woods.ts), so the map and the world keep matching. Pure and deterministic.
 */
export const EDGE_M = 45;
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);
export function densityAt(seed: number, x: number, z: number): number {
  let sum = REGION_TREES[regionAt(x, z)].density * 2;
  for (const [cx, cz] of RING) sum += REGION_TREES[regionAt(x + cx * EDGE_M, z + cz * EDGE_M)].density;
  const base = sum / 10;
  const s = (seed ^ 0x6f0e57) | 0;
  const n = 0.65 * noise2(x / 140, z / 140, s) + 0.35 * noise2(x / 55, z / 55, s + 7);
  return Math.max(0, Math.min(1, base * (0.45 + 1.1 * n)));
}

/**
 * MAP-REAL-9 «family-world woods»: the v1 world (no regions) gets woods and clearings instead of a uniform scatter —
 * two octaves of low-frequency noise (~120 m and ~45 m) through a soft threshold: groves of trees with open glades
 * between them, plus a thin 8 % of lone trees everywhere. Used by the v1 decorative forest (client glb-forest.ts) to
 * accept a spot, and by the v1 map woods, so the family map shows where the trees really stand. Pure, deterministic.
 */
export const V1_LONE_TREES = 0.08;
export function v1WoodsDensity(seed: number, x: number, z: number): number {
  const s = (seed ^ 0x3c51a9) | 0;
  const n = 0.6 * noise2(x / 120, z / 120, s) + 0.4 * noise2(x / 45, z / 45, s + 3);
  const t = Math.max(0, Math.min(1, (n - 0.4) / 0.22));
  return V1_LONE_TREES + (1 - V1_LONE_TREES) * t * t * (3 - 2 * t);
}

/**
 * MAP-REAL-10: the v1 decorative forest's tree count. The quality count (70 software … 220 ultra) was spent almost
 * entirely on the five camp rings (up to 110 trees), so the groves of v1WoodsDensity had only a handful of trees
 * and the map showed woods where hardly any stood. v1 now places 3× the quality count (instanced: draw calls do not
 * change, only instance counts; far trees are impostors on medium and up), at most 600 — the v1 square is a quarter
 * of the v2 one, whose forest is 500–1400.
 */
export const V1_FOREST_MUL = 3;
export const V1_FOREST_MAX = 600;
export function v1ForestCount(qualityCount: number): number {
  return Math.min(V1_FOREST_MAX, Math.max(qualityCount, Math.round(qualityCount * V1_FOREST_MUL)));
}
