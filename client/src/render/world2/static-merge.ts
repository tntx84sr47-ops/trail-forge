/**
 * WORLD W10 — static props as one draw call: every plain opaque part of a prop that never moves on its own (a roadside
 * waymarker with its bench or spring, a rail, a shelter) is baked, in the prop's own space, into ONE mesh with vertex
 * colours and a shared material per (roughness, metalness) class. Parts the bake cannot stand in for (textures,
 * transparency, glow, custom shaders) stay as they are. Pure geometry, nothing saved.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { batchableMaterial } from './rig-batch';

const mats = new Map<string, THREE.MeshStandardMaterial>();
function sharedMat(rough: number, metal: number, side: THREE.Side): THREE.MeshStandardMaterial {
  const k = `${rough}|${metal}|${side}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side });
    m.name = 'static-merge';
    mats.set(k, m);
  }
  return m;
}

/**
 * Replace the plain parts under `root` by merged meshes (one per material class, usually one). Returns how many
 * draw calls were saved. `root` keeps its transform and name; the merged meshes become its direct children.
 */
export function mergeStaticProp(root: THREE.Object3D, opts: { castShadow?: boolean; receiveShadow?: boolean } = {}): number {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const classes = new Map<string, { geos: THREE.BufferGeometry[]; mat: THREE.MeshStandardMaterial; parts: THREE.Mesh[] }>();
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    const mat = m.material;
    if (!batchableMaterial(mat) || mat.map || !m.geometry.attributes.normal) return;
    const rough = Math.round(mat.roughness * 5) / 5;
    const metal = Math.round(mat.metalness * 5) / 5;
    const key = `${rough}|${metal}|${mat.side}`;
    let c = classes.get(key);
    if (!c) classes.set(key, (c = { geos: [], mat: sharedMat(rough, metal, mat.side), parts: [] }));
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([mat.color.r, mat.color.g, mat.color.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    c.geos.push(g);
    c.parts.push(m);
  });
  let saved = 0;
  for (const c of classes.values()) {
    if (c.parts.length < 2) {
      for (const g of c.geos) g.dispose();
      continue;
    }
    const merged = mergeGeometries(c.geos, false);
    for (const g of c.geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, c.mat);
    mesh.name = 'static-merge';
    mesh.castShadow = opts.castShadow ?? c.parts.some((p) => p.castShadow);
    mesh.receiveShadow = opts.receiveShadow ?? c.parts.some((p) => p.receiveShadow);
    for (const p of c.parts) p.removeFromParent();
    root.add(mesh);
    saved += c.parts.length - 1;
  }
  // drop groups left empty by the bake
  const empty: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o !== root && !(o as THREE.Mesh).isMesh && o.children.length === 0 && o.type === 'Group') empty.push(o);
  });
  for (const e of empty) e.removeFromParent();
  return saved;
}
