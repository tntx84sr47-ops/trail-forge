import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** WORLD W19: harvest nodes as instances (client/src/render/world2/node-instancer.ts). Needs client three (G214 pattern). */
const threeOk = existsSync(path.resolve('client/node_modules/three/package.json'));

describe.skipIf(!threeOk)('W19 NodeInstancer', () => {
  it('draws every node of a kind with one InstancedMesh, at the node transform, skipping hidden nodes', async () => {
    const THREE = await import('three');
    const { NodeInstancer } = await import('../client/src/render/world2/node-instancer.ts');
    const rockGeo = new THREE.SphereGeometry(0.4, 6, 4);
    const tuftGeo = new THREE.SphereGeometry(0.2, 6, 4);
    const rockMat = new THREE.MeshStandardMaterial();
    const tuftMat = new THREE.MeshStandardMaterial();
    const node = (geo: import('three').BufferGeometry, mat: import('three').Material, x: number, partY = 0) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(geo, mat);
      m.position.y = partY;
      g.add(m);
      g.position.set(x, 2, 0);
      g.scale.setScalar(0.5);
      return g;
    };
    const nodes = [node(rockGeo, rockMat, 0), node(rockGeo, rockMat, 10), node(rockGeo, rockMat, 20), node(tuftGeo, tuftMat, 5, 0.4)];
    nodes[2]!.visible = false;
    const inst = new NodeInstancer(2);
    inst.update(nodes);
    const meshes = inst.group.children as import('three').InstancedMesh[];
    expect(meshes.length).toBe(2);
    expect(inst.calls).toBe(2);
    const rocks = meshes.find((m) => m.geometry === rockGeo)!;
    expect(rocks.count).toBe(2);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    rocks.getMatrixAt(1, m);
    p.setFromMatrixPosition(m);
    expect([p.x, p.y, p.z]).toEqual([10, 2, 0]);
    const tuft = meshes.find((x) => x.geometry === tuftGeo)!;
    tuft.getMatrixAt(0, m);
    p.setFromMatrixPosition(m);
    expect(p.y).toBeCloseTo(2 + 0.4 * 0.5); // part offset is scaled by the node

    // more nodes than the capacity: the buffer grows, still one mesh per kind
    nodes[2]!.visible = true;
    nodes.push(node(rockGeo, rockMat, 30));
    inst.update(nodes);
    const rocks2 = (inst.group.children as import('three').InstancedMesh[]).filter((x) => x.geometry === rockGeo);
    expect(rocks2.length).toBe(1);
    expect(rocks2[0]!.count).toBe(4);

    // a kind with no visible node draws nothing
    for (const n of nodes) if ((n.children[0] as import('three').Mesh).geometry === tuftGeo) n.visible = false;
    inst.update(nodes);
    expect(inst.calls).toBe(1);
  });

});
