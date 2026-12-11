import * as THREE from 'three';
import type { PlacedBuild } from '@shared/index.ts';
import type { VillageBuildingType } from '@shared/villages/types.ts';
import { regionAt } from '@shared/world/regions.ts';
import { BUILDING_FOOTPRINT, villageBuildingArt, type VillageBuilding, type WallMaterial } from '../render/gfx/regional-village-buildings';

// ==== L4 ==== ChatGPT regional village buildings as an opt-in preview (?regionart=1); the walls keep the REAL material of the building
/** Off unless ?regionart=1 (owner decision pending, docs/decisions/OWNER-BRIEF-2026-12-10.md). */
export const regionArtOn = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('regionart') === '1';
/** Village building type -> art kind. Fields, wells, palisades, gates, hearths and shrines keep the game's own meshes. */
const KIND: Partial<Record<VillageBuildingType, VillageBuilding>> = {
  house: 'house', warehouse: 'barn', market: 'barn', hall: 'barn', forge: 'forge', workshop: 'forge', tower: 'watchtower', pier: 'dock',
};
/** Collision radius of the sim (shared/world/village-solids.ts): the art is scaled to stay inside it. */
const HALF: Partial<Record<VillageBuildingType, number>> = { house: 2.3, warehouse: 2.6, market: 2.6, hall: 3.3, forge: 1.9, workshop: 1.9, tower: 1.8 };
const wallOf = (m: string): WallMaterial => (m === 'stone' ? 'stone' : m === 'metal' ? 'metal' : 'wood');
let paint: THREE.MeshStandardMaterial | null = null;

/** Art mesh for a finished native village building, or null (flag off, not finished, no art for this type, error). Fresh geometry each call: the builds layer disposes it. */
export function regionalVillageMesh(b: PlacedBuild): THREE.Object3D | null {
  if (!regionArtOn() || !b.villageBuildingType) return null;
  const kind = KIND[b.villageBuildingType];
  if (!kind || (b.stage && b.stage !== 'done')) return null;
  try {
    const region = regionAt(b.x, b.z).id;
    const g = villageBuildingArt(kind, region, 'near', wallOf(b.mat));
    if (!g.attributes.color || !g.attributes.normal) { g.dispose(); return null; }
    paint ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, paint);
    const [w, d] = BUILDING_FOOTPRINT[kind];
    const half = HALF[b.villageBuildingType];
    const s = half ? Math.min(1, (half * 2) / Math.max(w, d)) : 1;
    mesh.scale.setScalar(s);
    mesh.castShadow = mesh.receiveShadow = true;
    const grp = new THREE.Group();
    grp.name = 'village-regional-art';
    grp.add(mesh);
    return grp;
  } catch { return null; }
}
// ==== L4 end ====
