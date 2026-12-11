import type * as THREE from 'three';

// Only factories that own every supplied resource may register it here.
// Shared texture caches, GLB templates, and sky uniforms are never inferred by traversal.
const releases = new WeakMap<THREE.Object3D, () => void>();

export function ownWorldPart(root: THREE.Object3D, meshes: readonly THREE.Mesh[], textures: readonly THREE.Texture[] = []): void {
  const geometries = new Set(meshes.map((mesh) => mesh.geometry));
  const materials = new Set(meshes.flatMap((mesh) => Array.isArray(mesh.material) ? mesh.material : [mesh.material]));
  const instances = new Set(meshes.filter((mesh): mesh is THREE.InstancedMesh => (mesh as THREE.InstancedMesh).isInstancedMesh === true));
  const ownedTextures = new Set(textures);
  releases.set(root, () => {
    for (const mesh of instances) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of ownedTextures) texture.dispose();
  });
}

export function releaseWorldPart(root: THREE.Object3D): void {
  const release = releases.get(root);
  if (!release) return;
  releases.delete(root);
  release();
}
