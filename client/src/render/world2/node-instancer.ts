/**
 * WORLD W19 — harvest nodes as instances. The ResourceView keeps one logical Group per node (position, spin, the
 * hp-driven scale, the near-node bob, visibility) exactly as before, but those groups are never drawn: every frame
 * their part meshes are written as instance matrices into ONE InstancedMesh per (geometry, material) pair, so 14
 * trees / rocks / tufts / crates cost one draw (+ one shadow) call per kind instead of one per node.
 * Pure three.js, no saved state.
 */
import * as THREE from 'three';

type Slot = { mesh: THREE.InstancedMesh; used: number };

export class NodeInstancer {
  readonly group = new THREE.Group();
  private slots = new Map<string, Slot>();
  private ids = new WeakMap<object, number>();
  private nextId = 1;
  private m = new THREE.Matrix4();
  private capacity: number;

  constructor(capacity = 16) {
    this.capacity = capacity;
    this.group.name = 'resource-nodes';
  }

  private id(o: object): number {
    let i = this.ids.get(o);
    if (!i) this.ids.set(o, (i = this.nextId++));
    return i;
  }

  private slot(part: THREE.Mesh): Slot {
    const mat = part.material as THREE.Material;
    const key = `${this.id(part.geometry)}|${this.id(mat)}`;
    let s = this.slots.get(key);
    if (!s) {
      const mesh = new THREE.InstancedMesh(part.geometry, mat, this.capacity);
      mesh.name = 'resource-nodes:' + (part.parent?.userData.kind ?? 'node');
      mesh.castShadow = part.castShadow;
      mesh.receiveShadow = part.receiveShadow;
      mesh.count = 0;
      s = { mesh, used: 0 };
      this.slots.set(key, s);
      this.group.add(mesh);
    }
    return s;
  }

  /** Write every visible part of every node into the instance buffers. `nodes` are plain groups never added to a scene. */
  update(nodes: Iterable<THREE.Object3D>): void {
    for (const s of this.slots.values()) s.used = 0;
    for (const n of nodes) {
      if (!n.visible) continue;
      n.updateMatrix();
      for (const c of n.children) {
        const part = c as THREE.Mesh;
        if (!part.isMesh || !part.visible) continue;
        part.updateMatrix();
        const s = this.slot(part);
        if (s.used >= s.mesh.instanceMatrix.count) this.grow(s);
        this.m.multiplyMatrices(n.matrix, part.matrix);
        s.mesh.setMatrixAt(s.used++, this.m);
      }
    }
    for (const s of this.slots.values()) {
      s.mesh.count = s.used;
      s.mesh.visible = s.used > 0;
      if (!s.used) continue;
      s.mesh.instanceMatrix.needsUpdate = true;
      s.mesh.computeBoundingSphere(); // culls by where the instances are now (≤ 16 of them, cheap)
    }
  }

  private grow(s: Slot): void {
    const old = s.mesh;
    const mesh = new THREE.InstancedMesh(old.geometry, old.material, old.instanceMatrix.count * 2);
    mesh.name = old.name;
    mesh.castShadow = old.castShadow;
    mesh.receiveShadow = old.receiveShadow;
    for (let i = 0; i < old.instanceMatrix.count; i++) {
      old.getMatrixAt(i, this.m);
      mesh.setMatrixAt(i, this.m);
    }
    this.group.remove(old);
    old.dispose();
    this.group.add(mesh);
    s.mesh = mesh;
  }

  /** Draw calls this instancer costs now (visible kinds). */
  get calls(): number {
    let n = 0;
    for (const s of this.slots.values()) if (s.mesh.visible) n++;
    return n;
  }
}
