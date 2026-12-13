/**
 * GFX-COVER — cheaper shrubs and ferns on the existing undergrowth batches, and grass kept by the same
 * ground sample the flowers use. Medium+ on the GPU path only. Low, battery saver, software GL,
 * `?plants=0` and `?grassdensity=0` leave those meshes as the game built them. No main.ts edits.
 */
import * as THREE from 'three';
import { createHeightContext } from '@shared/terrain.ts';
import type { FlowerGame } from './flower-field.ts';
import type { FlowerWorld } from './flower-field-model.ts';
import { LAKE_RADIUS } from './flower-field-model.ts';
import {
  FERN_TRIS,
  GRASS_BLADE_TRIS,
  SHRUB_TRIS,
  coverOn,
  fernMeshData,
  grassMask,
  shrubMeshData,
  triangleSavings,
  worthSwap,
  type MeshData,
} from './cover-model.ts';

export interface CoverPart {
  on: boolean;
  count: number;
  tris: number;
  triangles: number;
  legacyCount: number;
  legacyTris: number;
  legacyTriangles: number;
  saved: number;
}

export interface CoverProbe {
  plantsOn: boolean;
  grassOn: boolean;
  shrub: CoverPart;
  fern: CoverPart;
  grass: CoverPart;
}

interface Snap {
  geo: THREE.BufferGeometry;
  mat: THREE.Material | THREE.Material[];
  count: number;
  total: number;
  matrices: Float32Array;
  touchMat: boolean;
  vertexColors: boolean;
  color: number;
  side: THREE.Side;
}

const WOOD = 0x5a4030;

function pageSoftware(): boolean {
  try {
    if (new URLSearchParams(location.search).has('gpu')) return false;
    if (navigator.userAgent.includes('HeadlessChrome')) return true;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl');
    if (!gl) return true;
    return /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(gl.RENDERER) || ''));
  } catch {
    return true;
  }
}

function flagOff(name: string): boolean {
  try {
    return new URLSearchParams(location.search).get(name) === '0';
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

function makeGeo(data: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  g.computeVertexNormals();
  return g;
}

let shrubGeo: THREE.BufferGeometry | null = null;
let fernGeo: THREE.BufferGeometry | null = null;
const shrubGeometry = () => (shrubGeo ??= makeGeo(shrubMeshData()));
const fernGeometry = () => (fernGeo ??= makeGeo(fernMeshData()));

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

type Role = 'shrub' | 'fern';

function roleOf(m: THREE.InstancedMesh): Role | null {
  if (!m.parent || m.parent.name !== 'undergrowth') return null;
  if (m.name === 'glb-rocks' || m.name === 'camp-flowers' || m.name === 'grass') return null;
  if (m.userData.tfFlowerBatch) return null;
  const tagged = m.userData.tfCover;
  if (tagged === 'shrub' || tagged === 'fern') return tagged;
  const mat = m.material as THREE.MeshStandardMaterial & { isMeshBasicMaterial?: boolean };
  if (!mat || mat.isMeshBasicMaterial) return null;
  if (!mat.vertexColors && mat.color?.getHex() === WOOD) return null;
  const tris = geomTris(m.geometry);
  if (m.geometry.type === 'ConeGeometry') return 'fern';
  if (m.geometry.type === 'SphereGeometry') return 'shrub';
  // plant-geometry.ts: shrub 88, fern 192. GLB rocks are ~320 and must stay rocks.
  if (tris >= 160 && tris <= 220) return 'fern';
  if (tris >= 70 && tris <= 110) return 'shrub';
  return null;
}

function partOf(on: boolean, count: number, tris: number, legacyCount: number, legacyTris: number): CoverPart {
  const triangles = on ? count * tris : 0;
  const legacyTriangles = legacyCount * legacyTris;
  return {
    on,
    count,
    tris,
    triangles,
    legacyCount,
    legacyTris,
    legacyTriangles,
    saved: on ? triangleSavings(legacyCount, legacyTris, count, tris) : 0,
  };
}

export function createCoverField(scene: THREE.Object3D, game: FlowerGame) {
  const software = pageSoftware();
  const plants = new Map<THREE.InstancedMesh, { role: Role; legacyCount: number; legacyTris: number }>();
  let grass: THREE.InstancedMesh | null = null;
  let grassLegacy = 0;
  let grassKept = 0;
  let grassTris = GRASS_BLADE_TRIS;

  const meshes = (): THREE.InstancedMesh[] => {
    const out: THREE.InstancedMesh[] = [];
    scene.traverse((o) => {
      const m = o as THREE.InstancedMesh;
      if (m.isInstancedMesh && inScene(m, scene)) out.push(m);
    });
    return out;
  };

  const restoreMesh = (m: THREE.InstancedMesh) => {
    const snap = m.userData.tfCoverSnap as Snap | undefined;
    if (!snap) return;
    m.geometry = snap.geo;
    m.material = snap.mat;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (snap.touchMat && mat?.color) {
      mat.vertexColors = snap.vertexColors;
      mat.color.setHex(snap.color);
      mat.side = snap.side;
      mat.needsUpdate = true;
    }
    (m.instanceMatrix.array as Float32Array).set(snap.matrices);
    m.count = snap.count;
    m.userData.total = snap.total;
    m.instanceMatrix.needsUpdate = true;
    delete m.userData.tfCoverSnap;
    delete m.userData.tfCover;
    delete m.userData.tfGrassOn;
    if (m.name === 'camp-shrubs' || m.name === 'camp-ferns') m.name = '';
  };

  const adoptPlant = (m: THREE.InstancedMesh, role: Role) => {
    if (m.userData.tfCoverSnap) {
      plants.set(m, { role, legacyCount: (m.userData.tfCoverSnap as Snap).count, legacyTris: geomTris((m.userData.tfCoverSnap as Snap).geo) });
      return;
    }
    const legacyTris = geomTris(m.geometry);
    const next = role === 'shrub' ? SHRUB_TRIS : FERN_TRIS;
    if (!worthSwap(legacyTris, next) || m.count <= 0) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const snap: Snap = {
      geo: m.geometry,
      mat: m.material,
      count: m.count,
      total: (m.userData.total as number | undefined) ?? m.count,
      matrices: (m.instanceMatrix.array as Float32Array).slice(),
      touchMat: true,
      vertexColors: !!mat.vertexColors,
      color: mat.color?.getHex?.() ?? 0xffffff,
      side: mat.side ?? THREE.FrontSide,
    };
    m.userData.tfCoverSnap = snap;
    m.geometry = role === 'shrub' ? shrubGeometry() : fernGeometry();
    mat.vertexColors = true;
    mat.color?.setHex(0xffffff);
    mat.side = THREE.DoubleSide;
    mat.needsUpdate = true;
    m.userData.tfCover = role;
    m.name = role === 'shrub' ? 'camp-shrubs' : 'camp-ferns';
    plants.set(m, { role, legacyCount: snap.count, legacyTris });
  };

  const adoptGrass = (m: THREE.InstancedMesh) => {
    if (m.userData.tfGrassOn) {
      grass = m;
      const snap = m.userData.tfCoverSnap as Snap;
      grassLegacy = snap.count;
      grassKept = m.userData.total as number;
      grassTris = geomTris(snap.geo) || GRASS_BLADE_TRIS;
      return;
    }
    const count = m.count;
    if (count <= 0) return;
    const snap: Snap = {
      geo: m.geometry,
      mat: m.material,
      count,
      total: (m.userData.total as number | undefined) ?? count,
      matrices: (m.instanceMatrix.array as Float32Array).slice(),
      touchMat: false,
      vertexColors: false,
      color: 0,
      side: THREE.FrontSide,
    };
    m.userData.tfCoverSnap = snap;
    m.userData.tfGrassOn = true;
    const blades = [];
    const src = snap.matrices;
    for (let i = 0; i < count; i++) blades.push({ x: src[i * 16 + 12]!, z: src[i * 16 + 14]! });
    const mask = grassMask(worldOf(game), blades);
    const dst = m.instanceMatrix.array as Float32Array;
    let w = 0;
    for (let i = 0; i < count; i++) {
      if (!mask[i]) continue;
      dst.set(src.subarray(i * 16, i * 16 + 16), w * 16);
      w++;
    }
    m.count = w;
    m.userData.total = w;
    m.instanceMatrix.needsUpdate = true;
    grass = m;
    grassLegacy = count;
    grassKept = w;
    grassTris = geomTris(m.geometry) || GRASS_BLADE_TRIS;
  };

  const empty: CoverPart = { on: false, count: 0, tris: 0, triangles: 0, legacyCount: 0, legacyTris: 0, legacyTriangles: 0, saved: 0 };

  const api = {
    update() {
      const base = { quality: game.state.quality, batterySaver: game.state.batterySaver, software };
      const plantsWanted = coverOn({ ...base, off: flagOff('plants') });
      const grassWanted = coverOn({ ...base, off: flagOff('grassdensity') });
      for (const m of meshes()) {
        const role = roleOf(m);
        if (role) {
          if (!plantsWanted) {
            restoreMesh(m);
            plants.delete(m);
          } else adoptPlant(m, role);
        } else if (m.name === 'grass' || m.userData.tfGrassOn) {
          if (!grassWanted) {
            restoreMesh(m);
            if (grass === m) grass = null;
          } else if (!m.userData.tfGrassOn) adoptGrass(m);
        }
      }
    },
    probe(): CoverProbe {
      let shrub = empty;
      let fern = empty;
      const add = (into: CoverPart, part: CoverPart): CoverPart =>
        into.on
          ? {
              ...into,
              count: into.count + part.count,
              triangles: into.triangles + part.triangles,
              legacyCount: into.legacyCount + part.legacyCount,
              legacyTriangles: into.legacyTriangles + part.legacyTriangles,
              saved: into.saved + part.saved,
            }
          : part;
      for (const [m, info] of plants) {
        if (!inScene(m, scene)) continue;
        const tris = info.role === 'shrub' ? SHRUB_TRIS : FERN_TRIS;
        const part = partOf(true, info.legacyCount, tris, info.legacyCount, info.legacyTris);
        if (info.role === 'shrub') shrub = add(shrub, part);
        else fern = add(fern, part);
      }
      const g = grass && inScene(grass, scene) ? grass : null;
      return {
        plantsOn: coverOn({ quality: game.state.quality, batterySaver: game.state.batterySaver, software, off: flagOff('plants') }) && (shrub.on || fern.on),
        grassOn: !!g?.userData.tfGrassOn,
        shrub,
        fern,
        grass: g?.userData.tfGrassOn ? partOf(true, grassKept, grassTris, grassLegacy, grassTris) : empty,
      };
    },
  };
  (window as unknown as { __tfCover?: () => CoverProbe }).__tfCover = () => api.probe();
  return api;
}
