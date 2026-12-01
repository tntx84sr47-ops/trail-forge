import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Generated GLB kit (scripts/gen-models.mjs): village buildings and textured boulders. */

type Parts = { main?: THREE.BufferGeometry; wall?: THREE.BufferGeometry; glass?: THREE.BufferGeometry; rock?: THREE.BufferGeometry };

const loader = new GLTFLoader();
const BUILDINGS = ['house_a', 'house_b', 'house_c', 'hall', 'barn', 'workshop', 'tower'] as const;
const ROCKS = ['rock_a', 'rock_b', 'rock_c'] as const;
export type BuildingModel = (typeof BUILDINGS)[number];

const parts = new Map<string, Parts>();
let ready = false;
let loading: Promise<void> | null = null;

const texLoader = new THREE.TextureLoader();
function tex(url: string, srgb: boolean): THREE.Texture {
  const t = texLoader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const mainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
const glassMat = new THREE.MeshStandardMaterial({
  color: 0x14181c,
  roughness: 0.25,
  emissive: new THREE.Color(0xffc060),
  emissiveIntensity: 0.55,
});
const wallMats = new Map<number, THREE.MeshStandardMaterial>();
function wallMat(hex: number): THREE.MeshStandardMaterial {
  let m = wallMats.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0.01 });
    wallMats.set(hex, m);
  }
  return m;
}
let rockMatCache: THREE.MeshStandardMaterial | null = null;
export function rockMaterial(): THREE.MeshStandardMaterial {
  if (!rockMatCache) {
    rockMatCache = new THREE.MeshStandardMaterial({
      map: tex('./assets/ground/rock_diff.jpg', true),
      normalMap: tex('./assets/ground/rock_nor.jpg', false),
      color: new THREE.Color(0.78, 0.93, 1.12),
      roughness: 0.95,
      metalness: 0.02,
      vertexColors: true,
    });
  }
  return rockMatCache;
}

async function loadOne(url: string, name: string) {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const p: Parts = {};
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const key = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name as keyof Parts;
    p[key] = mesh.geometry;
  });
  parts.set(name, p);
}

export function loadModelKit(): Promise<void> {
  if (!loading) {
    loading = Promise.all([
      ...BUILDINGS.map((n) => loadOne(`./assets/village/${n}.glb`, n)),
      ...ROCKS.map((n) => loadOne(`./assets/rocks/${n}.glb`, n)),
    ])
      .then(() => {
        ready = true;
      })
      .catch((e) => {
        console.warn('model kit', e);
      });
  }
  return loading;
}

export function modelKitReady(): boolean {
  return ready;
}

export function buildingModel(name: BuildingModel, wallHex: number): THREE.Group | null {
  const p = parts.get(name);
  if (!p) return null;
  const g = new THREE.Group();
  g.name = 'glb-building';
  g.userData.sharedGeometry = true;
  if (p.main) g.add(new THREE.Mesh(p.main, mainMat));
  if (p.wall) g.add(new THREE.Mesh(p.wall, wallMat(wallHex)));
  if (p.glass) g.add(new THREE.Mesh(p.glass, glassMat));
  return g;
}

export function rockGeometry(i: number): THREE.BufferGeometry | null {
  return parts.get(ROCKS[i % ROCKS.length]!)?.rock ?? null;
}
export const ROCK_VARIANTS = ROCKS.length;
