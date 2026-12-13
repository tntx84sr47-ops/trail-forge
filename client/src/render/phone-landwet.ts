/**
 * GX-WET2: wet rocks / dark wet dirt at the waterline and after rain,
 * trail puddles with sky / FLOW3 mirror reflect, rapid mist + soft splash
 * audio, lake shore breakers under wind. No new render passes.
 *
 * Hooks from weather.update + syncPhoneFlow (0 new main.ts). ?wet=0 / Low /
 * software / battery leave everything off. Does not edit WORLD terrain.ts.
 */
import * as THREE from 'three';
import { audioEngine } from '../audio/engine.ts';
import { fx } from './fx.ts';
import { flowShare } from './phone-flow-share.ts';
import {
  LANDWET_EXTRA,
  RAPID_AUDIO_M,
  landEdgeWet,
  landRainWet,
  landwetEnabled,
  surfFoam,
} from './phone-landwet-model.ts';
import { wetEnabled } from './phone-wet-model.ts';
import { windU } from './wind.ts';

export const landwetU = {
  on: { value: 0 },
  rain: { value: 0 },
  edge: { value: 0 },
  surf: { value: 0 },
};

const LAND_MARK = 'vec3 col = grassC * b4.x + dirtC * b4.y + rockC * b4.z + sandC * b4.w;';
const ROUGH = 'roughnessFactor = mix(roughnessFactor, 0.42, tfWetK);';
const LAKE_FOAM =
  'vec3 foamCol = mix(vec3(0.62, 0.7, 0.75), vec3(0.98, 1.0, 1.0), uDay) + uFlash * 0.2;\n    col = mix(col, foamCol, foam);';

const hookedTerrain = new WeakSet<THREE.Material>();
const hookedLake = new WeakSet<THREE.ShaderMaterial>();
let mistGroup: THREE.Group | null = null;
let mistMeshes = 0;
let force: 'auto' | 'off' = 'auto';
let budgetOff = false;
let frozen = false;
let patches = 0;

/** GX-BUDGET: shed rapid mist (+1 draw). */
export function setLandwetBudgetOff(off: boolean): void {
  budgetOff = off;
  if (off && mistGroup) mistGroup.visible = false;
}
let audioAt = 0;
let rapidPos: THREE.Vector3 | null = null;
let lastCam = new THREE.Vector3();

type ShaderArg = { uniforms: Record<string, unknown>; fragmentShader: string };

const TERRAIN_WET = /* glsl */ `
        if (tfLandWet > 0.5) {
          float edgeBand = (1.0 - smoothstep(uWaterY + 0.02, uWaterY + 1.35, vTfPos.y)) * (1.0 - steep);
          float edge = edgeBand * tfLandEdge;
          float rain = tfLandRain;
          float rockW = max(edge * 0.92, rain * 0.78) * b4.z;
          float dirtW = max(edge * 0.75, rain * 0.95) * b4.y;
          col *= 1.0 - dirtW * 0.32;
          col = mix(col, col * vec3(0.52, 0.55, 0.58), rockW * 0.62);
          col = mix(col, col * vec3(0.62, 0.48, 0.36), dirtW * 0.45);
        }
`;

const DAMP_LINE = 'col *= mix(1.0, 0.86, damp);';

function patchTerrain(shader: ShaderArg): boolean {
  if (shader.fragmentShader.includes('tfLandWet')) {
    shader.uniforms.tfLandWet = landwetU.on;
    shader.uniforms.tfLandRain = landwetU.rain;
    shader.uniforms.tfLandEdge = landwetU.edge;
    return true;
  }
  // Prefer after GX-GROUND damp line; else after the stock albedo mix.
  const anchor = shader.fragmentShader.includes(DAMP_LINE)
    ? DAMP_LINE
    : shader.fragmentShader.includes(LAND_MARK)
      ? LAND_MARK
      : '';
  if (!anchor) return false;
  shader.uniforms.tfLandWet = landwetU.on;
  shader.uniforms.tfLandRain = landwetU.rain;
  shader.uniforms.tfLandEdge = landwetU.edge;
  let frag =
    'uniform float tfLandWet;\nuniform float tfLandRain;\nuniform float tfLandEdge;\n' +
    shader.fragmentShader.replace(anchor, `${anchor}\n${TERRAIN_WET}`);
  if (frag.includes(ROUGH) && !frag.includes('tfLandWetRough')) {
    frag = frag.replace(
      ROUGH,
      `${ROUGH}
        if (tfLandWet > 0.5) {
          float edgeBandR = (1.0 - smoothstep(uWaterY + 0.02, uWaterY + 1.35, vTfPos.y)) * (1.0 - steep);
          float rockWR = max(edgeBandR * tfLandEdge * 0.92, tfLandRain * 0.78) * b4.z;
          float dirtWR = max(edgeBandR * tfLandEdge * 0.75, tfLandRain * 0.95) * b4.y;
          roughnessFactor = mix(roughnessFactor, 0.18, rockWR * 0.75 + dirtWR * 0.5); // tfLandWetRough
        }`,
    );
  }
  shader.fragmentShader = frag;
  patches++;
  return true;
}

function wrapTerrain(mat: THREE.MeshStandardMaterial): void {
  if (hookedTerrain.has(mat)) {
    const existing = (mat.userData as { shader?: ShaderArg }).shader;
    if (existing) patchTerrain(existing);
    return;
  }
  hookedTerrain.add(mat);
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|gx-landwet`;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    patchTerrain(shader as ShaderArg);
    (mat.userData as { shader?: ShaderArg }).shader = shader as ShaderArg;
  };
  const existing = (mat.userData as { shader?: ShaderArg }).shader;
  if (existing) patchTerrain(existing);
  mat.needsUpdate = true;
}

function patchLakeSurf(mat: THREE.ShaderMaterial): void {
  if (hookedLake.has(mat) || mat.fragmentShader.includes('tfLandSurf')) return;
  if (!mat.fragmentShader.includes('tfFlow') && !mat.fragmentShader.includes(LAKE_FOAM)) return;
  if (!mat.fragmentShader.includes('foamCol')) return;
  hookedLake.add(mat);
  mat.uniforms.tfLandWet = landwetU.on;
  mat.uniforms.tfLandSurf = landwetU.surf;
  let frag =
    'uniform float tfLandWet;\nuniform float tfLandSurf;\n' + mat.fragmentShader;
  // Prefer appending after the FLOW foam block; fall back to the stock foam line.
  if (frag.includes('wetSand = vec3(0.62, 0.54, 0.40)')) {
    frag = frag.replace(
      /col = mix\(col, foamCol, foam \* \(0\.35 \+ 0\.4 \* \(1\.0 - lip\)\)\);/,
      `col = mix(col, foamCol, foam * (0.35 + 0.4 * (1.0 - lip)));
      float surf = (1.0 - smoothstep(0.0, 0.62, depth)) * tfLandSurf * tfLandWet; // tfLandSurf
      float breakers = 0.45 + 0.55 * sin(vW.x * 1.7 + vW.z * 1.25 - t * (2.0 + tfLandSurf * 3.2));
      col = mix(col, foamCol, surf * breakers * 0.62);`,
    );
  } else {
    frag = frag.replace(
      LAKE_FOAM,
      `${LAKE_FOAM}
    if (tfLandWet > 0.5) {
      float surf = (1.0 - smoothstep(0.0, 0.62, depth)) * tfLandSurf;
      float breakers = 0.45 + 0.55 * sin(vW.x * 1.7 + vW.z * 1.25 - t * (2.0 + tfLandSurf * 3.2));
      col = mix(col, foamCol, surf * breakers * 0.55);
    }`,
    );
  }
  mat.fragmentShader = frag;
  mat.needsUpdate = true;
  patches++;
}

const MIST_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aSeed;
  varying float vA;
  void main() {
    float life = fract(uTime * (0.18 + aSeed * 0.12) + aSeed);
    vec3 p = position;
    p.y += life * 1.8;
    p.x += sin(uTime * 0.7 + aSeed * 9.0) * 0.35 * life;
    p.z += cos(uTime * 0.55 + aSeed * 7.0) * 0.35 * life;
    vA = (1.0 - life) * (1.0 - length(uv - 0.5) * 1.6);
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const MIST_FRAG = /* glsl */ `
  uniform float uOn;
  varying float vA;
  void main() {
    float a = vA * 0.28 * uOn;
    if (a < 0.02) discard;
    gl_FragColor = vec4(0.86, 0.92, 0.95, a);
  }
`;

function ensureMist(scene: THREE.Object3D): void {
  if (mistGroup) {
    if (!mistGroup.parent) scene.add(mistGroup);
    return;
  }
  const rapids = scene.getObjectByName('tf-flow-rapids') as THREE.Group | null;
  if (!rapids) return;
  const splash = rapids.getObjectByName('tf-flow-splash') as THREE.InstancedMesh | null;
  if (!splash || splash.count < 1) return;
  const n = Math.min(6, splash.count);
  const group = new THREE.Group();
  group.name = 'tf-landwet-mist';
  const geo = new THREE.PlaneGeometry(1.6, 2.2);
  const seeds = new Float32Array(n * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = (i % 7) / 7;
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: fx.time, uOn: landwetU.on },
    vertexShader: MIST_VERT,
    fragmentShader: MIST_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mist = new THREE.InstancedMesh(geo, mat, n * 4);
  mist.name = 'tf-landwet-mist-billows';
  mist.frustumCulled = false;
  mist.renderOrder = 6;
  const dummy = new THREE.Object3D();
  const m = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < n; i++) {
    splash.getMatrixAt(i, m);
    dummy.matrix.copy(m);
    dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    if (i === 0) rapidPos = dummy.position.clone();
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2;
      dummy.position.x += Math.cos(ang) * 0.4;
      dummy.position.y += 0.4 + (s % 2) * 0.5;
      dummy.position.z += Math.sin(ang) * 0.4;
      dummy.scale.set(1.2 + (s % 3) * 0.35, 1.5 + (s % 2) * 0.4, 1);
      dummy.rotation.set(0, ang, 0);
      dummy.updateMatrix();
      mist.setMatrixAt(k++, dummy.matrix);
      // restore base from splash each inner loop
      dummy.matrix.copy(m);
      dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    }
  }
  mist.instanceMatrix.needsUpdate = true;
  mistMeshes = 1;
  group.add(mist);
  (rapids.parent ?? scene).add(group);
  mistGroup = group;
}

function tickAudio(cam: THREE.Vector3, on: boolean): void {
  if (!on || !rapidPos) return;
  const d2 = cam.distanceToSquared(rapidPos);
  if (d2 > RAPID_AUDIO_M * RAPID_AUDIO_M) return;
  const now = fx.time.value;
  if (now - audioAt < 2.4) return;
  audioAt = now;
  const gain = Math.max(0.12, 1 - Math.sqrt(d2) / RAPID_AUDIO_M) * 0.45;
  // Soft splash sting near the drop; bank already has splash.
  audioEngine.play('splash', { x: rapidPos.x, y: rapidPos.y, z: rapidPos.z }, gain);
}

export function installPhoneLandwet(scene: THREE.Object3D | null | undefined, lake?: THREE.Object3D | null): void {
  if (!scene) return;
  const terrain = scene.getObjectByName('terrain') as THREE.Mesh | undefined;
  const tmat = terrain?.material;
  if (tmat instanceof THREE.MeshStandardMaterial) wrapTerrain(tmat);
  const water = (lake ?? scene).getObjectByName('water-surface') as THREE.Mesh | undefined;
  const wmat = water?.material;
  if (wmat instanceof THREE.ShaderMaterial) patchLakeSurf(wmat);
  ensureMist(scene);
}

export function syncPhoneLandwet(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  opts?: {
    scene?: THREE.Object3D | null;
    lake?: THREE.Object3D | null;
    cam?: THREE.Vector3 | null;
    flowOn?: boolean;
  },
): void {
  if (opts?.scene) installPhoneLandwet(opts.scene, opts.lake);
  if (frozen) return;
  const gate = force !== 'off' && !budgetOff && landwetEnabled(q, soft, search) && wetEnabled(q, soft, search);
  const rain = landRainWet(q, soft, fx.wet.value, gate);
  const edge = landEdgeWet(gate, !!opts?.flowOn || flowShare.on.value > 0.5);
  const surf = surfFoam(windU.str.value, windU.gust.value, gate);
  landwetU.on.value = gate ? 1 : 0;
  landwetU.rain.value = rain;
  landwetU.edge.value = edge;
  landwetU.surf.value = surf;
  if (mistGroup) mistGroup.visible = gate && mistMeshes > 0;
  if (opts?.cam) {
    lastCam.copy(opts.cam);
    tickAudio(opts.cam, gate);
  }
}

export function landwetExtraDraws(): number {
  return landwetU.on.value > 0.5 && mistGroup?.visible ? LANDWET_EXTRA.draws : 0;
}

export function landwetExtraTris(): number {
  return landwetU.on.value > 0.5 && mistGroup?.visible ? LANDWET_EXTRA.tris : 0;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneLandwet?: unknown }).__tfPhoneLandwet = {
    read: () => ({
      on: landwetU.on.value,
      rain: landwetU.rain.value,
      edge: landwetU.edge.value,
      surf: landwetU.surf.value,
      patches,
      mist: mistMeshes,
      extraDraws: landwetExtraDraws(),
      extraTris: landwetExtraTris(),
      rapid: rapidPos ? [rapidPos.x, rapidPos.y, rapidPos.z] : null,
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        landwetU.on.value = 0;
        landwetU.rain.value = 0;
        landwetU.edge.value = 0;
        landwetU.surf.value = 0;
        if (mistGroup) mistGroup.visible = false;
      }
    },
    set: (rain: number, surf: number) => {
      landwetU.on.value = 1;
      landwetU.rain.value = rain;
      landwetU.edge.value = 1;
      landwetU.surf.value = surf;
    },
    freeze: () => {
      frozen = true;
    },
  };
}
