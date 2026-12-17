import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/index.ts';
import { mapSeed, seededRng } from './rocks.ts';
import { applyWind } from './wind.ts';
import { ForestLOD, type Species } from './impostors.ts';
import { artTreeParts } from './gfx-trees-live'; // ==== LEAD ==== ChatGPT tree art
import { fillWorld2Forest, world2ForestSpecs } from './world2/region-forest.ts'; // ==== WORLD ==== T-33 T33c region trees
import { v1ForestCount, v1WoodsDensity } from '@shared/world/region-trees.ts'; // ==== WORLD ==== MAP-REAL-9 (+10 count)
import { treeInBrookWater } from './world2/v1-brook-keep.ts'; // ==== WORLD ==== W114 BROOK-BANKS
import { noteV1Colliders, noteV1Tree, resetV1Trees } from './world2/v1-countryside-env.ts'; // ==== WORLD ==== W122 V1-COUNTRYSIDE
import { v1WoodsCount, v1WoodsPlan, v1WoodsScale } from './world2/v1-forest.ts'; // ==== WORLD ==== W124 V1-WOODS
import { V1_HEART_OAK, v1WoodHearts, v1WoodKindOn } from './world2/v1-woodland.ts'; // ==== WORLD ==== W131 V1-WOOD-HEART (W132: + the oak giants' template)
import { v1WoodTrailsMesh } from './world2/v1-wood-trails.ts'; // ==== WORLD ==== W134 V1-WOOD-TRAILS
import { v1VergePlants } from './world2/v1-verge-plants.ts'; // ==== WORLD ==== W146 V1-VERGE
import { v1MeadowRing } from './world2/v1-meadow-ring.ts'; // ==== WORLD ==== W149 V1-MEADOW-RING
import { v1WoodEdgeInto, woodEdgeMats } from './world2/v1-wood-edge.ts'; // ==== WORLD ==== W139 V1-WOOD-EDGE
import { v1GladeMesh } from './world2/v1-giant-glade-mesh.ts'; // ==== WORLD ==== W140 V1-GIANT-GLADE
import { v1TrailSignsMesh } from './world2/v1-trail-signs.ts'; // ==== WORLD ==== W135 V1-TRAIL-SIGNS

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
  const parts = await loadParts(`./assets/nature/${file}`);
  return parts[0]!;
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
    ...(v1WoodKindOn() ? [{ url: n(V1_HEART_OAK), weight: 0, scale: [1.2, 1.7] as [number, number] }] : []), // ==== WORLD ==== W132: only the named woods' oak giants (weight 0: never scattered; last, so pickSpec never lands on it)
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
        templates.set(s.url, artTreeParts(s.url, await loadParts(s.url))); // ==== LEAD ==== ?trees=glb keeps the Quaternius models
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
  if (game.state.worldV !== 2) resetV1Trees(game.state); // ==== WORLD ==== W122: the v1 woods floor follows the real trees
  if (v2Specs) n = Math.max(count, fillWorld2Forest(game, count, rnd, templates, buckets, dummy)); // ==== WORLD ==== T-33 T33c (the v1 placement below then adds nothing)

  const ringCount = count; if (!v2Specs) count = v1ForestCount(count); // ==== WORLD ==== MAP-REAL-10: room for the v1 groves; camp rings keep the quality count
  const tryPlace = (x: number, z: number) => {
    if (n >= count) return false;
    if (Math.hypot(x - camp.x, z - camp.z) < 10) return false;
    const y = game.heightAt(x, z);
    if (y < 5.5 || y > 22) return false;
    if (Math.hypot(x - lake.x, z - lake.z) < 98) return false;
    const spec = pickSpec(specs, rnd);
    if (!templates.has(spec.url)) return false;
    const s = (spec.scale[0] + rnd() * (spec.scale[1] - spec.scale[0])) * (v2Specs || florida ? 1 : v1WoodsScale(game.state, x, z, spec.url)); // ==== WORLD ==== W124: taller old trees in the heart of a v1 wood
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    if (treeInBrookWater(game, x, z)) return false; // ==== WORLD ==== W114: no tree in the brook (after the draws: the other trees keep their places)
    buckets.get(spec.url)!.push(dummy.matrix.clone());
    if (game.state.worldV !== 2 && !/Plant|Bush|Rock/i.test(spec.url)) noteV1Tree(x, z); // ==== WORLD ==== W122
    n++;
    return true;
  };

  const face = Math.atan2(lake.x - camp.x, lake.z - camp.z);
  for (const r of [14, 24, 38, 56, 78]) {
    const ringN = Math.min(22, Math.floor(ringCount / 5)); // ==== WORLD ==== MAP-REAL-10 (was count: the rings round camp are unchanged)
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
  if (!v2Specs && !florida) { count = Math.max(count, v1WoodsCount(ringCount, game.state.quality, game.state.batterySaver)); for (const p of v1WoodsPlan(game.state, count - n, rnd)) if (!tryPlace(p.x, p.z) && n >= count) break; } // ==== WORLD ==== W124: v1 woods by groves (the scatter below only tops up)
  let guard = 0;
  while (n < count && guard < count * 30) {
    guard++;
    const sx = (rnd() - 0.5) * 1100, sz = (rnd() - 0.5) * 1100; // ==== WORLD ==== MAP-REAL-9: v1 woods and glades
    if (game.state.worldV !== 2 && rnd() >= v1WoodsDensity(game.state.seed, sx, sz)) continue; // ==== WORLD ==== MAP-REAL-9
    tryPlace(sx, sz);
  }
  if (!v2Specs && !florida && game.state.worldV !== 2) v1WoodHearts(game.state, buckets); // ==== WORLD ==== W131: a giant at each named wood's heart
  if (!v2Specs && !florida && game.state.worldV !== 2) v1WoodEdgeInto(game, buckets, (x, z) => !treeInBrookWater(game, x, z)); // ==== WORLD ==== W139: bushes and saplings at each named wood's edge

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 6, 5);
  const trunkMat = new THREE.MeshBasicMaterial({ visible: false });
  const colliders = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(1, n));
  let ci = 0;

  const species: Species[] = [];
  for (const [url, mats] of buckets) {
    const parts = templates.get(url);
    if (!parts || !mats.length) continue;
    const meshes: THREE.InstancedMesh[] = [];
    const still = /Rock/i.test(url);
    const low = /Plant|Bush/i.test(url);
    for (const part of parts) {
      const mesh = new THREE.InstancedMesh(part.geo, still ? part.mat : low ? windBushMat : windTreeMat, mats.length);
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.computeBoundingSphere();
      group.add(mesh);
      meshes.push(mesh);
    }
    species.push({ key: url, parts, meshes, mats });
    for (const m of mats) {
      if (woodEdgeMats.has(m)) continue; // ==== WORLD ==== W139: the edge undergrowth gets no collider (the colliders stay as before)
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
  if (game.state.worldV !== 2) noteV1Colliders(colliders); // ==== WORLD ==== W123: the v1 floor keeps off LIVEOPS sites placed from these
  if (!v2Specs && !florida && game.state.worldV !== 2) { const tr = v1WoodTrailsMesh(game); if (tr) group.add(tr); } // ==== WORLD ==== W134: a trodden trail into each named wood
  if (!v2Specs && !florida && game.state.worldV !== 2) { const vg = v1VergePlants(game); if (vg) group.add(vg); } // ==== WORLD ==== W146: seeding grass along the footpaths' and trails' verges
  if (!v2Specs && !florida && game.state.worldV !== 2) { const mr = v1MeadowRing(game); if (mr) group.add(mr); } // ==== WORLD ==== W149: a dense ring of meadow grass round the hero
  if (!v2Specs && !florida && game.state.worldV !== 2) { const sg = v1TrailSignsMesh(game); if (sg) group.add(sg); } // ==== WORLD ==== W135: a signpost where each trail leaves the footpath
  if (!v2Specs && !florida && game.state.worldV !== 2) { const gl = v1GladeMesh(game); if (gl) group.add(gl); } // ==== WORLD ==== W140: a log bench and wildflowers round each old giant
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
