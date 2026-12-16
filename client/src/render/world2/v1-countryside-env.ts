/**
 * WORLD W122 V1-COUNTRYSIDE: the family (v1) world's answers to the LIVEOPS countryside layers' «env» questions, so their
 * scenery (built for the v2 Moontrail world) also grows on v1. Pure, no three.js. Each env is the v1 version of the
 * same plain functions: where a thing may stand (the W114 keep-clear: camp, villages, the family's builds, footpaths,
 * the lake shore, the brook and its ponds, inside the play square), how wooded a spot is (MAP-REAL-9 v1WoodsDensity:
 * the same field the v1 trees and the v1 map woods follow) and its «region» (v1 has none: wood or meadow by density).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1WoodsCoverAt } from '@shared/world/map-woods.ts';
import { v1WoodsDensity } from '@shared/world/region-trees.ts';
import { v1BrooksOf } from '@shared/world/v1-brook.ts';
import { bankClear, pathEdgeDist, treeInBrook, type BankWorld } from '@shared/world/v1-brook-banks.ts';
import { v1Paths } from '@shared/world/v1-paths.ts';
import type { FloorEnv } from '../woodfloor-model.ts';
import type { WildEnv } from '../wildsigns-model.ts';
import { TreeIndex } from '../windthrow-model.ts';
import { inKeepout, v1Keepout } from '../v1-keepout.ts';

export const V1_COUNTRY = {
  /** Half side of the v1 play square kept for scenery (m; the ground mesh is ±800). */
  half: 780,
  /** Canopy from which a v1 spot counts as a wood («wild» in the region-keyed mixes: leaves, not needles). */
  forestFrom: 0.45,
  /** The canopy of one tree: a Gaussian of this radius (m) round its trunk, and the spatial grid cell (m). */
  canopyR: 5.5,
  gridM: 12,
  /** W125: the family map's woods: the planted trees within mapR m, a full wood at mapFull. */
  mapR: 22,
  mapFull: 6,
} as const;

/**
 * The v1 trees as they really stand. The v1 forest (glb-forest.ts) is a random sample of the MAP-REAL-9 woods field (at
 * most 600 trees), so the field alone does not say a tree stands here: a «dense» spot can be an empty glade. The forest
 * notes each tree it places (one WORLD hook line there), and the floor follows the real canopy.
 */
const trees = { key: '', grid: new Map<number, number[]>(), n: 0, builds: 0, colliders: null as TreeIndex | null };
const cellKey = (i: number, j: number): number => (i + 4096) * 8192 + (j + 4096);

/** glb-forest: a new forest is being placed for this world (forget the old one). */
export function resetV1Trees(st: { seed: number; mapId: string; worldV?: 1 | 2 }): void {
  trees.key = `${st.seed}|${st.mapId}`;
  trees.grid.clear();
  trees.n = 0;
  trees.colliders = null;
  trees.builds++;
}

/**
 * glb-forest: the v1 forest's tree colliders are built (every placed tree, shrub and rock, as the LIVEOPS layers read
 * them). Their index lets the v1 floor and wild signs keep off the LIVEOPS sites and ponds (v1-keepout.ts) placed from
 * the very same points. Structural type: no three.js here.
 */
export function noteV1Colliders(m: { count: number; instanceMatrix: { array: ArrayLike<number> } }): void {
  const e = m.instanceMatrix.array, pts: { x: number; z: number }[] = [];
  for (let i = 0; i < m.count; i++) pts.push({ x: e[i * 16 + 12]!, z: e[i * 16 + 14]! });
  trees.colliders = new TreeIndex(pts);
  trees.builds++;
}

/** For specs (window.__tfV1Country): the keep-out circles the v1 floor and wild signs honour now. */
export const v1CountryQa = {
  colliders: () => trees.colliders?.size ?? 0,
  /** W124: the placed v1 trees (colliders) within `r` m of (x, z). */
  treesNear: (x: number, z: number, r: number) => trees.colliders?.near(x, z, r).length ?? 0,
  keepout: (st: GameState) => (trees.colliders ? v1Keepout(st, trees.colliders) : []),
};
if (typeof window !== 'undefined') (window as unknown as { __tfV1Country?: unknown }).__tfV1Country = v1CountryQa;

/** glb-forest: a v1 tree (not a bush) stands at (x, z). */
export function noteV1Tree(x: number, z: number): void {
  const g = V1_COUNTRY.gridM;
  const k = cellKey(Math.floor(x / g), Math.floor(z / g));
  let c = trees.grid.get(k);
  if (!c) trees.grid.set(k, (c = []));
  c.push(x, z);
  trees.n++;
}

/**
 * W125: how wooded (x, z) looks from above on the family map: the planted trees within V1_COUNTRY.mapR m, a wood at
 * mapFull. A lone tree is not a wood (0). null = the forest is not placed yet (the map then shows the woods field).
 */
let seenFlag: boolean | null = null;
/** `?seenwoods=0` = the map shows the woods field as before (shots). */
const seenOn = (): boolean => (seenFlag ??= typeof location === 'undefined' || new URLSearchParams(location.search).get('seenwoods') !== '0');

export function v1WoodsSeenAt(st: { seed: number; mapId: string }, x: number, z: number): number | null {
  if (!trees.n || trees.key !== `${st.seed}|${st.mapId}` || !seenOn()) return null;
  const g = V1_COUNTRY.gridM, R = V1_COUNTRY.mapR, r2 = R * R;
  const n0 = Math.ceil(R / g), i0 = Math.floor(x / g), j0 = Math.floor(z / g);
  let n = 0;
  for (let i = i0 - n0; i <= i0 + n0; i++) for (let j = j0 - n0; j <= j0 + n0; j++) {
    const c = trees.grid.get(cellKey(i, j));
    if (!c) continue;
    for (let q = 0; q < c.length; q += 2) if ((c[q]! - x) ** 2 + (c[q + 1]! - z) ** 2 < r2) n++;
  }
  return Math.max(0, Math.min(1, (n - 1) / (V1_COUNTRY.mapFull - 1)));
}

/**
 * W126: the woods a family map draws at (x, z) (0..1): the planted trees (v1WoodsSeenAt) once the forest stands,
 * else the MAP-REAL-9 woods field (v1WoodsCoverAt). One adapter for the map screen and the HUD minimap.
 */
export function v1MapWoodsAt(st: GameState, heightAt: (x: number, z: number) => number): (x: number, z: number) => number {
  return (x, z) => v1WoodsSeenAt(st, x, z) ?? v1WoodsCoverAt(st.seed, heightAt, st.camp, st.lake, x, z);
}

/** Changes whenever the noted forest changes (for the woodfloor cache key). */
export const v1TreesVersion = (): string => `${trees.builds}.${trees.n}`;

/** 0..1: how much tree canopy stands over (x, z) (the summed Gaussians of the nearby noted trees). */
export function v1CanopyAt(x: number, z: number): number {
  const g = V1_COUNTRY.gridM, r2 = 2 * V1_COUNTRY.canopyR ** 2;
  const i0 = Math.floor(x / g), j0 = Math.floor(z / g);
  let s = 0;
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const c = trees.grid.get(cellKey(i, j));
    if (!c) continue;
    for (let q = 0; q < c.length; q += 2) s += Math.exp(-((c[q]! - x) ** 2 + (c[q + 1]! - z) ** 2) / r2);
  }
  return Math.min(1, s * 0.9);
}

interface V1Ground {
  ok(x: number, z: number): boolean;
  height(x: number, z: number): number;
  road(x: number, z: number): boolean;
  lake: { x: number; z: number; r: number; level: number };
  density(x: number, z: number): number;
  region(x: number, z: number): string;
  camp: { x: number; z: number };
}

const memo = new Map<string, V1Ground>();

/** The shared v1 ground rules of a world (cached per seed / map / villages / builds). */
export function v1Ground(st: GameState): V1Ground {
  const builds = [...(st.builds ?? []), ...(st.farms ?? [])];
  const key = `${st.seed}|${st.mapId}|${st.villages.map((v) => v.id).join()}|${builds.length}|${trees.builds}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const villages = st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius }));
  const w: BankWorld = { camp: st.camp, villages, built: builds.map((b) => ({ x: b.x, z: b.z })), paths: v1Paths(c, st.seed, villages) };
  const brooks = v1BrooksOf(st);
  const half = V1_COUNTRY.half;
  const g: V1Ground = {
    ok: (x, z) =>
      Math.abs(x) < half && Math.abs(z) < half && bankClear(w, brooks, x, z, c.heightAt, c.waterLevel) && !treeInBrook(brooks, x, z) &&
      // W123: off the LIVEOPS sites (hearths, folds, bee yards, ruins…) and ponds on v1, once the forest is placed
      !(trees.colliders && inKeepout(v1Keepout(st, trees.colliders), x, z)),
    // under the real canopy, and a little more where the MAP-REAL-9 woods field is dense (a wood's floor, not a lone tree's)
    density: (x, z) => v1CanopyAt(x, z) * (0.75 + 0.25 * v1WoodsDensity(st.seed, x, z)),
    // the v1 woods are mostly broadleaf (the v2 «forest» region is pine country: needles and cones), so a v1 wood is «wild»
    region: (x, z) => (v1CanopyAt(x, z) >= V1_COUNTRY.forestFrom ? 'wild' : 'meadow'),
    camp: st.camp,
    height: c.heightAt,
    road: (x, z) => pathEdgeDist(w.paths, x, z) < 0.6,
    lake: { x: c.lake.x, z: c.lake.z, r: c.lakeRadius, level: c.waterLevel },
  };
  if (memo.size > 8) memo.clear();
  memo.set(key, g);
  return g;
}

/** GFX-WOODFLOOR on v1: leaf litter, ferns, stumps, branches and toadstools under the v1 woods. */
export function v1FloorEnv(st: GameState): FloorEnv {
  const g = v1Ground(st);
  return { ok: g.ok, density: g.density, region: g.region, camp: g.camp, keep: [] };
}

/** GFX-WILDSIGNS on v1: molehills in the meadows, anthills at the wood edges (v1 has brooks, not rivers: no beaver works). */
export function v1WildEnv(st: GameState): WildEnv {
  const g = v1Ground(st);
  const L = g.lake;
  return {
    rivers: [],
    bridges: [],
    keep: [],
    road: g.road,
    inLake: (x, z) => Math.hypot(x - L.x, z - L.z) < L.r,
    height: g.height,
    ok: g.ok,
    density: g.density,
    // wood ants pile their cones in any closed wood; the v1 woods are mixed, so they count as 'forest' here
    region: (x, z) => (g.region(x, z) === 'wild' ? 'forest' : 'meadow'),
    camp: g.camp,
    blocked: () => false,
  };
}
