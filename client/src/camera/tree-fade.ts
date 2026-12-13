/**
 * A tree that stands between the camera and the hero steps out of the line.
 * The forest is one shared material, so one crown cannot go glassy on its own:
 * that would fade every tree of the same kind. The blocking crown shrinks for
 * the frames it covers the hero, then grows back.
 */
import * as THREE from 'three';
import { blocksView } from '@shared/camera-play.ts';

const tmp = new THREE.Matrix4();
const out = new THREE.Matrix4();
const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const scl = new THREE.Vector3();
const tiny = new THREE.Vector3(0.07, 0.07, 0.07);

function colLen(m: THREE.Matrix4): number {
  const e = m.elements;
  return Math.hypot(e[0]!, e[1]!, e[2]!);
}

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

/** Shrink blocking crowns. Returns how many are stepped aside this frame. */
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
    if (!tall(mesh)) return;
    const stash = (mesh.userData.camStash ??= new Map<number, THREE.Matrix4>()) as Map<number, THREE.Matrix4>;
    let dirty = false;
    const n = mesh.count;
    for (const i of [...stash.keys()]) {
      if (i >= n) {
        stash.delete(i);
        dirty = true;
      }
    }
    for (let i = 0; i < n; i++) {
      mesh.getMatrixAt(i, tmp);
      const shrunk = colLen(tmp) < 0.2;
      if (!shrunk && stash.has(i)) stash.delete(i);
      const base = shrunk ? stash.get(i) : tmp;
      if (!base) continue;
      pos.setFromMatrixPosition(base);
      const dx = pos.x - hx;
      const dz = pos.z - hz;
      const near = dx * dx + dz * dz < 20 * 20;
      const block = on && near && blocksView(cam.x, cam.y, cam.z, hx, hy, hz, pos.x, pos.y + 1.6, pos.z, 1.7);
      if (block) {
        if (!shrunk) stash.set(i, tmp.clone());
        const src = stash.get(i)!;
        src.decompose(pos, quat, scl);
        out.compose(pos, quat, tiny);
        mesh.setMatrixAt(i, out);
        dirty = true;
        faded++;
      } else if (shrunk && stash.has(i)) {
        mesh.setMatrixAt(i, stash.get(i)!);
        stash.delete(i);
        dirty = true;
      }
    }
    if (!on && stash.size) {
      for (const [i, m] of stash) {
        if (i < n) mesh.setMatrixAt(i, m);
      }
      stash.clear();
      dirty = true;
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  });
  return faded;
}
