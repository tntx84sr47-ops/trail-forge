/**
 * GFX-COVER — cheap shrub and fern meshes for the camp undergrowth batches, and how much grass a ground
 * sample keeps. Pure: no three.js. The live swap is cover-field.ts, hooked from wire.ts.
 * Shrubs replace the 88-tri (or sphere) batch, ferns the 192-tri (or cone) batch, only when the new mesh
 * is cheaper than what that batch is already drawing. Grass keeps every meadow blade and thins the rest,
 * so a meadow stays a meadow out to the grass draw distance.
 */
import type { FlowerWorld, Habitat } from './flower-field-model.ts';
import { coverSample } from './flower-field-model.ts';

export const SHRUB_TRIS = 12;
export const FERN_TRIS = 12;
/** Authored high-quality plants (gfx/plant-geometry.ts): 22 leaves × 4, and 48 leaflets × 4. */
export const LEGACY_SHRUB_TRIS = 88;
export const LEGACY_FERN_TRIS = 192;
/** PlaneGeometry(0.12, 0.55, 1, 2) — one quad pair per height segment. */
export const GRASS_BLADE_TRIS = 4;

type RGB = [number, number, number];
type V = [number, number, number];

export interface MeshData {
  positions: number[];
  colors: number[];
}

function mesh(build: (tri: (a: V, b: V, c: V, ca: RGB, cb: RGB, cc: RGB) => void) => void): MeshData {
  const positions: number[] = [];
  const colors: number[] = [];
  build((a, b, c, ca, cb, cc) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    colors.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  });
  return { positions, colors };
}

const DARK: RGB = [0.18, 0.34, 0.14];
const MID: RGB = [0.34, 0.52, 0.2];
const NEWG: RGB = [0.62, 0.78, 0.32];
const FERN: RGB = [0.28, 0.5, 0.22];
const FERNTIP: RGB = [0.48, 0.7, 0.3];
const STALK: RGB = [0.32, 0.42, 0.18];

/** A shrub that reads at phone size: six outer leaves, four crown leaves, a dark base. 12 triangles. */
export function shrubMeshData(): MeshData {
  return mesh((tri) => {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const tip: V = [Math.sin(a) * 0.46, 0.22, Math.cos(a) * 0.46];
      const bl: V = [Math.sin(a - 0.45) * 0.1, -0.08, Math.cos(a - 0.45) * 0.1];
      const br: V = [Math.sin(a + 0.45) * 0.1, 0.02, Math.cos(a + 0.45) * 0.1];
      tri(tip, bl, br, NEWG, DARK, MID);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      const tip: V = [Math.sin(a) * 0.26, 0.5, Math.cos(a) * 0.26];
      const bl: V = [Math.sin(a - 0.4) * 0.06, 0.16, Math.cos(a - 0.4) * 0.06];
      const br: V = [Math.sin(a + 0.4) * 0.06, 0.2, Math.cos(a + 0.4) * 0.06];
      tri(tip, bl, br, NEWG, MID, MID);
    }
    tri([-0.14, -0.22, 0.02], [0.14, -0.22, 0.02], [0, -0.02, 0.1], DARK, DARK, MID);
    tri([-0.1, -0.18, -0.06], [0.12, -0.16, -0.02], [0, 0.02, -0.1], DARK, DARK, MID);
  });
}

/** A fern: a short stalk and five arching fronds. 12 triangles. Origin sits under the legacy +0.2 m lift. */
export function fernMeshData(): MeshData {
  return mesh((tri) => {
    tri([-0.012, -0.22, 0], [0.012, -0.22, 0], [0, 0.08, 0.02], STALK, STALK, STALK);
    tri([-0.01, -0.22, 0], [0, 0.08, 0.02], [0.01, 0.02, -0.02], STALK, STALK, STALK);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + 0.3;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const base: V = [dx * 0.04, -0.02, dz * 0.04];
      const mid: V = [dx * 0.28, 0.22, dz * 0.28];
      const tip: V = [dx * 0.5, 0.08, dz * 0.5];
      tri(base, mid, tip, FERN, FERNTIP, FERNTIP);
      const side: V = [mid[0] - dz * 0.14, mid[1] - 0.02, mid[2] + dx * 0.14];
      tri(base, mid, side, FERN, FERN, FERNTIP);
    }
  });
}

export function meshTris(data: MeshData): number {
  return data.positions.length / 9;
}

export function coverOn(o: { quality: string; batterySaver?: boolean; software: boolean; off: boolean }): boolean {
  if (o.off || o.software || o.batterySaver) return false;
  return o.quality === 'medium' || o.quality === 'high' || o.quality === 'ultra';
}

/** Replace the batch only when the new mesh is strictly cheaper than the geometry already drawn. */
export function worthSwap(legacyTris: number, nextTris: number): boolean {
  return legacyTris > nextTris && nextTris > 0;
}

export function triangleSavings(legacyCount: number, legacyTris: number, nextCount: number, nextTris: number): number {
  return legacyCount * legacyTris - nextCount * nextTris;
}

/** Share of the blades in a cell that stay. Meadow keeps all of them; deep wood and heath thin out. */
export function grassKeepFraction(habitat: Habitat): number {
  switch (habitat) {
    case 'meadow':
      return 1;
    case 'edge':
      return 0.82;
    case 'bank':
      return 0.5;
    case 'glade':
      return 0.26;
    case 'heath':
      return 0.16;
    case 'none':
      return 0;
    default:
      return 0.4;
  }
}

export function keepGrassBlade(u: number, fraction: number): boolean {
  return fraction >= 1 || (fraction > 0 && u < fraction);
}

function bladeU(i: number): number {
  const n = Math.sin((i + 1) * 12.9898) * 43758.5453;
  return n - Math.floor(n);
}

export interface GrassBlade {
  x: number;
  z: number;
}

/**
 * Which existing blades stay. One ground sample per `step` metres, then a stable per-blade hash, so a meadow
 * cell keeps every blade and a forest cell keeps a fraction. Never adds a blade.
 */
export function grassMask(world: FlowerWorld, blades: readonly GrassBlade[], step = 10): boolean[] {
  const fraction = new Map<string, number>();
  const at = (x: number, z: number): number => {
    const ix = Math.floor(x / step);
    const iz = Math.floor(z / step);
    const k = `${ix},${iz}`;
    const hit = fraction.get(k);
    if (hit !== undefined) return hit;
    const sample = coverSample(world, (ix + 0.5) * step, (iz + 0.5) * step, true);
    const f = grassKeepFraction(sample.habitat);
    fraction.set(k, f);
    return f;
  };
  return blades.map((b, i) => keepGrassBlade(bladeU(i), at(b.x, b.z)));
}
