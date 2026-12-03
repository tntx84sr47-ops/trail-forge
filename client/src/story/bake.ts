import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

interface RigNpc {
  rig: { setAnim(a: string): void; update(dt: number, camera: THREE.Camera): void };
  group: THREE.Object3D;
  dispose(): void;
}

export interface BakedNpc {
  group: THREE.Object3D;
  setState(a: string): void;
  update(dt: number, camera: THREE.Camera): void;
  dispose(): void;
}

const KEEP = ['position', 'normal', 'uv', 'color'];

/**
 * A hero rig is ~14 separate meshes; two story characters near the camp would eat ~30 of the 150-call budget.
 * Bake the idle pose into one mesh per material (2 draw calls) and add a tiny breathing motion on the group.
 * Returns null when the geometries cannot be merged: the caller keeps the live rig.
 */
export function bakeNpc(v: RigNpc, camera: THREE.Camera): BakedNpc | null {
  try {
    v.rig.setAnim('idle');
    v.rig.update(0.3, camera);
    v.rig.update(0.3, camera);
    v.group.position.set(0, 0, 0);
    v.group.rotation.set(0, 0, 0);
    v.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(v.group.matrixWorld).invert();
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    v.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      const mat = Array.isArray(m.material) ? m.material[0]! : m.material;
      const g = m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const list = byMat.get(mat) ?? [];
      list.push(g);
      byMat.set(mat, list);
    });
    if (!byMat.size) return null;
    const holder = new THREE.Group();
    holder.name = v.group.name;
    for (const [mat, list] of byMat) {
      const names = KEEP.filter((n) => list.every((g) => g.getAttribute(n)));
      for (const g of list) {
        for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n);
        g.morphAttributes = {};
      }
      const indexed = list.every((g) => g.index);
      const parts = indexed ? list : list.map((g) => (g.index ? g.toNonIndexed() : g));
      const merged = mergeGeometries(parts, false);
      if (!merged) return null;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.frustumCulled = true;
      holder.add(mesh);
    }
    v.group.removeFromParent();
    let t = Math.random() * 6;
    return {
      group: holder,
      setState: () => undefined,
      update(dt) {
        t += dt;
        holder.scale.y = 1 + Math.sin(t * 1.8) * 0.008;
      },
      dispose() {
        holder.removeFromParent();
        holder.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        v.dispose();
      },
    };
  } catch {
    return null;
  }
}
