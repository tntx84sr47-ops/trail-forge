import * as THREE from 'three';
import { buildVillager } from './villager-lite-data.mjs';

export type LiteBody = 'adult' | 'child' | 'elder';
export interface LiteMotion { torso: number; left: number; right: number; legL: number; legR: number; head: number }
export interface LiteVillager {
  group: THREE.Group;
  /** One mesh/material, no shadow pass; actual renderer count must be verified. */
  calls: 1;
  triangles: number;
  headY: number;
  pose(motion: LiteMotion): void;
  dispose(): void;
}
export function createLiteVillager(seed: number, job: string, body: LiteBody = 'adult'): LiteVillager {
  const data = buildVillager(seed, job, body);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(data.skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(data.skinWeight, 4));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  const bones: THREE.Bone[] = data.bones.map((def) => {
    const b = new THREE.Bone();
    b.name = def.name;
    b.position.set(...def.position);
    return b;
  });
  data.bones.forEach((def, i) => {
    if (def.parent < 0) mesh.add(bones[i]!);
    else {
      const parent = data.bones[def.parent]!;
      bones[i]!.position.sub(new THREE.Vector3(...parent.position));
      bones[def.parent]!.add(bones[i]!);
    }
  });
  mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  // Conservative all-pose local bound, including tools. No per-frame vertex scan.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), data.poseRadius);
  mesh.frustumCulled = true;
  const group = new THREE.Group();
  group.name = 'lite-villager';
  group.add(mesh);
  let disposed = false;
  return {
    group, calls: 1, triangles: data.triangles, headY: data.headY,
    pose(p) {
      if (disposed || ![p.torso,p.head,p.left,p.right,p.legL,p.legR].every(Number.isFinite)) return;
      bones[1]!.rotation.x = p.torso;
      bones[2]!.rotation.y = p.head;
      bones[3]!.rotation.x = p.left;
      bones[4]!.rotation.x = -Math.max(0, -p.left) * 0.35;
      bones[5]!.rotation.x = p.right;
      bones[6]!.rotation.x = -Math.max(0, -p.right) * 0.35;
      bones[7]!.rotation.x = p.legL;
      bones[8]!.rotation.x = Math.max(0, -p.legL * 0.65);
      bones[9]!.rotation.x = p.legR;
      bones[10]!.rotation.x = Math.max(0, -p.legR * 0.65);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      skeleton.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
