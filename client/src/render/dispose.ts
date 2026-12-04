import type * as THREE from 'three';

/**
 * Free the GPU buffers of geometries a removed view created for itself. Subtrees (or meshes) flagged
 * `userData.sharedGeo` use geometry that lives in a cache or template (GLB clones, model kit) and are skipped.
 * Materials are left alone: they are cheap and a re-added view would only recompile them.
 */
export function disposeOwnedGeometry(root: THREE.Object3D): void {
  if (root.userData.sharedGeo) return;
  const mesh = root as THREE.Mesh;
  if (mesh.isMesh) mesh.geometry?.dispose();
  for (const c of root.children) disposeOwnedGeometry(c);
}
