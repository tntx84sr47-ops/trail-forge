/**
 * GX-FLOW: patch live lake + v2 river ShaderMaterials. No WORLD terrain.ts /
 * rivers-mesh.ts edits. Rapids are one InstancedMesh on steep ribbon segments.
 *
 * `?flow=0` / Low / software leave uniforms at 0.
 */
import * as THREE from 'three';
import { isRapid, phoneFlow } from './phone-flow-model.ts';

export const flowU = { on: { value: 0 } };

const hooked = new WeakSet<THREE.ShaderMaterial>();
let rapidsMesh: THREE.InstancedMesh | null = null;
let force: 'auto' | 'off' = 'auto';
let frozen = false;
let patches = 0;
let rapidCount = 0;
const patchNames: string[] = [];
let riverLook: { from: [number, number, number]; at: [number, number, number] } | null = null;

const LAKE_FOAM = 'vec3 foamCol = mix(vec3(0.62, 0.7, 0.75), vec3(0.98, 1.0, 1.0), uDay) + uFlash * 0.2;\n    col = mix(col, foamCol, foam);';
const LAKE_SKY = 'vec3 col = mix(body, skyCol, fres * (0.55 + 0.45 * smoothstep(0.0, 1.2, depth)));';
const RIVER_BODY = 'vec3 body = mix(uShallow, uDeep, smoothstep(0.1, 0.8, centre));';
const RIVER_COL = 'vec3 col = mix(body, uSky * (0.35 + 0.65 * uDay), fres);';
const RIVER_FOAM = 'col = mix(col, vec3(0.9, 0.93, 0.95) * (0.4 + 0.6 * uDay), smoothstep(0.78, 0.98, abs(vEdge)) * (0.35 + 0.3 * n));';

const SKY_KEYS = [
  'sunDir',
  'sunColor',
  'panoOn',
  'wNight',
  'wDawn',
  'wDay',
  'wSunset',
  'wStorm',
  'offDawn',
  'offSunset',
  'offOther',
  'texNight',
  'texDawn',
  'texDay',
  'texSunset',
  'texStorm',
] as const;

function bindSky(from: THREE.ShaderMaterial | undefined, to: THREE.ShaderMaterial): void {
  if (!from) return;
  for (const k of SKY_KEYS) {
    if (from.uniforms[k]) to.uniforms[k] = from.uniforms[k];
  }
}

function patchLake(mat: THREE.ShaderMaterial): void {
  if (hooked.has(mat) || mat.fragmentShader.includes('tfFlow')) return;
  if (!mat.fragmentShader.includes(LAKE_FOAM) || !mat.fragmentShader.includes(LAKE_SKY)) return;
  hooked.add(mat);
  mat.uniforms.tfFlow = flowU.on;
  mat.fragmentShader =
    'uniform float tfFlow;\n' +
    mat.fragmentShader
      .replace(
        LAKE_SKY,
        `vec3 col = mix(body, skyCol, fres * mix(0.55 + 0.45 * smoothstep(0.0, 1.2, depth), 0.62 + 0.38 * smoothstep(0.0, 0.9, depth), tfFlow));`,
      )
      .replace(
        LAKE_FOAM,
        `${LAKE_FOAM}
    if (tfFlow > 0.5) {
      vec3 bankMud = vec3(0.30, 0.22, 0.14);
      float wetEdge = (1.0 - smoothstep(0.0, 0.28, depth)) * (0.55 + 0.45 * fn);
      col = mix(col, mix(bankMud, foamCol, 0.28), wetEdge * 0.72);
      foam = mix(foam, foam * 0.55, wetEdge);
      col = mix(col, foamCol, foam * (1.0 - wetEdge * 0.35));
    }`,
      );
  mat.needsUpdate = true;
  patches++;
  patchNames.push('water-surface');
}

function patchRiver(mat: THREE.ShaderMaterial, lakeMat?: THREE.ShaderMaterial): void {
  if (hooked.has(mat) || mat.fragmentShader.includes('tfFlow')) return;
  if (!mat.fragmentShader.includes(RIVER_BODY) || !mat.fragmentShader.includes(RIVER_COL)) return;
  hooked.add(mat);
  mat.uniforms.tfFlow = flowU.on;
  bindSky(lakeMat, mat);
  if (!mat.uniforms.sunDir) mat.uniforms.sunDir = { value: new THREE.Vector3(0, 1, 0) };
  if (!mat.uniforms.sunColor) mat.uniforms.sunColor = { value: new THREE.Color(0xffe8b0) };
  if (!mat.uniforms.panoOn) mat.uniforms.panoOn = { value: 0 };
  mat.fragmentShader =
    `uniform float tfFlow;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float panoOn;
uniform float wNight, wDawn, wDay, wSunset, wStorm;
uniform float offDawn, offSunset, offOther;
uniform sampler2D texNight, texDawn, texDay, texSunset, texStorm;
` +
    mat.fragmentShader
      .replace(
        RIVER_BODY,
        `float depth = (1.0 - abs(vEdge)) * vHalf * 0.55;
    vec3 body = mix(uShallow, uDeep, smoothstep(0.1, 0.8, centre));
    if (tfFlow > 0.5) {
      vec3 tr = exp(-vec3(0.30, 0.13, 0.06) * depth);
      body = uShallow * tr + uDeep * (vec3(1.0) - tr);
    }`,
      )
      .replace(
        'vec3 toCam = normalize(cameraPosition - vW);\n    float fres = 0.04 + 0.6 * pow(1.0 - max(toCam.y, 0.0), 4.0);',
        `vec3 toCam = normalize(cameraPosition - vW);
    vec2 flowUv = vec2(vUv.x * 3.2, vUv.y * 1.6 - uTime * 0.72);
    float nx = rNoise(flowUv) - 0.5;
    float nz = rNoise(flowUv + vec2(2.1, 1.7)) - 0.5;
    vec3 wn = normalize(vec3(nx * mix(0.0, 0.42, tfFlow), 1.0, nz * mix(0.0, 0.42, tfFlow)));
    float fres = mix(0.04 + 0.6 * pow(1.0 - max(toCam.y, 0.0), 4.0), 0.04 + 0.72 * pow(1.0 - max(dot(wn, toCam), 0.0), 5.0), tfFlow);`,
      )
      .replace(
        RIVER_COL,
        `vec3 skyCol = uSky * (0.35 + 0.65 * uDay);
    if (tfFlow > 0.5) {
      vec3 rr = reflect(-toCam, wn);
      rr.y = max(rr.y, 0.04);
      rr = normalize(rr);
      if (panoOn > 0.5 && rr.y > -0.02) {
        float pu = atan(rr.z, rr.x) * 0.15915494 + 0.5;
        float pv = clamp(asin(clamp(rr.y, 0.0, 1.0)) * 0.63661977, 0.002, 0.998);
        vec3 pano = vec3(0.0);
        if (wNight > 0.002) pano += texture2D(texNight, vec2(pu + offOther, pv)).rgb * wNight;
        if (wDawn > 0.002) pano += texture2D(texDawn, vec2(pu + offDawn, pv)).rgb * wDawn;
        if (wDay > 0.002) pano += texture2D(texDay, vec2(pu + offOther * 0.5, pv)).rgb * wDay;
        if (wSunset > 0.002) pano += texture2D(texSunset, vec2(pu + offSunset, pv)).rgb * wSunset;
        if (wStorm > 0.002) pano += texture2D(texStorm, vec2(pu + offOther, pv)).rgb * wStorm;
        skyCol = mix(skyCol, pano, 0.82);
      }
      float glint = pow(max(dot(rr, normalize(sunDir)), 0.0), 220.0) + 0.18 * pow(max(dot(rr, normalize(sunDir)), 0.0), 28.0);
      skyCol += sunColor * glint * (0.25 + 0.75 * uDay);
    }
    vec3 col = mix(body, skyCol, fres);`,
      )
      .replace(
        RIVER_FOAM,
        `if (tfFlow > 0.5) {
      vec3 bankMud = vec3(0.30, 0.22, 0.14);
      float shore = smoothstep(0.72, 0.98, abs(vEdge));
      col = mix(col, mix(bankMud, vec3(0.9, 0.93, 0.95) * (0.4 + 0.6 * uDay), 0.32 + 0.28 * n), shore * (0.55 + 0.25 * n));
    } else {
      ${RIVER_FOAM}
    }`,
      );
  mat.needsUpdate = true;
  patches++;
  patchNames.push('world2-rivers');
}

function ensureRapids(parent: THREE.Object3D, river: THREE.Mesh): void {
  if (rapidsMesh) {
    if (rapidsMesh.parent !== parent) parent.add(rapidsMesh);
    return;
  }
  const pos = river.geometry.getAttribute('position');
  if (!pos || pos.count < 4) return;
  const dummy = new THREE.Object3D();
  const hits: { slope: number; m: THREE.Matrix4 }[] = [];
  const nSeg = Math.floor(pos.count / 2) - 1;
  for (let i = 0; i < nSeg; i++) {
    const a = i * 2;
    const b = (i + 1) * 2;
    const x0 = (pos.getX(a) + pos.getX(a + 1)) * 0.5;
    const y0 = (pos.getY(a) + pos.getY(a + 1)) * 0.5;
    const z0 = (pos.getZ(a) + pos.getZ(a + 1)) * 0.5;
    const x1 = (pos.getX(b) + pos.getX(b + 1)) * 0.5;
    const y1 = (pos.getY(b) + pos.getY(b + 1)) * 0.5;
    const z1 = (pos.getZ(b) + pos.getZ(b + 1)) * 0.5;
    const run = Math.hypot(x1 - x0, z1 - z0);
    if (!isRapid(y1 - y0, run)) continue;
    dummy.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.04, (z0 + z1) * 0.5);
    dummy.lookAt(x1, y1 + 0.04, z1);
    dummy.rotateX(-Math.PI / 2);
    const w = Math.min(4.2, Math.hypot(pos.getX(a) - pos.getX(a + 1), pos.getZ(a) - pos.getZ(a + 1)) * 0.7);
    dummy.scale.set(w, 1, Math.max(1.2, run * 0.9));
    dummy.updateMatrix();
    hits.push({ slope: Math.abs(y1 - y0) / Math.max(0.05, run), m: dummy.matrix.clone() });
  }
  hits.sort((a, b) => b.slope - a.slope);
  const mats = hits.slice(0, 8).map((h) => h.m);
  rapidCount = mats.length;
  if (!mats.length) return;
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe4eef4,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, mats.length);
  mesh.name = 'tf-flow-rapids';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.count = mats.length;
  for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]!);
  mesh.instanceMatrix.needsUpdate = true;
  parent.add(mesh);
  rapidsMesh = mesh;
}

export function installPhoneFlow(lakeGroup: THREE.Object3D): void {
  const lakeMesh = lakeGroup.getObjectByName('water-surface') as THREE.Mesh | undefined;
  const lakeMat = lakeMesh?.material;
  if (lakeMat instanceof THREE.ShaderMaterial) patchLake(lakeMat);
  const root = lakeGroup.parent ?? lakeGroup;
  const river = root.getObjectByName('world2-rivers') as THREE.Mesh | undefined;
  const riverMat = river?.material;
  if (riverMat instanceof THREE.ShaderMaterial) {
    patchRiver(riverMat, lakeMat instanceof THREE.ShaderMaterial ? lakeMat : undefined);
    if (river) {
      ensureRapids(river.parent ?? root, river);
      const pos = river.geometry.getAttribute('position');
      if (pos && pos.count > 8 && !riverLook) {
        const i = Math.floor(pos.count / 4) * 2;
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        riverLook = { from: [x + 11, y + 3.2, z + 9], at: [x, y, z] };
      }
    }
  }
}

export function syncPhoneFlow(
  lakeGroup: THREE.Object3D,
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
): void {
  installPhoneFlow(lakeGroup);
  if (frozen) return;
  const on = force !== 'off' && phoneFlow(q, soft, search) > 0.5;
  flowU.on.value = on ? 1 : 0;
  if (rapidsMesh) rapidsMesh.visible = on && rapidCount > 0;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneFlow?: unknown }).__tfPhoneFlow = {
    read: () => ({
      on: flowU.on.value,
      patches,
      rapids: rapidCount,
      names: patchNames.slice(),
      riverLook,
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      flowU.on.value = mode === 'off' ? 0 : 1;
      if (rapidsMesh) rapidsMesh.visible = flowU.on.value > 0.5 && rapidCount > 0;
    },
    freeze: () => {
      frozen = true;
    },
  };
}
