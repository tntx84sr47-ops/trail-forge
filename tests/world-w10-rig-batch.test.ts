import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** WORLD W10 rig batching (client/src/render/world2/rig-batch.ts). Mesh suite: needs client three (G214 pattern). */
const threeOk = existsSync(path.resolve('client/node_modules/three/package.json'));

async function load() {
  const THREE = await import('three');
  const rb = await import('../client/src/render/world2/rig-batch.ts');
  return { THREE, ...rb };
}

/** A small rig: hips → arm joint; 3 plain parts (two classes), one glassy, one glowing. */
async function rig() {
  const { THREE } = await load();
  const root = new THREE.Group();
  const hips = new THREE.Group();
  const arm = new THREE.Group();
  arm.position.set(0.3, 1.2, 0);
  root.add(hips);
  hips.add(arm);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x884422, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b898, roughness: 0.8 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4, metalness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.3), cloth);
  body.position.y = 1;
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), skin);
  hand.position.set(0, -0.5, 0);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), cloth);
  sleeve.position.y = -0.25;
  const tool = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), iron);
  const tool2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), iron);
  tool.position.set(0, -0.6, 0.1);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5 }));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshStandardMaterial({ emissive: 0xffaa00, emissiveIntensity: 2 }));
  hips.add(body, glass, glow);
  arm.add(hand, sleeve, tool, tool2);
  root.position.set(10, 0, -4);
  root.rotation.y = 0.7;
  return { THREE, root, arm, body, hand, sleeve, tool, tool2, glass, glow, cloth, skin };
}

/** World position of a batched vertex, done the way the skinning shader does it (attached bind mode). */
function skinnedWorld(THREE: typeof import('three'), sk: import('three').SkinnedMesh, i: number) {
  sk.updateMatrixWorld(true);
  sk.skeleton.update();
  const bone = sk.geometry.attributes.skinIndex!.getX(i);
  const m = new THREE.Matrix4().fromArray(sk.skeleton.boneMatrices!, bone * 16);
  const v = new THREE.Vector3().fromBufferAttribute(sk.geometry.attributes.position as import('three').BufferAttribute, i);
  v.applyMatrix4(sk.bindMatrix).applyMatrix4(m).applyMatrix4(sk.bindMatrixInverse).applyMatrix4(sk.matrixWorld);
  return { v, bone };
}

describe('W10 rig batch', () => {
  it.skipIf(!threeOk)('bakes plain parts into one skinned mesh per material class; glass and glow keep drawing themselves', async () => {
    const { THREE, root, body, hand, glass, glow } = await rig();
    const { batchRig, RIG_HIDDEN_LAYER } = await load();
    const b = batchRig(root)!;
    expect(b).toBeTruthy();
    // cloth + skin share a class (same roughness / metalness), iron is its own class
    expect(b.meshes.length).toBe(2);
    expect(b.parts.length).toBe(5);
    expect(body.layers.isEnabled(0)).toBe(false);
    expect(hand.layers.isEnabled(RIG_HIDDEN_LAYER)).toBe(true);
    expect(glass.layers.isEnabled(0)).toBe(true);
    expect(glow.layers.isEnabled(0)).toBe(true);
    // visible flags untouched (game code reads them)
    expect(body.visible && hand.visible).toBe(true);
    expect(batchRig(root)).toBe(b); // idempotent
  });

  it.skipIf(!threeOk)('every batched vertex lands exactly where its part puts it, after the rig moves and the arm swings', async () => {
    const { THREE, root, arm } = await rig();
    const { batchRig } = await load();
    const b = batchRig(root)!;
    root.position.set(-3, 2, 5);
    arm.rotation.set(0.9, 0.2, -0.4);
    root.updateMatrixWorld(true);
    const parts = new Map(b.parts.map((p) => [p.mesh, p]));
    for (const sk of b.meshes) {
      const bones = sk.skeleton.bones as unknown as import('three').Mesh[];
      for (let i = 0; i < sk.geometry.attributes.position!.count; i += 7) {
        const { v, bone } = skinnedWorld(THREE, sk, i);
        const part = parts.get(bones[bone]!)!;
        const local = new THREE.Vector3().fromBufferAttribute(part.mesh.geometry.attributes.position as import('three').BufferAttribute, i - part.start);
        const want = local.applyMatrix4(part.mesh.matrixWorld);
        expect(v.distanceTo(want)).toBeLessThan(1e-4);
      }
    }
  });

  it.skipIf(!threeOk)('a hidden part (or hidden joint) collapses; shown again it comes back', async () => {
    const { THREE, root, arm, tool } = await rig();
    const { batchRig } = await load();
    const b = batchRig(root)!;
    const p = b.parts.find((q) => q.mesh === tool)!;
    const sk = b.meshes[p.batch]!;
    const at = (bone: number) => new THREE.Matrix4().fromArray(sk.skeleton.boneMatrices!, bone * 16);
    const bone = (sk.skeleton.bones as unknown[]).indexOf(tool);
    tool.visible = false;
    root.updateMatrixWorld(true);
    sk.skeleton.update();
    expect(at(bone).determinant()).toBe(0);
    expect(at(bone).elements.every((e) => e === 0)).toBe(true);
    tool.visible = true;
    arm.visible = false;
    sk.skeleton.update();
    expect(at(bone).elements.every((e) => e === 0)).toBe(true);
    arm.visible = true;
    sk.skeleton.update();
    at(bone).elements.forEach((e, k) => expect(e).toBeCloseTo(tool.matrixWorld.elements[k]!, 5));
    // detached from the rig: collapses too
    tool.removeFromParent();
    sk.skeleton.update();
    expect(at(bone).elements.every((e) => e === 0)).toBe(true);
  });

  it.skipIf(!threeOk)('a material colour change (coat paint, mood tint) repaints only that part', async () => {
    const { root, hand, skin } = await rig();
    const { batchRig, rigBatchStats } = await load();
    const b = batchRig(root)!;
    const p = b.parts.find((q) => q.mesh === hand)!;
    const sk = b.meshes[p.batch]!;
    const col = sk.geometry.attributes.color as import('three').BufferAttribute;
    root.updateMatrixWorld(true);
    sk.skeleton.update();
    const before = rigBatchStats.recolours;
    const v0 = col.version;
    sk.skeleton.update(); // nothing changed: no upload
    expect(col.version).toBe(v0);
    skin.color.setHex(0xff0000);
    sk.skeleton.update();
    expect(rigBatchStats.recolours).toBe(before + 1);
    expect(col.getX(p.start)).toBeCloseTo(1, 5);
    expect(col.getY(p.start)).toBeCloseTo(0, 5);
    const other = b.parts.find((q) => q.batch === p.batch && q.mesh !== hand)!;
    expect(col.getX(other.start)).not.toBeCloseTo(1, 3);
  });

  it.skipIf(!threeOk)('a swapped-in glassy material or a new geometry falls back: the part draws itself again', async () => {
    const { THREE, root, hand, body } = await rig();
    const { batchRig } = await load();
    const b = batchRig(root)!;
    hand.material = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.3 });
    body.geometry = new THREE.BoxGeometry(1, 1, 1);
    for (const sk of b.meshes) sk.skeleton.update();
    expect(hand.layers.isEnabled(0)).toBe(true);
    expect(body.layers.isEnabled(0)).toBe(true);
    expect(b.parts.filter((p) => p.dead).length).toBe(2);
  });

  it.skipIf(!threeOk)('dispose restores the rig as it was; keepRigBatched rebakes when gear is added (3+ new parts)', async () => {
    const { THREE, root, arm, body } = await rig();
    const { batchRig, keepRigBatched } = await load();
    const b = batchRig(root)!;
    b.dispose();
    expect(body.layers.isEnabled(0)).toBe(true);
    let n = 0;
    root.traverse((o) => (n += o.name === 'rig-batch' ? 1 : 0));
    expect(n).toBe(0);
    expect(root.userData.rigBatch).toBeUndefined();
    keepRigBatched(root, 1000, 1, 0);
    const first = root.userData.rigBatch;
    expect(first).toBeTruthy();
    const mat = new THREE.MeshStandardMaterial({ color: 0x225588, roughness: 0.8 });
    for (let i = 0; i < 4; i++) arm.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat));
    keepRigBatched(root, 1000, 1, 500); // too soon: not looked at
    expect(root.userData.rigBatch).toBe(first);
    keepRigBatched(root, 1000, 1, 1001);
    expect(root.userData.rigBatch).not.toBe(first);
    expect((root.userData.rigBatch as { parts: unknown[] }).parts.length).toBe(9);
    const again = root.userData.rigBatch;
    keepRigBatched(root, 1000, 1, 5000); // nothing new: kept
    expect(root.userData.rigBatch).toBe(again);
    expect(root.userData.rigBatch).toBeTruthy();
  });

  it.skipIf(!threeOk)('a real villager draws in at most 2 calls at rest (was ~12)', async () => {
    const THREE = await import('three');
    const { createVillager } = await import('../client/src/actors/npc-look.ts');
    const g = createVillager({ id: 'n7', palette: 1, gender: 'f', role: 'adult', profession: 'woodcutter', x: 0, y: 0, z: 0 } as never);
    expect(g.userData.rigBatch).toBeTruthy();
    let calls = 0;
    const walk = (o: import('three').Object3D) => {
      if (!o.visible) return;
      if (((o as import('three').Mesh).isMesh) && o.layers.isEnabled(0)) calls++;
      o.children.forEach(walk);
    };
    walk(g);
    expect(calls).toBeLessThanOrEqual(2);
    expect(THREE.REVISION).toBeTruthy();
  });

  it.skipIf(!threeOk)('a prototype-wide shader patch (atmosphere height fog) does not block batching; a per-material one does', async () => {
    const { THREE, batchableMaterial } = await load();
    const proto = THREE.Material.prototype as unknown as { onBeforeCompile: (...a: unknown[]) => void };
    const prev = proto.onBeforeCompile;
    proto.onBeforeCompile = function (...a: unknown[]) {
      prev.apply(this, a);
    };
    try {
      expect(batchableMaterial(new THREE.MeshStandardMaterial())).toBe(true);
      const wind = new THREE.MeshStandardMaterial();
      wind.onBeforeCompile = () => {};
      expect(batchableMaterial(wind)).toBe(false);
    } finally {
      proto.onBeforeCompile = prev;
    }
  });
});

describe('W10 static props', () => {
  it.skipIf(!threeOk)('a waymarker with its bench becomes one draw call, in place', async () => {
    const THREE = await import('three');
    const { mergeStaticProp } = await import('../client/src/render/world2/static-merge.ts');
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a5530, roughness: 0.95 });
    const board = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.9 });
    const glow = new THREE.MeshStandardMaterial({ emissive: 0xffaa00, emissiveIntensity: 2 });
    const g = new THREE.Group();
    g.position.set(5, 1, 7);
    g.rotation.y = 1.1;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.9, 6), wood);
    post.position.y = 0.95;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.05), board);
    sign.position.set(0, 1.6, 0.06);
    const side = new THREE.Group();
    side.position.set(1.3, 0, -0.4);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.07, 0.38), wood);
    seat.position.y = 0.45;
    side.add(seat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1), glow);
    g.add(post, sign, side, lamp);
    g.updateMatrixWorld(true);
    const seatTop = new THREE.Box3().setFromObject(seat);
    expect(mergeStaticProp(g)).toBe(2);
    const meshes: import('three').Mesh[] = [];
    g.traverse((o) => (o as import('three').Mesh).isMesh && meshes.push(o as import('three').Mesh));
    expect(meshes.length).toBe(2); // merged + the glowing lamp
    const merged = meshes.find((m) => m.name === 'static-merge')!;
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(merged);
    expect(box.containsBox(seatTop.expandByScalar(-1e-3))).toBe(true);
    // colours carried: the board's lighter tan is in the vertex colours
    const col = merged.geometry.attributes.color!;
    let tan = false;
    for (let i = 0; i < col.count; i++) if (Math.abs(col.getX(i) - board.color.r) < 1e-6) tan = true;
    expect(tan).toBe(true);
  });
});
