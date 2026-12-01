import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/index.ts';

const loader = new GLTFLoader();
const partsCache = new Map<string, MeshPart[]>();

type MeshPart = { geo: THREE.BufferGeometry; mat: THREE.Material };

async function loadParts(url: string): Promise<MeshPart[]> {
  const hit = partsCache.get(url);
  if (hit) return hit;
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [];
  let mat: THREE.Material | null = null;
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    geos.push(geo);
    if (!mat) {
      const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      mat = src.clone();
      if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const m = mat as THREE.MeshStandardMaterial;
        m.roughness = Math.max(0.55, m.roughness ?? 0.8);
        m.metalness = Math.min(0.05, m.metalness ?? 0);
        m.side = THREE.DoubleSide;
      }
    }
  });
  if (!geos.length || !mat) throw new Error('no mesh in ' + url);
  // One draw call per tree species: merge trunk+foliage
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (!merged) throw new Error('merge failed ' + url);
  for (const g of geos) if (g !== merged) g.dispose();
  const parts = [{ geo: merged, mat }];
  partsCache.set(url, parts);
  return parts;
}

type Spec = { url: string; weight: number; scale: [number, number] };

function moontrailSpecs(): Spec[] {
  const n = (f: string) => `./assets/nature/${f}`;
  // Few templates → few InstancedMesh draw calls (budget ≤150)
  // Cap species count to keep InstancedMesh draw-calls inside budget
  return [
    { url: n('PineTree_1.glb'), weight: 4, scale: [1.15, 1.7] },
    { url: n('BirchTree_1.glb'), weight: 3, scale: [1.0, 1.45] },
    { url: n('CommonTree_2.glb'), weight: 2, scale: [1.05, 1.5] },
    { url: n('Rock_1.glb'), weight: 1, scale: [0.8, 1.3] },
    { url: n('Plant_2.glb'), weight: 2, scale: [0.7, 1.15] },
    { url: n('Bush_1.glb'), weight: 2, scale: [0.85, 1.25] },
    { url: n('BushBerries_1.glb'), weight: 1, scale: [0.8, 1.15] },
    { url: n('Grass_Short.glb'), weight: 1, scale: [0.65, 1.0] },
  ];
}

function floridaSpecs(): Spec[] {
  const n = (f: string) => `./assets/nature/${f}`;
  // Map Quaternius pack → Florida brief: royal palm, sabal-like, mangrove fringe, live-oak moss
  return [
    { url: n('PalmTree_1.glb'), weight: 4, scale: [1.35, 2.0] }, // royal palm
    { url: n('PalmTree_3.glb'), weight: 3, scale: [1.0, 1.45] }, // sabal-like
    { url: n('CommonTree_1.glb'), weight: 2, scale: [1.2, 1.7] }, // live oak / mangrove canopy
    { url: n('Bush_2.glb'), weight: 2, scale: [0.95, 1.4] }, // understory / hibiscus massing
  ];
}

function pickSpec(specs: Spec[], rnd: () => number): Spec {
  const total = specs.reduce((s, x) => s + x.weight, 0);
  let r = rnd() * total;
  for (const s of specs) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return specs[0];
}

export async function createGlbForest(game: Game, count: number): Promise<THREE.Group> {
  const group = new THREE.Group();
  group.name = 'trees';
  const florida = game.state.mapId === 'florida';
  const specs = florida ? floridaSpecs() : moontrailSpecs();
  const camp = game.state.camp;
  const lake = game.state.lake;

  const templates = new Map<string, MeshPart[]>();
  await Promise.all(
    specs.map(async (s) => {
      if (templates.has(s.url)) return;
      try {
        templates.set(s.url, await loadParts(s.url));
      } catch (e) {
        console.warn('glb forest skip', s.url, e);
      }
    }),
  );

  const buckets = new Map<string, THREE.Matrix4[]>();
  for (const s of specs) buckets.set(s.url, []);

  const dummy = new THREE.Object3D();
  let n = 0;
  const rnd = () => Math.random();

  const tryPlace = (x: number, z: number) => {
    if (n >= count) return false;
    if (Math.hypot(x - camp.x, z - camp.z) < 10) return false;
    const y = game.heightAt(x, z);
    if (y < 5.5 || y > 22) return false;
    if (Math.hypot(x - lake.x, z - lake.z) < 98) return false;
    const spec = pickSpec(specs, rnd);
    if (!templates.has(spec.url)) return false;
    const s = spec.scale[0] + rnd() * (spec.scale[1] - spec.scale[0]);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    buckets.get(spec.url)!.push(dummy.matrix.clone());
    n++;
    return true;
  };

  const face = Math.atan2(lake.x - camp.x, lake.z - camp.z);
  for (const r of [14, 24, 38, 56, 78]) {
    const ringN = Math.min(22, Math.floor(count / 5));
    for (let i = 0; i < ringN && n < count; i++) {
      const ang = (i / ringN) * Math.PI * 2;
      const jitter = ((i * 17) % 7) - 3;
      tryPlace(camp.x + Math.sin(ang) * (r + jitter), camp.z + Math.cos(ang) * (r + jitter * 0.7));
    }
  }
  for (let i = 0; i < 28 && n < count; i++) {
    const ang = face + (Math.random() - 0.5) * 1.4;
    const r = 18 + Math.random() * 55;
    tryPlace(camp.x + Math.sin(ang) * r, camp.z + Math.cos(ang) * r);
  }
  let guard = 0;
  while (n < count && guard < count * 30) {
    guard++;
    tryPlace((Math.random() - 0.5) * 1100, (Math.random() - 0.5) * 1100);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 6, 5);
  const trunkMat = new THREE.MeshBasicMaterial({ visible: false });
  const colliders = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, n));
  let ci = 0;

  for (const [url, mats] of buckets) {
    const parts = templates.get(url);
    if (!parts || !mats.length) continue;
    for (const part of parts) {
      const mesh = new THREE.InstancedMesh(part.geo, part.mat, mats.length);
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.computeBoundingSphere();
      mesh.userData.wind = part === parts[parts.length - 1];
      group.add(mesh);
    }
    for (const m of mats) {
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      m.decompose(pos, quat, scl);
      dummy.position.set(pos.x, pos.y + 2.8, pos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(Math.max(0.6, scl.x), 1, Math.max(0.6, scl.z));
      dummy.updateMatrix();
      if (ci < colliders.count) colliders.setMatrixAt(ci++, dummy.matrix);
    }
  }
  colliders.count = ci;
  colliders.instanceMatrix.needsUpdate = true;
  colliders.frustumCulled = false;
  colliders.computeBoundingSphere();
  colliders.name = 'tree-colliders';
  group.add(colliders);

  // One rock batch
  const rockUrl = './assets/nature/Rock_Moss_1.glb';
  try {
    if (!templates.has(rockUrl)) templates.set(rockUrl, await loadParts(rockUrl));
    const parts = templates.get(rockUrl);
    if (parts) {
      const mats: THREE.Matrix4[] = [];
      for (let i = 0; i < 60; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 12 + Math.random() * 95;
        const x = camp.x + Math.cos(ang) * r;
        const z = camp.z + Math.sin(ang) * r;
        const y = game.heightAt(x, z);
        if (y < 5.2 || Math.hypot(x - lake.x, z - lake.z) < 96) continue;
        dummy.position.set(x, y, z);
        dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.3);
        dummy.scale.setScalar(0.9 + Math.random() * 1.8);
        dummy.updateMatrix();
        mats.push(dummy.matrix.clone());
      }
      if (mats.length) {
        const mesh = new THREE.InstancedMesh(parts[0].geo, parts[0].mat, mats.length);
        mats.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    }
  } catch {
    /* optional */
  }

  return group;
}

export function updateForestWind(group: THREE.Group, t: number): void {
  const dummy = new THREE.Object3D();
  const m = new THREE.Matrix4();
  group.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh || !mesh.userData.wind) return;
    const n = Math.min(mesh.count, 48);
    for (let i = 0; i < n; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(dummy.position, dummy.quaternion, dummy.scale);
      dummy.rotation.z = Math.sin(t * 1.05 + dummy.position.x * 0.04 + i) * 0.02;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}
