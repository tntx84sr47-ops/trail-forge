import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/index.ts';
import { mapSeed, seededRng } from './rocks.ts';
import { applyWind } from './wind.ts';
import { ForestLOD, type Species } from './impostors.ts';
import { artTreeParts } from './gfx-trees-live'; // ==== LEAD ==== ChatGPT tree art
import { forestLookActive, lookTreeParts, whenForestAtlas } from './forest-look'; // ==== GROK:forest ====
import { regionAt } from '@shared/world2-spawn.ts'; // ==== GROK:forest ==== lake broadleaf → alder / cottonwood
import { fillWorld2Forest, world2ForestSpecs } from './world2/region-forest.ts'; // ==== WORLD ==== T-33 T33c region trees

const loader = new GLTFLoader();
const partsCache = new Map<string, MeshPart[]>();

type MeshPart = { geo: THREE.BufferGeometry; mat: THREE.Material };

const FOLIAGE_LIFT = 1.9;

const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
/** Same look as treeMat but the crown moves with the shared wind; rocks keep the still material. */
const windTreeMat = treeMat.clone();
applyWind(windTreeMat, { height: 7, amp: 0.55 });
const windBushMat = treeMat.clone();
applyWind(windBushMat, { height: 1.6, amp: 0.2 });

/** Bakes each source material's colour into vertex colours so trunk + crown merge into a single draw call. */
async function loadParts(url: string): Promise<MeshPart[]> {
  const hit = partsCache.get(url);
  if (hit) return hit;
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    const src = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const base = src.color ?? new THREE.Color(0.4, 0.4, 0.4);
    const foliage = /green|leaf|foliage|bush|grass/i.test(src.name) || base.g > base.r * 1.3;
    const lift = foliage ? FOLIAGE_LIFT : 1.15;
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    const pos = geo.attributes.position;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      minY = Math.min(minY, pos.getY(i));
      maxY = Math.max(maxY, pos.getY(i));
    }
    for (let i = 0; i < n; i++) {
      // Darker toward the crown's underside, lighter at the tips: reads as volume even under flat light
      const k = foliage ? 0.72 + 0.5 * ((pos.getY(i) - minY) / Math.max(0.001, maxY - minY)) : 1;
      colors[i * 3] = base.r * lift * k * (foliage ? 0.9 : 1);
      colors[i * 3 + 1] = base.g * lift * k * (foliage ? 1.15 : 1);
      colors[i * 3 + 2] = base.b * lift * k * (foliage ? 0.8 : 1);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    geos.push(geo);
  });
  if (!geos.length) throw new Error('no mesh in ' + url);
  const merged = geos.length === 1 ? geos[0]! : mergeGeometries(geos, false);
  if (!merged) throw new Error('merge failed ' + url);
  for (const g of geos) if (g !== merged) g.dispose();
  const parts = [{ geo: merged, mat: treeMat }];
  partsCache.set(url, parts);
  return parts;
}

export async function loadTreeTemplate(file: string): Promise<{ geo: THREE.BufferGeometry; mat: THREE.Material }> {
  const url = `./assets/nature/${file}`;
  const parts = await loadParts(url);
  if (!forestLookActive()) return parts[0]!; // ==== GROK:forest ==== Low / software keep the GLB harvest tree
  await whenForestAtlas();
  let seed = 7;
  for (const ch of url) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  return lookTreeParts(url, parts, Math.abs(seed) % 9973 + 1)?.[0] ?? parts[0]!;
}

type Spec = { url: string; weight: number; scale: [number, number] };

function moontrailSpecs(): Spec[] {
  const n = (f: string) => `./assets/nature/${f}`;
  // Few templates → few InstancedMesh draw calls (budget ≤150)
  // Cap species count to keep InstancedMesh draw-calls inside budget
  return [
    { url: n('PineTree_1.glb'), weight: 4, scale: [1.15, 1.7] },
    { url: n('BirchTree_1.glb'), weight: 3, scale: [1.0, 1.45] },
    { url: n('Rock_1.glb'), weight: 1, scale: [0.8, 1.3] },
    { url: n('Plant_2.glb'), weight: 2, scale: [0.7, 1.15] },
    { url: n('Bush_1.glb'), weight: 2, scale: [0.85, 1.25] },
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

export async function createGlbForest(game: Game, count: number, renderer?: THREE.WebGLRenderer): Promise<THREE.Group> {
  const group = new THREE.Group();
  group.name = 'trees';
  const florida = game.state.mapId === 'florida';
  const v2Specs = world2ForestSpecs(game); // ==== WORLD ==== T-33 T33c: v2 Moontrail picks trees by region
  const specs = v2Specs ?? (florida ? floridaSpecs() : moontrailSpecs());
  const camp = game.state.camp;
  const lake = game.state.lake;

  const templates = new Map<string, MeshPart[]>();
  await Promise.all(
    specs.map(async (s) => {
      if (templates.has(s.url)) return;
      try {
        templates.set(s.url, await artTreeParts(s.url, await loadParts(s.url))); // ==== LEAD ==== ?trees=glb keeps the Quaternius models
      } catch (e) {
        console.warn('glb forest skip', s.url, e);
      }
    }),
  );

  const buckets = new Map<string, THREE.Matrix4[]>();
  for (const s of specs) buckets.set(s.url, []);

  const dummy = new THREE.Object3D();
  let n = 0;
  const rnd = seededRng(mapSeed(game, 31));
  if (v2Specs) n = Math.max(count, fillWorld2Forest(game, count, rnd, templates, buckets, dummy)); // ==== WORLD ==== T-33 T33c (the v1 placement below then adds nothing)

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
    const ang = face + (rnd() - 0.5) * 1.4;
    const r = 18 + rnd() * 55;
    tryPlace(camp.x + Math.sin(ang) * r, camp.z + Math.cos(ang) * r);
  }
  let guard = 0;
  while (n < count && guard < count * 30) {
    guard++;
    tryPlace((rnd() - 0.5) * 1100, (rnd() - 0.5) * 1100);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 6, 5);
  const trunkMat = new THREE.MeshBasicMaterial({ visible: false });
  const colliders = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, n));
  let ci = 0;

  if (forestLookActive()) {
    // ==== GROK:forest ==== lake and coast broadleaf become the alder / cottonwood mesh (+1 draw)
    const oakUrl = [...buckets.keys()].find((u) => /CommonTree/i.test(u));
    const oakMats = oakUrl ? buckets.get(oakUrl) : undefined;
    if (oakUrl && oakMats?.length) {
      const keep: THREE.Matrix4[] = [];
      const alder: THREE.Matrix4[] = [];
      const at = new THREE.Vector3();
      for (const m of oakMats) {
        at.setFromMatrixPosition(m);
        const region = regionAt(at.x, at.z);
        if (region === 'lake' || region === 'lighthouse') alder.push(m);
        else keep.push(m);
      }
      buckets.set(oakUrl, keep);
      if (alder.length) {
        const url = 'alder://cottonwood';
        buckets.set(url, alder);
        const parts = lookTreeParts(url, templates.get(oakUrl) ?? [], 17);
        if (parts) templates.set(url, parts);
      }
    }
  }

  const species: Species[] = [];
  for (const [url, mats] of buckets) {
    const parts = templates.get(url);
    if (!parts || !mats.length) continue;
    const meshes: THREE.InstancedMesh[] = [];
    const still = /Rock/i.test(url);
    const low = /Plant|Bush/i.test(url);
    for (const part of parts) {
      const lookMat = part.mat.userData?.forestLook ? part.mat : null; // ==== GROK:forest ==== bark + alpha leaves, same wind key
      const mesh = new THREE.InstancedMesh(part.geo, lookMat ?? (still ? part.mat : low ? windBushMat : windTreeMat), mats.length);
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = !/alder:/i.test(url); // ==== GROK:forest ==== lake broadleaf skips the shadow pass
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.computeBoundingSphere();
      group.add(mesh);
      meshes.push(mesh);
    }
    species.push({ key: url, parts, meshes, mats });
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

  if (renderer && species.length) {
    try {
      const lod = new ForestLOD(renderer, species);
      group.add(lod.mesh);
      group.userData.lod = lod;
    } catch (e) {
      console.warn('tree impostors', e);
    }
  }
  return group;
}

/** Far trees become impostors beyond `nearR` metres (Infinity = every tree is a full mesh). */
export function updateForestLod(group: THREE.Group, cam: THREE.Vector3, nearR: number): void {
  (group.userData.lod as ForestLOD | undefined)?.update(cam, nearR);
}
