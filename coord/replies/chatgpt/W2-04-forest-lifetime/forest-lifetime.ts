import type * as THREE from 'three';

// Only per-forest resources are registered. Shared GLB/art templates are never disposed here.
const releases = new WeakMap<THREE.Group, () => void>();

export function ownForest(root: THREE.Group, instances: readonly THREE.InstancedMesh[], geometries: readonly THREE.BufferGeometry[], materials: readonly THREE.Material[], lod?: { dispose(): void }): void {
  releases.set(root, () => {
    for (const mesh of new Set(instances)) mesh.dispose();
    for (const geo of new Set(geometries)) geo.dispose();
    for (const mat of new Set(materials)) mat.dispose();
    lod?.dispose();
  });
}

export function releaseForest(root: THREE.Group): void {
  const release = releases.get(root);
  if (!release) return;
  releases.delete(root);
  release();
}
