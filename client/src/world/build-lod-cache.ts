/**
 * WORLD W20 (P0 S-d4892d5) — keep the LOD levels a building has already built.
 * Before: every near ↔ mid ↔ far switch disposed the building's mesh and built the other level from scratch (geometry
 * merges, materials, GC), which is a hitch on the phone each time the hero walks across a band edge with a village in
 * view. Now a building is ONE holder group; each level (0 full, 1 mid block, 2 far impostor) is built the first time it
 * is needed and then only shown / hidden. Levels are dropped together when the building itself changes (stage,
 * material, kit) or leaves the draw set — never on a band switch.
 */
import * as THREE from 'three';

type Levels = [THREE.Object3D | undefined, THREE.Object3D | undefined, THREE.Object3D | undefined];

export function isLodHolder(o: THREE.Object3D | undefined): boolean {
  return !!o?.userData.lodHolder;
}

/** A new empty holder. Its userData carries what the rest of builds.ts reads (lod, stage, mat, g3Model, fallback). */
export function lodHolder(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'build-holder';
  g.userData.lodHolder = true;
  g.userData.levels = [undefined, undefined, undefined] as Levels;
  return g;
}

/**
 * Show `lod` in `holder`, building it with `make` only the first time. Returns true when the shown level changed
 * (callers refresh per-level state such as shadows). Mirrors the shown level's g3Model / fallback onto the holder.
 */
export function showLod(holder: THREE.Object3D, lod: 0 | 1 | 2, make: () => THREE.Object3D): boolean {
  const levels = holder.userData.levels as Levels;
  let level = levels[lod];
  if (!level) {
    level = make();
    level.position.set(0, 0, 0); // the holder carries the building's place
    level.rotation.set(0, 0, 0);
    levels[lod] = level;
    holder.add(level);
    holder.userData.built = ((holder.userData.built as number | undefined) ?? 0) + 1;
  }
  const changed = holder.userData.lod !== lod;
  if (changed || level.userData.lodShown !== true) for (let i = 0; i < 3; i++) if (levels[i]) setShown(levels[i]!, i === lod);
  holder.userData.lod = lod;
  holder.userData.g3Model = level.userData.g3Model;
  holder.userData.fallback = level.userData.fallback;
  return changed;
}

/**
 * Hidden levels must not be seen by anything: not drawn (visible) and not hit by raycasts (the camera boom raycasts the
 * builds group recursively, and three.js raycasts invisible objects too), so their layers are switched off while hidden.
 */
function setShown(level: THREE.Object3D, shown: boolean): void {
  level.visible = shown;
  level.userData.lodShown = shown;
  level.traverse((o) => {
    if (o.userData.lodMask === undefined) o.userData.lodMask = o.layers.mask;
    o.layers.mask = shown ? (o.userData.lodMask as number) : 0;
  });
}

/** Free every built level (geometry unless a level shares it). */
export function disposeLodHolder(holder: THREE.Object3D): void {
  for (const level of holder.userData.levels as Levels) {
    if (!level || level.userData.sharedGeometry) continue;
    level.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry?.dispose();
    });
  }
}
