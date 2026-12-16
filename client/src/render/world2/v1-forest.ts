/**
 * WORLD W124 V1-WOODS — the family (v1) world's woods as real woods (pure: no three.js). Until now the v1 forest was at
 * most 600 trees (MAP-REAL-10) scattered one by one over the map by the MAP-REAL-9 woods field, so a «wood» on the map
 * was a few lone trees on the ground (about 210 near the camp on software GL). Here the v1 forest is planted the way the
 * v2 one is (region-forest.ts): grove centres where the woods field is dense, then a clump round each centre, at a budget
 * of the quality's tree count times V1_WOODS.factor (instanced: draw calls stay the same, far trees are impostors).
 * glb-forest places the points through its own checks (height band, the lake, the brook water); this plan keeps the
 * camp, the villages, player builds and farms and the footpaths clear, so no tree ever grows into a family's house.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1WoodsDensity } from '@shared/world/region-trees.ts';
import { pathEdgeDist } from '@shared/world/v1-brook-banks.ts';
import { v1Paths } from '@shared/world/v1-paths.ts';

export const V1_WOODS = {
  /** Trees = the quality's count × factor (low and battery: lowFactor), clamped to min..max. */
  factor: 5,
  lowFactor: 3,
  min: 420,
  max: 1000,
  /** Grove centres within ± this of the origin (m; the v1 ground is ±800, its play square smaller). */
  spread: 600,
  /** Kept clear: the camp (its own rings stay as they are), village edges, builds / farms, footpath edges (m). */
  campClear: 30,
  villageClear: 6,
  builtClear: 7,
  pathClear: 2,
  /** A grove: 3 + density·groveN·(0.6..1.4) trees within 8 + density·groveR m of its centre. */
  groveN: 24,
  groveR: 14,
  /** Taller trees in a wood's heart: from this woods-field density, up to ×(1 + scaleK); none within scaleCampM of camp. */
  scaleFrom: 0.6,
  scaleK: 0.6,
  scaleCampM: 100,
  /** Grove centres are taken with chance density^centreExp: the budget goes to the heart of the woods field. */
  centreExp: 3,
} as const;

/**
 * The size of a v1 tree: in the heart of a wood (woods field above scaleFrom) the old trees stand taller, up to
 * ×(1 + scaleK); edges, lone trees, the camp rings, bushes and rocks keep their size.
 */
export function v1WoodsScale(st: GameState, x: number, z: number, url: string): number {
  if (!v1WoodsOn() || /Plant|Bush|Rock/i.test(url) || Math.hypot(x - st.camp.x, z - st.camp.z) < V1_WOODS.scaleCampM) return 1;
  const t = Math.max(0, Math.min(1, (v1WoodsDensity(st.seed, x, z) - V1_WOODS.scaleFrom) / (1 - V1_WOODS.scaleFrom)));
  return 1 + V1_WOODS.scaleK * t * t * (3 - 2 * t);
}

/** How many trees the v1 forest gets for this quality count (the old v1ForestCount for the camp rings stays). */
/** `?v1woods=0` = the old scatter (before / after shots). */
export const v1WoodsOn = (search: string = typeof location === 'undefined' ? '' : location.search): boolean => new URLSearchParams(search).get('v1woods') !== '0';

export function v1WoodsCount(qualityCount: number, quality?: string, batterySaver?: boolean): number {
  if (!v1WoodsOn()) return 0;
  const f = quality === 'low' || batterySaver ? V1_WOODS.lowFactor : V1_WOODS.factor;
  return Math.min(V1_WOODS.max, Math.max(V1_WOODS.min, Math.round(qualityCount * f)));
}

export interface V1WoodsStats { groves: number; points: number; refused: number }
export const v1WoodsStats: V1WoodsStats = { groves: 0, points: 0, refused: 0 };

/** Is (x, z) clear of the camp, villages, builds and farms and the footpaths? */
export function v1WoodsClear(st: GameState): (x: number, z: number) => boolean {
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const paths = v1Paths(c, st.seed, villages);
  const built = [...(st.builds ?? []), ...(st.farms ?? [])].map((b) => ({ x: b.x, z: b.z }));
  const W = V1_WOODS;
  return (x, z) => {
    if (Math.hypot(x - st.camp.x, z - st.camp.z) < W.campClear) return false;
    for (const v of villages) if (Math.hypot(x - v.x, z - v.z) < v.r + W.villageClear) return false;
    for (const b of built) if (Math.abs(b.x - x) < W.builtClear && Math.abs(b.z - z) < W.builtClear && Math.hypot(b.x - x, b.z - z) < W.builtClear) return false;
    return pathEdgeDist(paths, x, z) >= W.pathClear;
  };
}

/**
 * The grove points for up to `want` trees (a little more: glb-forest's own checks refuse some). Deterministic for one
 * `rnd` stream.
 */
export function v1WoodsPlan(st: GameState, want: number, rnd: () => number): { x: number; z: number }[] {
  if (!v1WoodsOn()) return [];
  const W = V1_WOODS;
  const clear = v1WoodsClear(st);
  const out: { x: number; z: number }[] = [];
  const goal = Math.ceil(want * 1.5);
  let groves = 0, refused = 0, guard = 0;
  while (out.length < goal && guard++ < goal * 40) {
    const gx = (rnd() * 2 - 1) * W.spread, gz = (rnd() * 2 - 1) * W.spread;
    const d = v1WoodsDensity(st.seed, gx, gz);
    if (rnd() >= d ** W.centreExp) continue;
    groves++;
    const size = 3 + Math.floor(d * W.groveN * (0.6 + rnd() * 0.8));
    const spread = 8 + d * W.groveR;
    for (let k = 0; k < size && out.length < goal; k++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * spread;
      const x = gx + Math.sin(a) * r, z = gz + Math.cos(a) * r;
      if (clear(x, z)) out.push({ x, z });
      else refused++;
    }
  }
  v1WoodsStats.groves = groves;
  v1WoodsStats.points = out.length;
  v1WoodsStats.refused = refused;
  return out;
}

if (typeof window !== 'undefined') (window as unknown as { __tfV1Woods?: unknown }).__tfV1Woods = v1WoodsStats;
