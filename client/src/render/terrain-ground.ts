/**
 * GFX-GROUND — visible ground upgrade for Medium and up.
 * Patches the existing terrain material (one shader, no extra full-screen pass) and adds a small ring of
 * slope boulders, bank pebbles and river reeds that follows the camera. Low, battery saver and software GL
 * are not patched. Off switch: ?ground=0. Hooked from wire.ts; main.ts is untouched.
 * Lake reed beds stay with createReeds. This does not add meadow grass, flowers, shrubs, trees or sky.
 */
import * as THREE from 'three';
import { createHeightContext } from '@shared/terrain.ts';
import type { MapId } from '@shared/types.ts';
import { texture } from '../assets/loader.ts';
import { applyWind } from './wind.ts';
import {
  GROUND_FRAG,
  GROUND_NORM,
  ROCK_FRAG,
  groundCaps,
  isSoftwareRenderer,
  pickGroundViews,
  planGroundProps,
  terrainGroundOn,
  type CamView,
  type GroundProp,
  type GroundQuery,
} from './terrain-ground-model.ts';

const FRAG_NEEDLE = 'vec4 diffuseColor0 = vec4(col, opacity);';
const NORM_NEEDLE = 'normal = normalize( tbn * mapN );';
const MOVE = 14;

export interface TerrainGroundHost {
  scene: THREE.Object3D;
  camera?: THREE.Camera;
  game: {
    state: {
      quality: string;
      batterySaver?: boolean;
      seed?: number;
      mapId: string;
      worldV?: 1 | 2;
      player: { position: { x: number; z: number } };
      camp: { x: number; z: number };
      villages: { center: { x: number; z: number } }[];
    };
    heightAt(x: number, z: number): number;
    waterLevel: number;
  };
}

export interface TerrainGroundSnap {
  on: boolean;
  patched: boolean;
  fallback: boolean;
  software: boolean;
  boulders: number;
  pebbles: number;
  reeds: number;
  views: CamView[];
}

export interface TerrainGround {
  update(dt: number): void;
  dispose(): void;
  snapshot(): TerrainGroundSnap;
}

const tmp = new THREE.Vector3();

function rockGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = Math.abs(Math.sin(x * 8.2 + z * 6.4) * Math.cos(y * 5.1 + 1.7));
    const s = 0.82 + n * 0.38;
    const y2 = y < -0.15 ? y * 0.35 : y * (0.72 + n * 0.2);
    p.setXYZ(i, x * s, y2, z * s * (0.9 + n * 0.2));
  }
  g.computeVertexNormals();
  return g;
}

function reedGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.045, 0.07, 1.45, 5);
  g.translate(0, 0.72, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const tip = p.getY(i) > 1.05;
    col[i * 3] = tip ? 0.36 : 0.18;
    col[i * 3 + 1] = tip ? 0.28 : 0.46;
    col[i * 3 + 2] = tip ? 0.1 : 0.14;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function shadeRock(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'tf-ground-rock';
  mat.onBeforeCompile = (shader) => {
    THREE.Material.prototype.onBeforeCompile.call(mat, shader, undefined as never);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 tfW;\nvarying vec3 tfNw;')
      .replace(
        '#include <project_vertex>',
        `
        #ifdef USE_INSTANCING
          vec4 tfLocal = instanceMatrix * vec4(transformed, 1.0);
          tfNw = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vec4 tfLocal = vec4(transformed, 1.0);
          tfNw = normalize(mat3(modelMatrix) * objectNormal);
        #endif
        tfW = (modelMatrix * tfLocal).xyz;
        #include <project_vertex>
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 tfW;\nvarying vec3 tfNw;')
      .replace('#include <map_fragment>', ROCK_FRAG);
  };
}

export function installTerrainGround(ctx: TerrainGroundHost): TerrainGround {
  const q = new URLSearchParams(location.search);
  const gpuFlag = q.has('gpu');
  const off = q.get('ground') === '0';
  let rendererStr = '';
  try {
    const canvas = document.querySelector('canvas');
    const gl = (canvas?.getContext('webgl2') ?? canvas?.getContext('webgl')) as WebGLRenderingContext | null;
    rendererStr = gl ? String(gl.getParameter(gl.RENDERER) || '') : '';
  } catch {
    rendererStr = '';
  }
  const software = isSoftwareRenderer(rendererStr, navigator.userAgent, gpuFlag);
  const uniform = { value: 0 };
  const patchedMats = new WeakSet<THREE.Material>();
  let patched = false;
  let mesh: THREE.Mesh | null = null;
  let query: GroundQuery | null = null;
  let views: CamView[] | null = null;
  let built = false;
  let ox = 1e9;
  let oz = 1e9;
  let boulders = 0;
  let pebbles = 0;
  let reeds = 0;

  // Built on the first enabled frame. Low / software / ?ground=0 never add a mesh or patch the terrain shader.
  let group: THREE.Group | null = null;
  let stones: THREE.InstancedMesh | null = null;
  let reedMesh: THREE.InstancedMesh | null = null;
  let stoneGeo: THREE.BufferGeometry | null = null;
  let reedGeo: THREE.BufferGeometry | null = null;
  let stoneMat: THREE.MeshStandardMaterial | null = null;
  let reedMat: THREE.MeshStandardMaterial | null = null;
  const dummy = new THREE.Object3D();

  const ensureMeshes = () => {
    if (group && stones && reedMesh) return;
    group = new THREE.Group();
    group.name = 'tf-terrain-ground';
    const rockTex = texture('./assets/ground/rock_diff.jpg', { wrap: true, anisotropy: 4 });
    stoneGeo = rockGeometry();
    stoneMat = new THREE.MeshStandardMaterial({ color: 0x9a8d7c, map: rockTex, roughness: 0.96, metalness: 0.02 });
    shadeRock(stoneMat);
    stones = new THREE.InstancedMesh(stoneGeo, stoneMat, 64 + 72);
    stones.name = 'tf-ground-stones';
    stones.count = 0;
    stones.castShadow = false;
    stones.receiveShadow = true;
    stones.frustumCulled = false;
    stones.raycast = () => {};
    reedGeo = reedGeometry();
    reedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.96 });
    applyWind(reedMat, { height: 1.2, amp: 0.16 });
    reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, 36 * 3);
    reedMesh.name = 'tf-ground-reeds';
    reedMesh.count = 0;
    reedMesh.castShadow = false;
    reedMesh.receiveShadow = false;
    reedMesh.frustumCulled = false;
    reedMesh.raycast = () => {};
    group.add(stones, reedMesh);
    ctx.scene.add(group);
  };

  const ensureQuery = (): GroundQuery => {
    if (query) return query;
    const st = ctx.game.state;
    const mapId: MapId = st.mapId === 'florida' ? 'florida' : 'moontrail';
    const hc = createHeightContext(st.seed ?? 42, mapId, st.worldV === 2 ? 2 : 1);
    const w2 = hc.world2;
    query = {
      heightAt: (x, z) => ctx.game.heightAt(x, z),
      waterY: ctx.game.waterLevel,
      camp: { x: st.camp.x, z: st.camp.z },
      lake: { x: hc.lake.x, z: hc.lake.z, radius: hc.lakeRadius },
      villages: st.villages.map((v) => ({ x: v.center.x, z: v.center.z, r: 18 })),
      roads: w2?.roads.map((r) => ({ half: r.halfWidth, surface: r.surface, pts: r.pts })),
      rivers: w2?.rivers.map((r) => ({ width: r.width, pts: r.pts })),
      roadAt: (x, z) => {
        const h = w2?.roadAt(x, z);
        return h ? { d: h.d, half: h.road.halfWidth, surface: h.road.surface } : null;
      },
      riverAt: (x, z) => {
        const h = w2?.riverAt(x, z);
        return h ? { d: h.d, half: h.river.width / 2, depth: h.depth, surface: h.surface } : null;
      },
    };
    return query;
  };

  const patch = (mat: THREE.Material) => {
    if (patchedMats.has(mat)) return;
    const m = mat as THREE.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial) return;
    patchedMats.add(mat);
    const prev = m.onBeforeCompile;
    const prevKey = m.customProgramCacheKey.bind(m);
    m.customProgramCacheKey = () => prevKey() + '|tfg1';
    m.onBeforeCompile = (shader, renderer) => {
      prev.call(m, shader, renderer);
      shader.uniforms.uTfGround = uniform;
      if (!shader.fragmentShader.includes('uniform float uDetail;') || !shader.fragmentShader.includes(FRAG_NEEDLE)) {
        console.warn('terrain-ground: shader anchor missing, detail patch skipped');
        return;
      }
      shader.fragmentShader = shader.fragmentShader
        .replace('uniform float uDetail;', 'uniform float uDetail;\n        uniform float uTfGround;')
        .replace(FRAG_NEEDLE, `${GROUND_FRAG}\n        ${FRAG_NEEDLE}`)
        .replace(NORM_NEEDLE, `${NORM_NEEDLE}\n          ${GROUND_NORM}`);
      patched = true;
    };
    m.needsUpdate = true;
  };

  const bindMesh = () => {
    const found = ctx.scene.getObjectByName('terrain') as THREE.Mesh | undefined;
    if (!found?.isMesh) return;
    if (found !== mesh) {
      mesh = found;
      patch(found.material as THREE.Material);
    }
  };

  const want = () =>
    terrainGroundOn({
      quality: ctx.game.state.quality,
      battery: !!ctx.game.state.batterySaver,
      software,
      off,
    });

  const fill = (meshI: THREE.InstancedMesh, props: GroundProp[], blades: boolean) => {
    let n = 0;
    const limit = meshI.instanceMatrix.count;
    for (const p of props) {
      const copies = blades ? 3 : 1;
      for (let c = 0; c < copies && n < limit; c++) {
        const yaw = p.yaw + c * 2.094;
        const oxp = blades ? Math.cos(yaw) * 0.16 : 0;
        const ozp = blades ? Math.sin(yaw) * 0.16 : 0;
        dummy.position.set(p.x + oxp, p.y, p.z + ozp);
        dummy.rotation.set(p.tilt, yaw, p.tilt * 0.35);
        dummy.scale.set(p.sx * (blades ? 0.85 + c * 0.08 : 1), p.sy * (blades ? 0.8 + c * 0.12 : 1), p.sz);
        dummy.updateMatrix();
        meshI.setMatrixAt(n++, dummy.matrix);
      }
    }
    meshI.count = n;
    meshI.visible = n > 0;
    meshI.instanceMatrix.needsUpdate = true;
  };

  const rebuild = (x: number, z: number) => {
    const caps = groundCaps(ctx.game.state.quality);
    const props = planGroundProps(ensureQuery(), x, z, caps, (ctx.game.state.seed ?? 42) | 0);
    const bs = props.filter((p) => p.kind === 'boulder');
    const ps = props.filter((p) => p.kind === 'pebble');
    const rs = props.filter((p) => p.kind === 'reed');
    boulders = bs.length;
    pebbles = ps.length;
    reeds = rs.length;
    if (stones) fill(stones, [...bs, ...ps], false);
    if (reedMesh) fill(reedMesh, rs, true);
    ox = x;
    oz = z;
    built = true;
  };

  const focus = (): { x: number; z: number } => {
    if (ctx.camera) {
      ctx.camera.getWorldPosition(tmp);
      return { x: tmp.x, z: tmp.z };
    }
    const p = ctx.game.state.player.position;
    return { x: p.x, z: p.z };
  };

  const apply = (on: boolean) => {
    uniform.value = on ? 1 : 0;
    if (!on) {
      if (group) group.visible = false;
      return;
    }
    ensureMeshes();
    bindMesh();
    if (group) group.visible = true;
    const f = focus();
    if (!built || (f.x - ox) ** 2 + (f.z - oz) ** 2 > MOVE * MOVE) rebuild(f.x, f.z);
  };

  const api: TerrainGround = {
    update() {
      try {
        apply(want());
      } catch (e) {
        console.warn('terrain-ground', e);
        if (group) group.visible = false;
        uniform.value = 0;
      }
    },
    dispose() {
      group?.removeFromParent();
      stoneGeo?.dispose();
      reedGeo?.dispose();
      stoneMat?.dispose();
      reedMat?.dispose();
    },
    snapshot() {
      const mat = mesh?.material as THREE.Material | undefined;
      return {
        on: want() && !!group?.visible,
        patched,
        fallback: !!mat?.userData?.tfFallback,
        software,
        boulders,
        pebbles,
        reeds,
        views: views ?? [],
      };
    },
  };
  (window as unknown as { __tfGround?: TerrainGroundSnap & { refresh(): void } }).__tfGround = {
    get on() {
      return want() && !!group?.visible;
    },
    get patched() {
      return patched;
    },
    get fallback() {
      return !!((mesh?.material as THREE.Material | undefined)?.userData?.tfFallback);
    },
    get software() {
      return software;
    },
    get boulders() {
      return boulders;
    },
    get pebbles() {
      return pebbles;
    },
    get reeds() {
      return reeds;
    },
    get views() {
      return (views ??= pickGroundViews(ensureQuery()));
    },
    refresh() {
      built = false;
      apply(want());
    },
  };
  apply(want());
  return api;
}
