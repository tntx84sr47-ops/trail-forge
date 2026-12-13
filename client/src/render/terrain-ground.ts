/**
 * GFX-GROUND — visible ground upgrade for Medium and up.
 * Patches the existing terrain material (one shader, no extra full-screen pass) and adds a small ring of
 * slope boulders, bank pebbles and river reeds that follows the camera. Low, battery saver and software GL
 * are not patched. Off switch: ?ground=0. Hooked from wire.ts; main.ts is untouched.
 * Lake reed beds stay with createReeds. This does not add meadow grass, flowers, shrubs, trees or sky.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createHeightContext } from '@shared/terrain.ts';
import type { MapId } from '@shared/types.ts';
import { applyWind } from './wind.ts';
import { dropInstances } from './world2/sector-cull.ts';
import {
  GROUND_FRAG,
  GROUND_NORM,
  GROUND_VERT,
  REED_M,
  groundCaps,
  isSoftwareRenderer,
  pickGroundViews,
  ROCK_NEAR_M,
  campKeepsShadow,
  groundHash,
  inWheelTrack,
  planShelves,
  roadRuts,
  planGroundProps,
  terrainGroundOn,
  type CamView,
  type GroundProp,
  type GroundQuery,
} from './terrain-ground-model.ts';

/** A shallow channel: raised lips and a darker floor, long axis along local X. One groove, not a plank. */
function channelGeometry(): THREE.BufferGeometry {
  const xs = [-1.2, 1.2];
  const zs = [-0.34, -0.1, 0.1, 0.34];
  const ys = [0.18, 0.0, 0.0, 0.18];
  const cols = [
    [0.16, 0.11, 0.07],
    [0.04, 0.03, 0.02],
    [0.04, 0.03, 0.02],
    [0.16, 0.11, 0.07],
  ];
  const pos: number[] = [];
  const col: number[] = [];
  for (const x of xs) {
    for (let i = 0; i < 4; i++) {
      pos.push(x, ys[i]!, zs[i]!);
      col.push(cols[i]![0]!, cols[i]![1]!, cols[i]![2]!);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < 3; i++) idx.push(i, i + 1, 4 + i, i + 1, 5 + i, 4 + i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const FRAG_NEEDLE = 'vec4 diffuseColor0 = vec4(col, opacity);';
const NORM_NEEDLE = 'normal = normalize( tbn * mapN );';
const MOVE = 14;

export interface TerrainGroundHost {
  scene: THREE.Object3D;
  camera?: THREE.Camera;
  drawCalls?: () => number;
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
  rocks: number;
  views: CamView[];
}

export interface TerrainGround {
  update(dt: number): void;
  dispose(): void;
  snapshot(): TerrainGroundSnap;
}

const tmp = new THREE.Vector3();

const ROCK_PAIRS = [
  ['rock_09.glb', 'rock_09_near.glb'],
  ['rock_07.glb', 'rock_07_near.glb'],
  ['moon_rock_02.glb', 'moon_rock_02_near.glb'],
  ['rock_01.glb', 'rock_01_near.glb'],
  ['rock_04.glb', 'rock_04_near.glb'],
  ['boulder_01.glb', 'boulder_01_near.glb'],
];
const STONE_MAX = 36;

function cattailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return new THREE.CanvasTexture(c);
  g.clearRect(0, 0, 64, 256);
  g.lineCap = 'round';
  g.strokeStyle = '#2f6a34';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(30, 250);
  g.quadraticCurveTo(38, 160, 28, 36);
  g.stroke();
  g.strokeStyle = '#4c8f3e';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(30, 210);
  g.quadraticCurveTo(52, 160, 56, 88);
  g.stroke();
  g.beginPath();
  g.moveTo(30, 190);
  g.quadraticCurveTo(12, 150, 8, 100);
  g.stroke();
  g.fillStyle = '#6b4424';
  g.beginPath();
  g.ellipse(28, 30, 6, 18, -0.15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8a6238';
  g.beginPath();
  g.ellipse(28, 22, 4, 6, 0, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function reedCards(): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(0.42, 1.55, 1, 3);
  a.translate(0, 0.78, 0);
  const b = new THREE.PlaneGeometry(0.36, 1.4, 1, 3);
  b.rotateY(Math.PI / 2);
  b.translate(0, 0.7, 0);
  return mergeGeometries([a, b], false) ?? a;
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
  let stones: THREE.BatchedMesh | null = null;
  let stoneIds: number[] = [];
  let stonePairs: { far: number; near: number }[] = [];
  let rocks = 0;
  let reedMesh: THREE.InstancedMesh | null = null;
  let reedGeo: THREE.BufferGeometry | null = null;
  let reedMat: THREE.MeshStandardMaterial | null = null;
  let reedTex: THREE.Texture | null = null;
  let rutMesh: THREE.InstancedMesh | null = null;
  let shelfMesh: THREE.InstancedMesh | null = null;
  const mossWater = { value: 0 };
  const tint = new THREE.Color();
  const dummy = new THREE.Object3D();

  const ensureMeshes = () => {
    if (group && reedMesh) return;
    group = new THREE.Group();
    group.name = 'tf-terrain-ground';
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94, metalness: 0.02 });
    stoneMat.customProgramCacheKey = () => 'tfmoss2';
    stoneMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTfMossWater = mossWater;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTfMossN;\nvarying float vTfMossY;')
        .replace(
          '#include <project_vertex>',
          'vTfMossN = normalize(mat3(modelMatrix) * objectNormal);\nvTfMossY = (modelMatrix * vec4(transformed, 1.0)).y;\n#include <project_vertex>',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTfMossWater;\nvarying vec3 vTfMossN;\nvarying float vTfMossY;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float tgShade = smoothstep(0.2, -0.55, dot(vTfMossN, vec3(0.42, 0.78, 0.28)));
          float tgWet = 1.0 - smoothstep(0.25, 2.6, vTfMossY - uTfMossWater);
          float tgNorth = smoothstep(0.0, 0.5, -vTfMossN.z);
          float tgMoss = clamp(tgShade * 0.8 + tgWet * 0.75 + tgNorth * 0.22, 0.0, 1.0);
          tgMoss *= smoothstep(-0.4, 0.2, vTfMossN.y);
          float tgGrain = sin(vTfMossN.x * 47.0 + vTfMossY * 19.0) * sin(vTfMossN.z * 31.0);
          diffuseColor.rgb *= 0.9 + 0.1 * tgGrain;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.72, 0.32) + vec3(0.02, 0.05, 0.012), tgMoss * 0.78);`,
        );
    };
    stones = new THREE.BatchedMesh(STONE_MAX, 16000, 52000, stoneMat);
    stones.name = 'glb-rocks';
    stones.castShadow = true;
    stones.receiveShadow = true;
    stones.frustumCulled = false;
    stones.raycast = () => {};
    reedGeo = reedCards();
    reedTex = cattailTexture();
    reedMat = new THREE.MeshStandardMaterial({ map: reedTex, alphaTest: 0.4, roughness: 0.92, side: THREE.DoubleSide, color: 0xffffff });
    applyWind(reedMat, { height: 1.5, amp: 0.22 });
    reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, 24 * 4);
    reedMesh.name = 'tf-ground-reeds';
    reedMesh.count = 0;
    reedMesh.castShadow = false;
    reedMesh.receiveShadow = false;
    reedMesh.frustumCulled = false;
    reedMesh.raycast = () => {};
    const rutGeo = channelGeometry();
    const rutMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0 });
    rutMesh = new THREE.InstancedMesh(rutGeo, rutMat, 56);
    rutMesh.name = 'tf-ground-ruts';
    rutMesh.count = 0;
    rutMesh.castShadow = false;
    rutMesh.receiveShadow = true;
    rutMesh.frustumCulled = false;
    rutMesh.raycast = () => {};
    const shelfGeo = new THREE.BoxGeometry(2.2, 0.1, 0.7);
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xb08960, roughness: 0.94, metalness: 0 });
    shelfMesh = new THREE.InstancedMesh(shelfGeo, shelfMat, 36);
    shelfMesh.name = 'tf-ground-shelves';
    shelfMesh.count = 0;
    shelfMesh.castShadow = false;
    shelfMesh.receiveShadow = true;
    shelfMesh.frustumCulled = false;
    shelfMesh.raycast = () => {};
    group.add(stones, reedMesh, rutMesh, shelfMesh);
    ctx.scene.add(group);
    const loader = new GLTFLoader();
    const urls = ROCK_PAIRS.flat().map((f) => `./assets/ground/rocks/${f}`);
    const geoOf = (gltf: { scene: THREE.Object3D }) => {
      let geo: THREE.BufferGeometry | null = null;
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !geo) geo = m.geometry;
      });
      return geo;
    };
    void Promise.all(urls.map((url) => loader.loadAsync(url)))
      .then((gltfs) => {
        if (!stones) return;
        for (let i = 0; i < ROCK_PAIRS.length; i++) {
          const far = geoOf(gltfs[i * 2]!);
          const near = geoOf(gltfs[i * 2 + 1]!);
          if (far && near) {
            far.computeVertexNormals();
            near.computeVertexNormals();
            stonePairs.push({ far: stones.addGeometry(far), near: stones.addGeometry(near) });
          }
        }
        rocks = stonePairs.length;
        for (let i = 0; i < STONE_MAX; i++) stoneIds.push(stones.addInstance(stonePairs[i % stonePairs.length]!.far));
        built = false;
      })
      .catch((e) => console.warn('terrain-ground rocks', e));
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
      if (shader.fragmentShader.includes('#define TF_W2')) shader.vertexShader = '#define TF_W2 1\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTfGround;\n#ifdef TF_W2\nuniform sampler2D uGround;\nuniform float uGroundHalf;\n#endif`)
        .replace('#include <project_vertex>', `${GROUND_VERT}\n#include <project_vertex>`);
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

  const placeStone = (p: GroundProp, slot: number, cx: number, cz: number) => {
    if (!stones || slot >= stoneIds.length || !stonePairs.length) return;
    const id = stoneIds[slot]!;
    const pair = stonePairs[slot % stonePairs.length]!;
    const close = (p.x - cx) ** 2 + (p.z - cz) ** 2 < ROCK_NEAR_M * ROCK_NEAR_M;
    stones.setGeometryIdAt(id, close ? pair.near : pair.far);
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.tilt, p.yaw, p.tilt * 0.35);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    stones.setMatrixAt(id, dummy.matrix);
    const h = groundHash(Math.round(p.x * 2), Math.round(p.z * 2), 9);
    tint.setHSL(0.05 + h * 0.06, 0.08 + h * 0.22, 0.28 + h * 0.34);
    stones.setColorAt(id, tint);
    stones.setVisibleAt(id, true);
  };

  const fillReeds = (props: GroundProp[], x: number, z: number) => {
    if (!reedMesh) return;
    let n = 0;
    const limit = reedMesh.instanceMatrix.count;
    for (const p of props) {
      if ((p.x - x) ** 2 + (p.z - z) ** 2 > REED_M * REED_M) continue;
      for (let c = 0; c < 4 && n < limit; c++) {
        const yaw = p.yaw + c * 1.4;
        dummy.position.set(p.x + Math.cos(yaw) * 0.22, p.y, p.z + Math.sin(yaw) * 0.22);
        dummy.rotation.set(p.tilt * 0.4, yaw, 0);
        const s = p.sy * (0.75 + c * 0.1);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        reedMesh.setMatrixAt(n++, dummy.matrix);
      }
    }
    reedMesh.count = n;
    reedMesh.visible = n > 0;
    reedMesh.instanceMatrix.needsUpdate = true;
    reeds = props.filter((p) => (p.x - x) ** 2 + (p.z - z) ** 2 <= REED_M * REED_M).length;
  };

  const fillRuts = (x: number, z: number, shown: GroundProp[]) => {
    if (!rutMesh) return;
    const samples = roadRuts(ensureQuery().roads, x, z);
    let n = 0;
    const limit = rutMesh.instanceMatrix.count;
    for (const s of samples) {
      const y = ctx.game.heightAt(s.x, s.z);
      const yaw = Math.atan2(-s.tz, s.tx);
      for (const side of [-1, 1]) {
        if (n >= limit) break;
        dummy.position.set(s.x + s.px * side * 0.52, y + 0.02, s.z + s.pz * side * 0.52);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rutMesh.setMatrixAt(n++, dummy.matrix);
      }
    }
    rutMesh.count = n;
    rutMesh.visible = n > 0;
    rutMesh.instanceMatrix.needsUpdate = true;
    if (!stones || !stonePairs.length) return;
    let slot = shown.length;
    for (let i = 0; i < samples.length && slot < stoneIds.length; i += 4) {
      const s = samples[i]!;
      const side = i % 8 === 0 ? 1 : -1;
      const px = s.x + s.px * side * 1.2;
      const pz = s.z + s.pz * side * 1.2;
      placeStone(
        { kind: 'pebble', x: px, y: ctx.game.heightAt(px, pz) - 0.04, z: pz, yaw: i * 0.7, sx: 0.32, sy: 0.14, sz: 0.26, tilt: 0.15 },
        slot,
        x,
        z,
      );
      slot++;
    }
  };

  const fillShelves = (x: number, z: number) => {
    if (!shelfMesh) return;
    const shelves = planShelves(ensureQuery(), x, z, 16);
    const n = Math.min(shelves.length, shelfMesh.instanceMatrix.count);
    for (let i = 0; i < n; i++) {
      const s = shelves[i]!;
      dummy.position.set(s.x, s.y - 0.1, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      shelfMesh.setMatrixAt(i, dummy.matrix);
    }
    shelfMesh.count = n;
    shelfMesh.visible = n > 0;
    shelfMesh.instanceMatrix.needsUpdate = true;
  };

  const clearRutGrass = (x: number, z: number) => {
    const samples = roadRuts(ensureQuery().roads, x, z, 40, 1.6);
    if (!samples.length) return;
    const grass = ctx.scene.getObjectByName('grass') as THREE.InstancedMesh | undefined;
    if (!grass?.isInstancedMesh) return;
    dropInstances(grass, (px, pz) => {
      if ((px - x) ** 2 + (pz - z) ** 2 > 42 * 42) return false;
      return inWheelTrack(samples, px, pz);
    });
  };

  const rebuild = (x: number, z: number) => {
    const caps = groundCaps(ctx.game.state.quality);
    const props = planGroundProps(ensureQuery(), x, z, caps, (ctx.game.state.seed ?? 42) | 0);
    const near = (p: GroundProp) => (p.x - x) ** 2 + (p.z - z) ** 2;
    const bs = props.filter((p) => p.kind === 'boulder').sort((a, b) => near(a) - near(b)).slice(0, 22);
    const ps = props.filter((p) => p.kind === 'pebble').sort((a, b) => near(a) - near(b)).slice(0, 12);
    const rs = props.filter((p) => p.kind === 'reed');
    boulders = bs.length;
    pebbles = ps.length;
    const shown = [...bs, ...ps].slice(0, STONE_MAX);
    if (stones && stoneIds.length) {
      for (let i = 0; i < stoneIds.length; i++) {
        const p = shown[i];
        if (p) placeStone(p, i, x, z);
        else stones.setVisibleAt(stoneIds[i]!, false);
      }
      stones.visible = shown.length > 0;
    }
    fillReeds(rs, x, z);
    fillRuts(x, z, shown);
    fillShelves(x, z);
    clearRutGrass(x, z);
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

  // Original castShadow for meshes we silenced at camp, so leaving the camp puts them back.
  const silenced = new Map<THREE.Object3D, boolean>();
  let atCamp = false;
  const trimCamp = () => {
    const st = ctx.game.state;
    const here = (st.player.position.x - st.camp.x) ** 2 + (st.player.position.z - st.camp.z) ** 2 < 55 * 55;
    if (!here) {
      if (atCamp) {
        for (const [o, cast] of silenced) (o as THREE.Mesh).castShadow = cast;
        silenced.clear();
      }
      atCamp = false;
      return;
    }
    atCamp = true;
    ctx.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m === stones) return;
      const names: string[] = [];
      for (let p: THREE.Object3D | null = m; p; p = p.parent) if (p.name) names.push(p.name);
      const keep = campKeepsShadow(names.join(' '));
      if (keep) return;
      if (!silenced.has(m)) {
        if (!m.castShadow) return;
        silenced.set(m, true);
      }
      m.castShadow = false;
    });
  };

  // wire.update runs before the frame snaps the free camera, so the scatter follows the camera after this
  // frame returns (the position the picture is actually drawn from).
  let pending = false;
  const follow = () => {
    pending = false;
    if (!want()) return;
    ensureMeshes();
    bindMesh();
    if (group) group.visible = true;
    const f = focus();
    if (!built || (f.x - ox) ** 2 + (f.z - oz) ** 2 > MOVE * MOVE) rebuild(f.x, f.z);
    mossWater.value = ctx.game.waterLevel;
    trimCamp();
    // The scanned batch is one extra shadow. Take it only while the previous frame had room under the governor.
    const calls = ctx.drawCalls?.() ?? 0;
    if (stones && calls > 0) stones.castShadow = calls < 130;
  };

  const apply = (on: boolean) => {
    uniform.value = on ? 1 : 0;
    if (!on) {
      if (group) group.visible = false;
      return;
    }
    if (!pending) {
      pending = true;
      queueMicrotask(follow);
    }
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
      stones?.geometry.dispose();
      (stones?.material as THREE.Material | undefined)?.dispose();
      reedGeo?.dispose();
      reedMat?.dispose();
      reedTex?.dispose();
      rutMesh?.geometry.dispose();
      (rutMesh?.material as THREE.Material | undefined)?.dispose();
      shelfMesh?.geometry.dispose();
      (shelfMesh?.material as THREE.Material | undefined)?.dispose();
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
        rocks,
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
    get rocks() {
      return rocks;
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
