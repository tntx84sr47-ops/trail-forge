/** LEAD perf (owner bench 2026-12-07: High = 752k triangles, p95 47 ms on the iPhone). Measurement only: `__tfTris()` counts
 *  the triangles the camera can see, grouped by the top-level object they belong to, plus how many of them also cast
 *  shadows (the shadow pass draws casters again). Nothing runs unless a test or a developer calls it. */
import * as THREE from 'three';
let sc: THREE.Scene | null = null, cam: THREE.Camera | null = null;
export function setCensus(scene: THREE.Scene, camera: THREE.Camera): void {
  sc = scene; cam = camera;
  (window as unknown as { __tfTris: () => unknown }).__tfTris = census;
}
function census() {
  if (!sc || !cam) return null;
  cam.updateMatrixWorld();
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const groups: Record<string, { tris: number; meshes: number; cast: number }> = {};
  const sphere = new THREE.Sphere();
  sc.updateMatrixWorld();
  sc.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || !(m.layers.mask & 1)) return; // rig-batch parts live on layer 30: nobody draws them
    const g = m.geometry as THREE.BufferGeometry;
    const per = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
    const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
    if (m.frustumCulled && !(m as THREE.InstancedMesh).isInstancedMesh) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (g.boundingSphere) { sphere.copy(g.boundingSphere).applyMatrix4(m.matrixWorld); if (!fr.intersectsSphere(sphere)) return; }
    }
    let top: THREE.Object3D = o;
    while (top.parent && top.parent !== sc) top = top.parent;
    const key = (top.name || top.type) + (o.name && o !== top ? '' : '');
    const e = (groups[key] ??= { tris: 0, meshes: 0, cast: 0 });
    const t = Math.round(per * inst);
    e.tris += t; e.meshes++; if (m.castShadow) e.cast += t;
  });
  const rows = Object.entries(groups).sort((a, b) => b[1].tris - a[1].tris);
  const total = rows.reduce((s, [, v]) => s + v.tris, 0);
  const cast = rows.reduce((s, [, v]) => s + v.cast, 0);
  return { total, cast, top: rows.slice(0, 14).map(([k, v]) => `${k}: ${Math.round(v.tris / 1000)}k (${v.meshes} meshes, shadow ${Math.round(v.cast / 1000)}k)`) };
}
