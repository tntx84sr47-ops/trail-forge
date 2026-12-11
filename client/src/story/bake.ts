import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { animationGround, setAnimationGround } from '../actors/grounding';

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
export function bakeNpc(v: RigNpc, camera: THREE.Camera, grounded = v.group.name !== 'keeper_iva'): BakedNpc | null {
  // Merged geometry is in the old root's local space. Preserve the root's authored scale.
  const scratch = new Set<THREE.BufferGeometry>();
  const output = new Set<THREE.BufferGeometry>();
  let committed = false;
  try {
    // The standing snapshot is local geometry, not a foot solve at the world origin.
    // Poser reads both the global terrain and its focus/interest during update.
    // Keep this scope synchronous; even a failing rig must restore the active game context.
    const previousGround = animationGround();
    setAnimationGround(undefined);
    try {
      v.rig.setAnim('idle');
      v.rig.update(0.3, camera);
      v.rig.update(0.3, camera);
    } finally {
      setAnimationGround(previousGround);
    }
    // The inverse root matrix already removes translation/rotation from the bake.
    // Do not reset the live root (the caller may need it if merging fails).
    v.group.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(v.group.matrixWorld).invert();
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    let unsupported = false;
    v.group.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // This existing rigid bake cannot represent skinning, instancing, material groups
      // or active morphs faithfully. Retain the live rig rather than silently flattening it.
      if ((m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.morphTargetInfluences?.some(x => x !== 0)) {
        unsupported = true;
        return;
      }
      const mat = m.material;
      const g = m.geometry.clone();
      scratch.add(g);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const list = byMat.get(mat) ?? [];
      list.push(g);
      byMat.set(mat, list);
    });
    if (unsupported || !byMat.size) return null;
    const holder = new THREE.Group();
    holder.name = v.group.name;
    holder.position.copy(v.group.position);
    holder.quaternion.copy(v.group.quaternion);
    holder.scale.copy(v.group.scale);
    const baseY = holder.scale.y;
    if (![holder.scale.x, baseY, holder.scale.z].every(s => Number.isFinite(s) && s > 0)) return null;
    let minY = Infinity;
    for (const [mat, list] of byMat) {
      const names = KEEP.filter((n) => list.every((g) => g.getAttribute(n)));
      for (const g of list) {
        for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n);
        g.morphAttributes = {};
      }
      const indexed = list.every((g) => g.index);
      const parts = indexed ? list : list.map((g) => {
        if (!g.index) return g;
        const flat = g.toNonIndexed();
        scratch.add(flat);
        return flat;
      });
      const merged = mergeGeometries(parts, false);
      if (!merged) return null;
      output.add(merged);
      merged.computeBoundingBox();
      const bounds = merged.boundingBox;
      if (!bounds || bounds.isEmpty() || ![bounds.min.x,bounds.min.y,bounds.min.z,bounds.max.x,bounds.max.y,bounds.max.z].every(Number.isFinite)) return null;
      minY = Math.min(minY, bounds.min.y);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.frustumCulled = true;
      holder.add(mesh);
    }
    // For standing land NPCs, translate every material bucket by ONE common offset.
    // This keeps seams and relative geometry unchanged and the contact plane at local y=0.
    // Spectral presentation remains ungrounded. World placement still owns terrain height.
    if (grounded) {
      if (!Number.isFinite(minY)) return null;
      for (const geometry of output) geometry.translate(0, -minY, 0);
    }
    v.group.removeFromParent();
    let t = Math.random() * 6;
    committed = true;
    return {
      group: holder,
      setState: () => undefined,
      update(dt) {
        t += dt;
        holder.scale.y = baseY * (1 + Math.sin(t * 1.8) * 0.008);
      },
      dispose() {
        holder.removeFromParent();
        holder.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        v.dispose();
      },
    };
  } catch {
    return null;
  } finally {
    for (const g of scratch) g.dispose();
    if (!committed) for (const g of output) g.dispose();
  }
}
