/**
 * G166: village / camp building LOD (ChatGPT T-30 leftover / OWNER-NEXT).
 * near ≤40 m → full mesh · mid ≤80 m → block silhouette · far ≤ draw → impostor box
 */
import * as THREE from 'three';
import type { PlacedBuild } from '@shared/index.ts';
import type { VillageBuildingType } from '@shared/villages/types.ts';
import { BUILDABLES } from '../data/buildables';
import { createAtlasFarImpostor } from './build-impostor-atlas.ts';

export const BUILD_LOD_NEAR = 40;
export const BUILD_LOD_MID = 80;
/** Hero / worn gear stay full detail inside this range (consumers). */
export const HERO_GEAR_FULL_DIST = 25;

export type BuildLod = 0 | 1 | 2;

export function buildLodLevel(dist: number): BuildLod {
  if (dist <= BUILD_LOD_NEAR) return 0;
  if (dist <= BUILD_LOD_MID) return 1;
  return 2;
}

const SIZE: Record<string, [number, number, number]> = {
  house: [3.8, 2.9, 3.2],
  warehouse: [4.8, 3.1, 4],
  market: [4.8, 3.1, 4],
  hall: [6, 3.6, 4.8],
  workshop: [4, 2.6, 3.4],
  forge: [4, 2.6, 3.4],
  tower: [3.2, 5.4, 3.2],
  hearth: [2.8, 2.2, 2.4],
  field: [4.2, 0.4, 4.2],
};

const COL: Record<string, number> = {
  house: 0xd8b98a,
  warehouse: 0xc9a273,
  market: 0xc9a273,
  hall: 0xe2cfa8,
  workshop: 0xb8956a,
  forge: 0x8a7a6a,
  tower: 0x9a9088,
  hearth: 0x7a6a5a,
  field: 0x6a5a3a,
};

function dims(b: PlacedBuild): [number, number, number] {
  const t = b.villageBuildingType as VillageBuildingType | undefined;
  if (t && SIZE[t]) return SIZE[t]!;
  const def = BUILDABLES.find((x) => x.id === b.id);
  if (def) return [def.size[0], def.size[1], def.size[2]];
  return [2.4, 2.2, 2.4];
}

function tint(b: PlacedBuild): number {
  const t = b.villageBuildingType;
  if (t && COL[t]) return COL[t]!;
  if (b.mat === 'stone') return 0x9a9088;
  if (b.mat === 'metal') return 0x8a9096;
  return 0xb8956a;
}

const MAT = new Map<string, THREE.MeshStandardMaterial>();
function mat(hex: number, rough: number, metal = 0) {
  const k = `${hex}:${rough}:${metal}`;
  let m = MAT.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
    MAT.set(k, m);
  }
  return m;
}

/** Mid LOD: walls + roof slab, no facade / windows / props. */
export function createMidBuilding(b: PlacedBuild): THREE.Object3D {
  const [w, h, d] = dims(b);
  const g = new THREE.Group();
  g.name = 'build-lod-mid';
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.72, d), mat(tint(b), 0.86));
  body.position.y = h * 0.36;
  g.add(body);
  if ((b.villageBuildingType ?? 'house') !== 'field') {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.12, h * 0.22, d * 1.12), mat(0x6a4a32, 0.9));
    roof.position.y = h * 0.82;
    g.add(roof);
  }
  g.userData.lod = 1;
  g.userData.sharedGeometry = true;
  return g;
}

/** Far LOD: G190 atlas cross-quad (falls back to tinted box without DOM canvas). */
export function createFarImpostor(b: PlacedBuild): THREE.Object3D {
  const size = dims(b);
  if (typeof document !== 'undefined') {
    try {
      return createAtlasFarImpostor(size, b.villageBuildingType);
    } catch {
      /* vitest / headless: box fallback */
    }
  }
  const [w, h, d] = size;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, h * 0.9, d * 0.95), mat(tint(b), 0.95));
  mesh.position.y = h * 0.45;
  mesh.name = 'build-lod-far';
  mesh.userData.lod = 2;
  mesh.userData.sharedGeometry = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

export function triangleBudget(level: BuildLod): number {
  // Approximate: full cottage ~80–200 tris · mid ~24 · far atlas cross-quad 4
  return level === 0 ? 160 : level === 1 ? 24 : 4;
}
