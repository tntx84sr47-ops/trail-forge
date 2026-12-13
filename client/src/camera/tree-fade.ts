/**
 * Count crowns between the camera and the hero, and teach their shared material
 * the dither. The material is not cloned per tree, so the instanced batch stays one draw.
 * A leftover shrink from the previous pass is put back once.
 */
import * as THREE from 'three';
import { blocksView } from '@shared/camera-play.ts';
import { installBasicVeil } from '../render/veil.ts';

const tmp = new THREE.Matrix4();
const pos = new THREE.Vector3();

function tall(mesh: THREE.InstancedMesh): boolean {
  const cached = mesh.userData.camH as number | undefined;
  if (cached != null) return cached > 1.4;
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const box = g.boundingBox;
  const h = box ? box.max.y - box.min.y : 0;
  mesh.userData.camH = h;
  return h > 1.4;
}

function restoreShrink(mesh: THREE.InstancedMesh): void {
  const stash = mesh.userData.camStash as Map<number, THREE.Matrix4> | undefined;
  if (!stash || stash.size === 0) return;
  for (const [i, m] of stash) {
    if (i < mesh.count) mesh.setMatrixAt(i, m);
  }
  stash.clear();
  mesh.instanceMatrix.needsUpdate = true;
}

/** How many crowns stand on the line. Also arms the dither on their material. */
export function fadeTreesBetween(
  root: THREE.Object3D,
  cam: THREE.Vector3,
  hx: number,
  hy: number,
  hz: number,
  on: boolean,
): number {
  let faded = 0;
  root.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) return;
    if (mesh.name === 'tree-colliders' || mesh.name === 'tree-impostors') return;
    const mat = mesh.material as THREE.Material;
    if (!Array.isArray(mat)) installBasicVeil(mat);
    restoreShrink(mesh);
    if (!on || !tall(mesh)) return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, tmp);
      pos.setFromMatrixPosition(tmp);
      const dx = pos.x - hx;
      const dz = pos.z - hz;
      if (dx * dx + dz * dz > 20 * 20) continue;
      if (blocksView(cam.x, cam.y, cam.z, hx, hy, hz, pos.x, pos.y + 1.6, pos.z, 1.7)) faded++;
    }
  });
  return faded;
}
