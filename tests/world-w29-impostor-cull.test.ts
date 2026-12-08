import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** WORLD W29 (S-66e4f05): the far tree impostors are culled by cell, their per-instance aTile / aSize travel with them. */
const threeOk = existsSync(path.resolve('client/node_modules/three/package.json'));

describe.skipIf(!threeOk)('W29 impostor culling', () => {
  it('draws only impostors in front of the camera, each with its own tile and size', async () => {
    const THREE = await import('three');
    const { cullVegetation } = await import('../client/src/render/world2/sector-cull.ts');
    const n = 40;
    const geo = new THREE.PlaneGeometry(1, 1);
    const tile = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    const size = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    geo.setAttribute('aTile', tile);
    geo.setAttribute('aSize', size);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), n);
    mesh.name = 'tree-impostors';
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    // instance i: x = i * 50 - 1000 (a distinct cell each), z = -300 in front of the camera for even i, +300 behind for odd i
    for (let i = 0; i < n; i++) {
      m.makeTranslation(i * 50 - 1000, 0, i % 2 ? 300 : -300);
      mesh.setMatrixAt(i, m);
      tile.setX(i, i);
      size.setXY(i, i + 0.5, i + 0.25);
    }
    const trees = new THREE.Group();
    trees.name = 'trees';
    trees.add(mesh);
    const cam = new THREE.PerspectiveCamera(90, 1, 0.1, 5000); // looks down -z
    cam.updateMatrixWorld();
    cullVegetation(cam, [trees]);
    expect(mesh.count).toBeGreaterThan(0);
    expect(mesh.count).toBeLessThan(n / 2 + 1); // the half behind the camera is gone
    const arr = mesh.instanceMatrix.array as Float32Array;
    for (let k = 0; k < mesh.count; k++) {
      const x = arr[k * 16 + 12]!;
      const z = arr[k * 16 + 14]!;
      const i = Math.round((x + 1000) / 50);
      expect(z).toBe(-300);
      expect(tile.getX(k)).toBe(i);
      expect(size.getX(k)).toBeCloseTo(i + 0.5, 5);
      expect(size.getY(k)).toBeCloseTo(i + 0.25, 5);
    }
  });
});
