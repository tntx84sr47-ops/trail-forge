import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** WORLD W20 (P0 S-d4892d5): a building keeps its built LOD levels. Needs client three (G214 pattern). */
const threeOk = existsSync(path.resolve('client/node_modules/three/package.json'));

describe.skipIf(!threeOk)('W20 build LOD cache', () => {
  it('builds each level once, then only shows / hides it; hidden levels are not raycast', async () => {
    const THREE = await import('three');
    const { lodHolder, showLod, disposeLodHolder } = await import('../client/src/world/build-lod-cache.ts');
    let made = 0;
    const make = (size: number, g3Model?: string) => () => {
      made++;
      const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial());
      m.position.set(5, 5, 5); // a creator's own placement is reset: the holder carries the place
      if (g3Model) m.userData.g3Model = g3Model;
      return m;
    };
    const h = lodHolder();
    h.position.set(100, 0, 0);
    expect(showLod(h, 0, make(4, 'house_a'))).toBe(true);
    expect(h.userData.g3Model).toBe('house_a');
    expect(showLod(h, 1, make(3))).toBe(true);
    expect(h.userData.g3Model).toBeUndefined();
    expect(showLod(h, 2, make(2))).toBe(true);
    // walking back and forth across the band edges: nothing is built again
    for (const lod of [1, 0, 1, 2, 1, 0] as const) showLod(h, lod, make(9));
    expect(made).toBe(3);
    expect(h.userData.built).toBe(3);
    expect(showLod(h, 0, make(9))).toBe(false); // same level again: no change
    const shown = h.children.filter((c) => c.visible);
    expect(shown.length).toBe(1);
    expect(h.userData.g3Model).toBe('house_a');
    expect(h.children.every((c) => c.position.x === 0)).toBe(true);

    // a ray through the building hits only the shown level (the near box, 4 m wide → enters at x = 98)
    h.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(90, 0, 0), new THREE.Vector3(1, 0, 0));
    const group = new THREE.Group();
    group.add(h);
    group.updateMatrixWorld(true);
    const hits = ray.intersectObjects([group], true);
    expect(hits[0]!.point.x).toBeCloseTo(98);
    expect(new Set(hits.map((x) => x.object)).size).toBe(1);

    // switching restores the hidden level's layers
    showLod(h, 2, make(9));
    group.updateMatrixWorld(true);
    expect(ray.intersectObjects([group], true)[0]!.point.x).toBeCloseTo(99);

    let disposed = 0;
    for (const c of h.children) (c as import('three').Mesh).geometry.addEventListener('dispose', () => disposed++);
    disposeLodHolder(h);
    expect(disposed).toBe(3);
  });
});
