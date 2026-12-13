/**
 * GFX-FLOWERS — swaps the camp undergrowth flower batch (orange spheres, ~32 tris) for the 6-triangle
 * blossom and refills that same InstancedMesh from the terrain. One draw call, no shadow. Medium+ on the
 * GPU path only; Low, battery saver, software GL and ?flowers=0 keep the spheres.
 * The sector culler recaptures this mesh when the instance buffer changes, so patches stream with the player.
 */
import * as THREE from 'three';
import { createHeightContext } from '@shared/terrain.ts';
import { applyWind } from './wind.ts';
import {
  FLOWER_TRIS,
  LAKE_RADIUS,
  LEGACY_FLOWER_TRIS,
  flowerMeshData,
  flowerPlaceCap,
  flowerRadius,
  flowersOn,
  placeFlowers,
  triangleSavings,
  type FlowerInstance,
  type FlowerWorld,
} from './flower-field-model.ts';

export interface FlowerGame {
  state: {
    quality: string;
    batterySaver?: boolean;
    mapId: string;
    seed?: number;
    worldV?: 1 | 2;
    player: { position: { x: number; z: number } };
    camp: { x: number; z: number };
    lake: { x: number; z: number };
    villages: readonly { center: { x: number; z: number }; radius: number }[];
  };
  heightAt(x: number, z: number): number;
  waterLevel: number;
}

export interface FlowerProbe {
  on: boolean;
  placed: number;
  drawn: number;
  tris: number;
  triangles: number;
  legacyCount: number;
  legacyTris: number;
  legacyTriangles: number;
  saved: number;
  species: Record<string, number>;
  habitats: Record<string, number>;
  focus: { x: number; z: number; y: number; n: number } | null;
}

interface Snap {
  geo: THREE.BufferGeometry;
  mat: THREE.Material | THREE.Material[];
  count: number;
  matrices: Float32Array;
}

const MOVE_M = 18;
const LEGACY_HEX = 0xe8a040;

let blossomGeo: THREE.BufferGeometry | null = null;
let blossomMat: THREE.MeshStandardMaterial | null = null;

function blossomGeometry(): THREE.BufferGeometry {
  if (blossomGeo) return blossomGeo;
  const data = flowerMeshData();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  g.computeVertexNormals();
  blossomGeo = g;
  return g;
}

function blossomMaterial(): THREE.MeshStandardMaterial {
  if (blossomMat) return blossomMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, side: THREE.DoubleSide });
  m.name = 'camp-flowers';
  applyWind(m, { height: 0.78, amp: 0.08 });
  blossomMat = m;
  return m;
}

function pageSoftware(): boolean {
  try {
    if (new URLSearchParams(location.search).has('gpu')) return false;
    if (navigator.userAgent.includes('HeadlessChrome')) return true;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    if (!gl) return true;
    return /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(gl.RENDERER) || ''));
  } catch {
    return true;
  }
}

function flowersOff(): boolean {
  try {
    return new URLSearchParams(location.search).get('flowers') === '0';
  } catch {
    return false;
  }
}

function geomTris(g: THREE.BufferGeometry): number {
  if (g.index) return g.index.count / 3;
  const p = g.getAttribute('position');
  return p ? p.count / 3 : 0;
}

function inScene(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  let p: THREE.Object3D | null = o;
  while (p) {
    if (p === scene) return true;
    p = p.parent;
  }
  return false;
}

function isLegacyFlower(m: THREE.InstancedMesh): boolean {
  if (m.userData.tfFlowerBatch) return true;
  if (m.parent?.name !== 'undergrowth') return false;
  const mat = m.material as THREE.MeshBasicMaterial;
  return !!mat?.isMeshBasicMaterial && mat.color?.getHex() === LEGACY_HEX;
}

function tally(items: readonly FlowerInstance[]): { species: Record<string, number>; habitats: Record<string, number> } {
  const species: Record<string, number> = {};
  const habitats: Record<string, number> = {};
  for (const f of items) {
    species[f.species] = (species[f.species] ?? 0) + 1;
    habitats[f.habitat] = (habitats[f.habitat] ?? 0) + 1;
  }
  return { species, habitats };
}

/** Densest 10 m bin, so a shot can look at a patch instead of empty ground. */
function focusOf(items: readonly FlowerInstance[]): FlowerProbe['focus'] {
  if (!items.length) return null;
  const bins = new Map<string, FlowerInstance[]>();
  for (const f of items) {
    const k = `${Math.floor(f.x / 10)},${Math.floor(f.z / 10)}`;
    const b = bins.get(k);
    if (b) b.push(f);
    else bins.set(k, [f]);
  }
  let best: FlowerInstance[] = [];
  for (const b of bins.values()) if (b.length > best.length) best = b;
  let x = 0;
  let z = 0;
  let y = 0;
  for (const f of best) {
    x += f.x;
    z += f.z;
    y += f.y;
  }
  const n = best.length;
  return { x: x / n, z: z / n, y: y / n, n };
}

function worldOf(game: FlowerGame): FlowerWorld {
  const st = game.state;
  const v = st.worldV === 2 ? 2 : 1;
  const ctx = createHeightContext(st.seed ?? 1, st.mapId === 'florida' ? 'florida' : 'moontrail', v);
  const w2 = ctx.world2;
  return {
    seed: st.seed ?? 1,
    heightAt: (x, z) => game.heightAt(x, z),
    waterLevel: game.waterLevel,
    lake: { x: st.lake.x, z: st.lake.z, radius: ctx.lakeRadius || LAKE_RADIUS },
    camp: { x: st.camp.x, z: st.camp.z },
    villages: st.villages.map((vlg) => ({ x: vlg.center.x, z: vlg.center.z, r: vlg.radius })),
    regionAt: w2 ? (x, z) => w2.regionAt(x, z) : undefined,
    riverAt: w2
      ? (x, z) => {
          const h = w2.riverAt(x, z);
          return h ? { d: h.d, width: h.river.width, depth: h.depth } : null;
        }
      : undefined,
    roadAt: w2
      ? (x, z) => {
          const r = w2.roadAt(x, z);
          return r ? { w: r.w } : null;
        }
      : undefined,
  };
}

export function createFlowerField(scene: THREE.Object3D, game: FlowerGame) {
  const software = pageSoftware();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let mesh: THREE.InstancedMesh | null = null;
  let placed: FlowerInstance[] = [];
  let ax = Infinity;
  let az = Infinity;
  let legacyCount = 0;
  let legacyTris = LEGACY_FLOWER_TRIS;

  const find = (): THREE.InstancedMesh | null => {
    let found: THREE.InstancedMesh | null = null;
    scene.traverse((o) => {
      const m = o as THREE.InstancedMesh;
      if (!m.isInstancedMesh || !isLegacyFlower(m)) return;
      if (!inScene(m, scene)) return;
      found = m;
    });
    return found;
  };

  const restore = (m: THREE.InstancedMesh) => {
    const snap = m.userData.tfFlowerSnap as Snap | undefined;
    if (!snap) return;
    m.geometry = snap.geo;
    m.material = snap.mat;
    (m.instanceMatrix.array as Float32Array).set(snap.matrices);
    m.count = snap.count;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor = null;
    m.castShadow = false;
    delete m.userData.tfFlowerSnap;
    delete m.userData.tfFlowerBatch;
    if (m.name === 'camp-flowers') m.name = '';
  };

  const adopt = (m: THREE.InstancedMesh) => {
    if (!m.userData.tfFlowerSnap) {
      const array = m.instanceMatrix.array as Float32Array;
      legacyCount = m.count;
      legacyTris = geomTris(m.geometry) || LEGACY_FLOWER_TRIS;
      const snap: Snap = { geo: m.geometry, mat: m.material, count: m.count, matrices: array.slice() };
      m.userData.tfFlowerSnap = snap;
      m.geometry = blossomGeometry();
      m.material = blossomMaterial();
      m.userData.tfFlowerBatch = true;
      m.castShadow = false;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.name = 'camp-flowers';
    }
    mesh = m;
  };

  const write = (m: THREE.InstancedMesh, items: FlowerInstance[]) => {
    for (let i = 0; i < items.length; i++) {
      const f = items[i]!;
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(f.lean, f.yaw, f.lean * 0.35);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      color.setRGB(f.rgb[0], f.rgb[1], f.rgb[2]);
      m.setColorAt(i, color);
    }
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  };

  const want = () => flowersOn({ quality: game.state.quality, batterySaver: game.state.batterySaver, software, flowersOff: flowersOff() });

  const api = {
    update() {
      const on = want();
      const current = mesh && inScene(mesh, scene) ? mesh : find();
      if (!on) {
        if (current) restore(current);
        mesh = null;
        placed = [];
        ax = Infinity;
        return;
      }
      if (!current) return;
      if (current !== mesh || !current.userData.tfFlowerBatch) {
        adopt(current);
        ax = Infinity; // a rebuilt undergrowth mesh still holds spheres until this refill
      }
      const live = mesh;
      if (!live) return;
      const p = game.state.player.position;
      if (Number.isFinite(ax) && Math.hypot(p.x - ax, p.z - az) < MOVE_M) return;
      const cap = flowerPlaceCap(live.instanceMatrix.count, legacyCount, legacyTris);
      placed = placeFlowers(worldOf(game), p.x, p.z, { cap, radius: flowerRadius(live.instanceMatrix.count) });
      write(live, placed);
      ax = p.x;
      az = p.z;
    },
    probe(): FlowerProbe {
      const on = want() && !!mesh && inScene(mesh, scene);
      const { species, habitats } = tally(placed);
      const drawn = on && mesh ? mesh.count : 0;
      const legacyTriangles = legacyCount * legacyTris;
      const triangles = placed.length * FLOWER_TRIS;
      return {
        on,
        placed: placed.length,
        drawn,
        tris: FLOWER_TRIS,
        triangles,
        legacyCount,
        legacyTris,
        legacyTriangles,
        saved: on ? triangleSavings(legacyCount, placed.length, legacyTris, FLOWER_TRIS) : 0,
        species,
        habitats,
        focus: focusOf(placed),
      };
    },
  };
  (window as unknown as { __tfFlowers?: () => FlowerProbe }).__tfFlowers = () => api.probe();
  return api;
}
