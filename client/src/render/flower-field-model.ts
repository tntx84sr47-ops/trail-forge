/**
 * GFX-FLOWERS — where wildflowers stand, and the 6-triangle blossom that replaces the camp's orange spheres.
 * Pure: no three.js (root tests import this). The live batch is client/src/render/flower-field.ts, hooked from wire.ts.
 * Placement reads the same signals the WORLD terrain uses: biome (region), moisture (river / lake / noise),
 * slope and altitude (heightAt). Patches come from terrain.ts fbm, not a uniform ring.
 */
import { fbm, noise2 } from '@shared/terrain.ts';

export const FLOWER_TRIS = 6;
/**
 * SphereGeometry(0.08, 5, 4) on the camp flower batch. This three.js build indexes it as 30 triangles
 * (1050 × 30 = 31,500). HERO-TRIS rounded the same mesh to ~32 × 1,050 ≈ 33,600.
 */
export const LEGACY_FLOWER_TRIS = 30;
/** Drawn lake disc (shared/terrain.ts lakeRadius). */
export const LAKE_RADIUS = 92;

export type Species = 'buttercup' | 'oxeye' | 'clover' | 'iris' | 'violet' | 'heather';
export type Habitat = 'meadow' | 'bank' | 'edge' | 'heath' | 'glade' | 'none';

export const SPECIES_RGB: Record<Species, readonly [number, number, number]> = {
  buttercup: [0.98, 0.78, 0.16],
  oxeye: [0.97, 0.95, 0.88],
  clover: [0.9, 0.38, 0.58],
  iris: [0.42, 0.5, 0.92],
  violet: [0.66, 0.36, 0.78],
  heather: [0.78, 0.4, 0.58],
};

const STEM: RGB = [0.3, 0.48, 0.2];
const LEAF: RGB = [0.22, 0.44, 0.16];
const TIP: RGB = [1, 1, 1];
const BASE: RGB = [1, 0.88, 0.4];

type RGB = [number, number, number];
type V = [number, number, number];

export interface FlowerMeshData {
  positions: number[];
  colors: number[];
}

/** One blossom: 3 raised petals, a stem quad, one leaf. 6 triangles, vertex colours so instance colour tints the petals. */
export function flowerMeshData(): FlowerMeshData {
  const positions: number[] = [];
  const colors: number[] = [];
  const tri = (a: V, b: V, c: V, ca: RGB, cb: RGB, cc: RGB) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    colors.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  };
  tri([-0.016, 0, 0], [0.016, 0, 0], [0.01, 0.5, 0.016], STEM, STEM, STEM);
  tri([-0.016, 0, 0], [0.01, 0.5, 0.016], [-0.01, 0.5, -0.014], STEM, STEM, STEM);
  for (let i = 0; i < 3; i++) {
    const a = i * ((Math.PI * 2) / 3) + 0.4;
    const tip: V = [Math.sin(a) * 0.22, 0.78, Math.cos(a) * 0.22];
    const bl: V = [Math.sin(a - 0.5) * 0.07, 0.48, Math.cos(a - 0.5) * 0.07];
    const br: V = [Math.sin(a + 0.5) * 0.07, 0.48, Math.cos(a + 0.5) * 0.07];
    tri(tip, bl, br, TIP, BASE, BASE);
  }
  tri([0.02, 0.16, 0.01], [0.18, 0.22, 0.06], [0.05, 0.3, 0.1], LEAF, LEAF, LEAF);
  return { positions, colors };
}

export function flowerTriangleCount(data: FlowerMeshData = flowerMeshData()): number {
  return data.positions.length / 9;
}

export function flowersOn(o: { quality: string; batterySaver?: boolean; software: boolean; flowersOff: boolean }): boolean {
  if (o.flowersOff || o.software || o.batterySaver) return false;
  return o.quality === 'medium' || o.quality === 'high' || o.quality === 'ultra';
}

/** How far the batch reaches. The cap is the existing InstancedMesh capacity (380 / 1050 / 1600). */
export function flowerRadius(cap: number): number {
  if (cap >= 1400) return 110;
  if (cap >= 800) return 92;
  return 58;
}

/**
 * Never draw more triangles than the sphere batch already in the mesh (after the undergrowth budget).
 * 6-tri blossoms can outnumber the spheres and still save triangles: floor(legacy × 32 / 6).
 */
export function flowerPlaceCap(capacity: number, legacyCount: number, legacyTris = LEGACY_FLOWER_TRIS): number {
  if (legacyTris <= 0) return 0;
  const room = Math.floor((legacyCount * legacyTris) / FLOWER_TRIS);
  return Math.max(0, Math.min(capacity, room));
}

export function triangleSavings(legacyCount: number, nextCount: number, legacyTris = LEGACY_FLOWER_TRIS, nextTris = FLOWER_TRIS): number {
  return legacyCount * legacyTris - nextCount * nextTris;
}

export function shadeSpecies(species: Species, u: number): [number, number, number] {
  const c = SPECIES_RGB[species];
  const k = 0.84 + u * 0.28;
  return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
}

export interface FlowerWorld {
  seed: number;
  heightAt(x: number, z: number): number;
  waterLevel: number;
  lake: { x: number; z: number; radius: number };
  camp: { x: number; z: number };
  villages: readonly { x: number; z: number; r: number }[];
  regionAt?(x: number, z: number): { id: string; inside: boolean };
  riverAt?(x: number, z: number): { d: number; width: number; depth: number } | null;
  roadAt?(x: number, z: number): { w: number } | null;
}

export interface FlowerInstance {
  x: number;
  z: number;
  y: number;
  yaw: number;
  scale: number;
  lean: number;
  species: Species;
  habitat: Exclude<Habitat, 'none'>;
  rgb: [number, number, number];
}

interface Ground {
  water: boolean;
  slope: number;
  altitude: number;
  moisture: number;
  biome: string;
  edge: boolean;
  road: boolean;
  blocked: boolean;
}

function h01(ix: number, iz: number, salt: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function biomeAt(w: FlowerWorld, x: number, z: number, h: number): { id: string; inside: boolean } {
  if (w.regionAt) return w.regionAt(x, z);
  const d = Math.hypot(x - w.lake.x, z - w.lake.z);
  if (d < w.lake.radius + 16) return { id: 'lake', inside: true };
  if (h > 20) return { id: 'forest', inside: true };
  return { id: 'meadow', inside: true };
}

function readGround(w: FlowerWorld, x: number, z: number): Ground {
  const h = w.heightAt(x, z);
  const hx = w.heightAt(x + 2.5, z) - w.heightAt(x - 2.5, z);
  const hz = w.heightAt(x, z + 2.5) - w.heightAt(x, z - 2.5);
  const slope = Math.hypot(hx, hz) / 5;
  const biome = biomeAt(w, x, z, h);
  let moisture = noise2(x * 0.018, z * 0.018, w.seed + 5) * 0.32;
  let water = h < w.waterLevel + 0.35;
  const lakeD = Math.hypot(x - w.lake.x, z - w.lake.z);
  if (lakeD < w.lake.radius - 1.2) water = true;
  else if (lakeD < w.lake.radius + 14) moisture = Math.max(moisture, 0.85 * (1 - (lakeD - (w.lake.radius - 1.2)) / 16));
  const rv = w.riverAt?.(x, z) ?? null;
  if (rv) {
    const bank = rv.width / 2;
    if (rv.depth > 0.06 || rv.d < bank - 0.4) water = true;
    else if (rv.d < bank + 9) moisture = Math.max(moisture, 1 - (rv.d - bank) / 9);
  }
  if (h > 62) moisture *= 0.45;
  let edge = false;
  if (w.regionAt && (biome.id === 'forest' || biome.id === 'meadow')) {
    const far = 18;
    for (const [dx, dz] of [[far, 0], [-far, 0], [0, far], [0, -far]] as const) {
      const n = biomeAt(w, x + dx, z + dz, h).id;
      if (n !== biome.id) edge = true;
    }
  }
  const road = (w.roadAt?.(x, z)?.w ?? 0) > 0.4;
  let blocked = Math.hypot(x - w.camp.x, z - w.camp.z) < 6.5;
  if (!blocked) {
    for (const v of w.villages) {
      if (Math.hypot(x - v.x, z - v.z) < v.r * 0.82) {
        blocked = true;
        break;
      }
    }
  }
  return { water, slope, altitude: h, moisture, biome: biome.id, edge, road, blocked };
}

export interface CoverSample {
  habitat: Habitat;
  suit: number;
  slope: number;
  moisture: number;
  biome: string;
}

/** The ground sample shared by flowers, shrubs and grass. `ignoreYards` keeps the camp pad and villages grassy. */
export function coverSample(w: FlowerWorld, x: number, z: number, ignoreYards = false): CoverSample {
  const g = readGround(w, x, z);
  const s = suitability(ignoreYards ? { ...g, blocked: false } : g);
  return { habitat: s.habitat, suit: s.suit, slope: g.slope, moisture: g.moisture, biome: g.biome };
}

function suitability(g: Ground): { habitat: Habitat; suit: number } {
  if (g.water || g.road || g.blocked || g.slope > 0.46 || g.altitude > 96) return { habitat: 'none', suit: 0 };
  if (g.moisture > 0.62 && g.slope < 0.38) return { habitat: 'bank', suit: 0.84 };
  if (g.biome === 'ridge') {
    if (g.altitude > 86 || g.slope > 0.24) return { habitat: 'none', suit: 0 };
    return { habitat: 'heath', suit: 0.52 };
  }
  if (g.biome === 'forest') {
    if (g.edge) return { habitat: 'edge', suit: 0.8 };
    return { habitat: 'glade', suit: 0.2 };
  }
  if (g.biome === 'lighthouse') return { habitat: g.moisture > 0.5 ? 'bank' : 'meadow', suit: g.moisture > 0.5 ? 0.55 : 0.22 };
  if (g.edge && (g.biome === 'meadow' || g.biome === 'wild')) return { habitat: 'edge', suit: 0.82 };
  if (g.biome === 'meadow' || g.biome === 'wild' || g.biome === 'lake') {
    return { habitat: 'meadow', suit: g.slope < 0.2 ? 0.9 : 0.42 };
  }
  return { habitat: 'meadow', suit: g.slope < 0.22 ? 0.55 : 0.2 };
}

function speciesFor(habitat: Exclude<Habitat, 'none'>, moisture: number, ix: number, iz: number, seed: number): Species {
  const bin = h01(Math.floor(ix / 4), Math.floor(iz / 4), seed + 3);
  const mix = h01(ix, iz, seed + 9);
  if (habitat === 'bank') return mix < 0.78 ? 'iris' : 'buttercup';
  if (habitat === 'edge') return mix < 0.72 ? 'violet' : 'oxeye';
  if (habitat === 'heath') return mix < 0.85 ? 'heather' : 'violet';
  if (habitat === 'glade') return 'violet';
  if (moisture > 0.48) return mix < 0.65 ? 'clover' : 'buttercup';
  if (bin < 0.42) return mix < 0.8 ? 'buttercup' : 'oxeye';
  if (bin < 0.78) return mix < 0.8 ? 'oxeye' : 'buttercup';
  return mix < 0.75 ? 'clover' : 'oxeye';
}

export interface PlaceOpts {
  cap: number;
  radius: number;
  /** Grid step in metres. Tests can tighten it. */
  step?: number;
}

/**
 * Flowers in a disc around (ox, oz), strongest patches first, never more than `cap`.
 * Deterministic for a world and an origin.
 */
export function placeFlowers(w: FlowerWorld, ox: number, oz: number, opts: PlaceOpts): FlowerInstance[] {
  const cap = opts.cap;
  if (cap <= 0) return [];
  const step = opts.step ?? 2.6;
  const radius = opts.radius;
  const r2 = radius * radius;
  const scored: { f: FlowerInstance; rank: number }[] = [];
  const x0 = ox - radius;
  const z0 = oz - radius;
  for (let x = x0; x <= ox + radius; x += step) {
    for (let z = z0; z <= oz + radius; z += step) {
      const ix = Math.round(x / step);
      const iz = Math.round(z / step);
      const px = x + (h01(ix, iz, 1) - 0.5) * step * 0.75;
      const pz = z + (h01(ix, iz, 2) - 0.5) * step * 0.75;
      if ((px - ox) ** 2 + (pz - oz) ** 2 > r2) continue;
      const g = readGround(w, px, pz);
      const { habitat, suit } = suitability(g);
      if (habitat === 'none' || suit <= 0) continue;
      const broad = fbm(px * 0.048, pz * 0.048, w.seed + 81);
      const fine = noise2(px * 0.31, pz * 0.31, w.seed + 19);
      const thresh = 0.78 - suit * 0.34;
      if (broad < thresh || fine < 0.33) continue;
      const species = speciesFor(habitat, g.moisture, ix, iz, w.seed);
      const u = h01(ix, iz, 4);
      scored.push({
        rank: suit * broad,
        f: {
          x: px,
          z: pz,
          y: g.altitude,
          yaw: h01(ix, iz, 5) * Math.PI * 2,
          scale: 1.25 + u * 0.55,
          lean: (h01(ix, iz, 6) - 0.5) * 0.35,
          species,
          habitat,
          rgb: shadeSpecies(species, h01(ix, iz, 7)),
        },
      });
    }
  }
  scored.sort((a, b) => b.rank - a.rank);
  return scored.slice(0, cap).map((s) => s.f);
}
