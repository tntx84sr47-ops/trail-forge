/**
 * G166: village / camp building LOD (ChatGPT T-30 leftover / OWNER-NEXT).
 * near ≤40 m → full mesh · mid ≤80 m → block silhouette · far ≤ draw → impostor box
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlacedBuild } from '@shared/index.ts';
import type { VillageBuildingType } from '@shared/villages/types.ts';
import { BUILDABLES } from '../data/buildables';
import { createAtlasFarImpostor } from './build-impostor-atlas.ts';
import {
  BUILD_LOD_MID,
  BUILD_LOD_NEAR,
  HERO_GEAR_FULL_DIST,
  buildLodLevel,
  triangleBudget,
  type BuildLod,
} from './build-lod-budget.ts';

export {
  BUILD_LOD_MID,
  BUILD_LOD_NEAR,
  HERO_GEAR_FULL_DIST,
  buildLodLevel,
  triangleBudget,
};
export type { BuildLod };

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

const MID_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });

/** Mid LOD: walls + roof slab, no facade / windows / props. */
export function createMidBuilding(b: PlacedBuild): THREE.Object3D {
  const [w, h, d] = dims(b);
  const g = new THREE.Group();
  g.name = 'build-lod-mid';
  // W10: walls and roof in one vertex-coloured mesh (was two meshes = two draw calls per mid-range building)
  const paint = (geo: THREE.BufferGeometry, hex: number) => {
    const c = new THREE.Color(hex);
    const n = geo.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };
  const geos = [paint(new THREE.BoxGeometry(w, h * 0.72, d).translate(0, h * 0.36, 0), tint(b))];
  if ((b.villageBuildingType ?? 'house') !== 'field') geos.push(paint(new THREE.BoxGeometry(w * 1.12, h * 0.22, d * 1.12).translate(0, h * 0.82, 0), 0x6a4a32));
  const body = new THREE.Mesh(mergeGeometries(geos, false)!, MID_MAT);
  for (const q of geos) q.dispose();
  g.add(body);
  g.userData.lod = 1;
  g.userData.sharedGeometry = false; // W10: own merged geometry, freed when the LOD drops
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

