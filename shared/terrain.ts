import type { MapId } from './types.ts';
import t2 from '../data/terrain-v2.json';
import { repairV2Lake } from './lake-profile.ts';
import { computeStorySites } from './story.ts';
import { createWorld2Model, type World2Model } from './world/model.ts';

/**
 * Lattice hash of the value noise. `Math.sin` dominates terrain cost (~78 % of a v2 heightAt: 5 fbm x 5 octaves x 4
 * corners). T-36 perf: a direct-mapped memo keyed by the EXACT argument, so a hit returns the very value the formula
 * gives (bit-identical; the golden height hashes in tests/world2-audit-b.test.ts pin it). Neighbouring samples (an
 * animal that moved 10 cm, the next nav cell or mesh vertex) reuse most lattice corners.
 */
const HASH_BITS = 16;
const HASH_KEYS = new Float64Array(1 << HASH_BITS).fill(NaN); // NaN never equals a key: empty slots always miss
const HASH_VALS = new Float64Array(1 << HASH_BITS);
export function hash(n: number): number {
  const i = Math.imul(n | 0, 0x9e3779b1) >>> (32 - HASH_BITS);
  if (HASH_KEYS[i] === n) return HASH_VALS[i]!;
  const x = Math.sin(n * 127.1) * 43758.5453;
  const v = x - Math.floor(x);
  HASH_KEYS[i] = n;
  HASH_VALS[i] = v;
  return v;
}

export function noise2(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi * 374761 + zi * 668265 + seed);
  const b = hash((xi + 1) * 374761 + zi * 668265 + seed);
  const c = hash(xi * 374761 + (zi + 1) * 668265 + seed);
  const d = hash((xi + 1) * 374761 + (zi + 1) * 668265 + seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, z: number, seed: number): number {
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < 5; i++) {
    sum += noise2(x * freq, z * freq, seed + i * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export interface HeightContext {
  heightAt: (x: number, z: number) => number;
  waterLevel: number;
  lakeRadius: number;
  lake: { x: number; y: number; z: number };
  camp: { x: number; y: number; z: number };
  /** World v2 only: roads, rivers, regions and authored anchors (shared/world/model.ts); heightAt already includes them. */
  world2?: World2Model;
}

/** World v2 (T-26): the 2×2 km map. Large-scale elevation per region (data/world-map.json), local detail from the old noise, camp and lake bowl unchanged. */
interface T2Region {
  id: string;
  centre: [number, number];
  polygon: [number, number][];
  elevation: [number, number];
}
const T2_REGIONS = (t2 as unknown as { regions: T2Region[] }).regions.map((r) => {
  const rad = r.polygon.reduce((a, p) => a + Math.hypot(p[0] - r.centre[0], p[1] - r.centre[1]), 0) / r.polygon.length;
  return { ...r, rad, lo: r.elevation[0], hi: r.elevation[1], ridge: r.id === 'ridge', cx: r.centre[0], cz: r.centre[1] };
});
function regionElevation(x: number, z: number, seed: number): number {
  // background land between the regions: gentle hills around the lake level
  const bg = 0.035;
  let sum = bg * (47 + 18 * fbm(x * 0.0025, z * 0.0025, seed + 23));
  let wsum = bg;
  // same value for every region: computed once (T-36 perf, identical output)
  const s0 = Math.min(1, Math.max(0, 0.2 + 0.8 * fbm(x * 0.0035 + 5, z * 0.0035, seed + 11)));
  // audit B: indexed loop over precomputed fields (no destructuring / string compare per sample; identical output)
  for (let k = 0; k < T2_REGIONS.length; k++) {
    const r = T2_REGIONS[k]!;
    const d = Math.hypot(x - r.cx, z - r.cz);
    const w = Math.exp(-((d / (r.rad * 1.15)) ** 2));
    let s = s0;
    // the ridge climbs towards its summit in the north-west
    if (r.ridge) s = Math.min(1, Math.max(0, 1 - Math.hypot(x + 720, z + 640) / 520)) * 0.75 + s * 0.25;
    sum += w * (r.lo + (r.hi - r.lo) * s);
    wsum += w;
  }
  return sum / wsum;
}

export function createHeightContext(seed: number, mapId: MapId, worldV: 1 | 2 = 1): HeightContext {
  const camp = { x: 0, y: 0, z: 0 };
  const lake = { x: 180, y: 0, z: -120 };

  const e0 = worldV === 2 ? regionElevation(0, 0, seed) : 0;
  const heightAt = (x: number, z: number): number => {
    const dx = x - lake.x;
    const dz = z - lake.z;
    const lakeDist = Math.hypot(dx, dz);
    const bowl = Math.max(0, 1 - lakeDist / 95);
    const rolling = (fbm(x * 0.004, z * 0.004, seed) - 0.5) * 28;
    const ridges = (fbm(x * 0.012 + 20, z * 0.012, seed + 3) - 0.5) * 10;
    const florida = mapId === 'florida' ? Math.sin(x * 0.01) * 2 + 1 : 0;
    const base = 8 + rolling + ridges + florida;
    if (worldV === 2) {
      const e = regionElevation(x, z, seed) - e0;
      // keep the old rolling detail but small where the land is already shaped by the region
      const detail = rolling * 0.55 + ridges * 0.9;
      // never let the coast sink below the lake plane (a separate sea plane comes later)
      const h0 = 8 + e + detail - bowl * bowl * 14;
      // soft floor just above the water plane, with low dunes instead of a dead flat coast
      const soft = 5.6 + Math.log1p(Math.exp((h0 - 5.6) * 0.9)) / 0.9;
      return soft + (fbm(x * 0.03, z * 0.03, seed + 31) - 0.5) * 2.2 * Math.max(0, 1 - (h0 - 5.6) / 14);
    }
    return base - bowl * bowl * 14;
  };

  camp.y = heightAt(camp.x, camp.z);
  lake.y = heightAt(lake.x, lake.z) + 0.2;
  // Lake surface; never above the camp (Florida seeds flooded the camp otherwise) — Claude
  const waterLevel = Math.min(heightAt(lake.x + 70, lake.z) - 1.5, camp.y - 2.5);
  /** Radius of the drawn lake disc (client/src/render/terrain.ts createWater). */
  const lakeRadius = 92;

  const ctx: HeightContext = { heightAt, waterLevel, lakeRadius, lake, camp };
  // v2 is unreleased/opt-in, so the repaired lake bed (ChatGPT T26-LAKE-CANDIDATE) applies directly; v1 is untouched.
  return worldV === 2 ? withWorld2(repairV2Lake(ctx, seed), seed, mapId) : ctx;
}

const W2_CACHE = new Map<string, HeightContext>();

/** T-36: carve rivers and flatten roads from data/world-map.json into the v2 ground. Memoised per seed (client and rules share it). */
function withWorld2(base: HeightContext, seed: number, mapId: MapId): HeightContext {
  const key = `${seed}|${mapId}`;
  const hit = W2_CACHE.get(key);
  if (hit) return hit;
  const stream = computeStorySites(base.camp, base.lake, base.heightAt, base.waterLevel).stream;
  const world2 = createWorld2Model(seed, { baseHeightAt: base.heightAt, lake: base.lake, lakeRadius: base.lakeRadius, waterLevel: base.waterLevel, stream });
  const ctx: HeightContext = { ...base, heightAt: world2.heightAt, world2 };
  if (W2_CACHE.size > 6) W2_CACHE.delete(W2_CACHE.keys().next().value!);
  W2_CACHE.set(key, ctx);
  return ctx;
}