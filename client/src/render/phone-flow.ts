/**
 * GX-FLOW / FLOW3: lake + v2 river shading for the phone path.
 * No WORLD terrain.ts / rivers-mesh.ts edits.
 *
 * High + real GPU: a quarter-res planar mirror of a reflection layer only
 * (terrain + tree impostors), every other frame or when the camera moves.
 * Shallow refraction samples the previous main frame (blit, 0 draws).
 * Medium / ?flow=0 / software keep the sky-pano fallback.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { isRapid, MIRROR_MOVE_M, phoneFlow, reflectTier } from './phone-flow-model.ts';
import { flowShare } from './phone-flow-share.ts';
import { flowCausticTex, flowFoamAtlas } from './phone-flow-tex.ts';
import { syncPhoneLandwet } from './phone-landwet.ts';

export const flowU = { on: flowShare.on };

/** Layer bit for the cheap mirror (terrain + tree impostors only). */
const REFLECT_LAYER = 3;

export type PhoneFlowCtx = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
};

const hooked = new WeakSet<THREE.ShaderMaterial>();
const shoreHooked = new WeakSet<THREE.Material>();
let rapidGroup: THREE.Group | null = null;
let rapidCount = 0;
let force: 'auto' | 'off' = 'auto';
let budgetRapidsOff = false;
let budgetMirrorOff = false;
let frozen = false;
let patches = 0;

/** GX-BUDGET: hide rapid sheet/spray/splash (+~3 draws). */
export function setFlowRapidsBudgetOff(off: boolean): void {
  budgetRapidsOff = off;
  if (off && rapidGroup) rapidGroup.visible = false;
}

/** GX-BUDGET: skip FLOW3 aux mirror (keeps lake ALU + sun shadows). */
export function setFlowMirrorBudgetOff(off: boolean): void {
  budgetMirrorOff = off;
  if (off) {
    reflOn.value = 0;
    reflectDraws = 0;
    reflectTris = 0;
    reflectPasses = 0;
  }
}
const patchNames: string[] = [];
let riverLook: { from: [number, number, number]; at: [number, number, number] } | null = null;
let rapidLook: { from: [number, number, number]; at: [number, number, number] } | null = null;
let reflectDraws = 0;
let reflectTris = 0;
let reflectPasses = 0;
let bedBlit = 0;
let mirrorSkipped = 0;
let mirrorForced = false;
let frameGate = 0;
const lastCam = new THREE.Vector3(1e9, 1e9, 1e9);

const reflOn = flowShare.reflOn;
const reflY = { value: 0 };
const viewSize = flowShare.viewSize;
const reflMatU = { value: new THREE.Matrix4() };
const causticU = { value: null as THREE.Texture | null };
const foamU = { value: null as THREE.Texture | null };
const fallbackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
fallbackTex.needsUpdate = true;
const reflectMap = flowShare.reflectMap;
const bedMap = { value: fallbackTex as THREE.Texture };

let reflectRT: THREE.WebGLRenderTarget | null = null;
let bedRT: THREE.WebGLRenderTarget | null = null;
let reflCam: THREE.PerspectiveCamera | null = null;
const ahead = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const planeProxy = new THREE.Object3D();
const mirrorNormal = new THREE.Vector3();
const mirrorRot = new THREE.Matrix4();
const mirrorPos = new THREE.Vector3();
const mirrorCamPos = new THREE.Vector3();
const mirrorView = new THREE.Vector3();
const mirrorTarget = new THREE.Vector3();
const mirrorLook = new THREE.Vector3();
const mirrorQ = new THREE.Vector4();
const mirrorClip = new THREE.Vector4();
const mirrorPlane = new THREE.Plane();
const blitOrigin = new THREE.Vector2(0, 0);

const LAKE_FOAM = 'vec3 foamCol = mix(vec3(0.62, 0.7, 0.75), vec3(0.98, 1.0, 1.0), uDay) + uFlash * 0.2;\n    col = mix(col, foamCol, foam);';
const LAKE_SKY = 'vec3 col = mix(body, skyCol, fres * (0.55 + 0.45 * smoothstep(0.0, 1.2, depth)));';
const LAKE_SKYCOL = 'vec3 skyCol = tfSkyColor(r);';
const LAKE_DAY = 'body *= 0.22 + 0.78 * uDay;';
const LAKE_ALPHA = 'float alpha = mix(0.38, 0.95, smoothstep(0.0, 2.2, depth));';
const RIVER_BODY = 'vec3 body = mix(uShallow, uDeep, smoothstep(0.1, 0.8, centre));';
const RIVER_COL = 'vec3 col = mix(body, uSky * (0.35 + 0.65 * uDay), fres);';
const RIVER_FOAM = 'col = mix(col, vec3(0.9, 0.93, 0.95) * (0.4 + 0.6 * uDay), smoothstep(0.78, 0.98, abs(vEdge)) * (0.35 + 0.3 * n));';
const SHORE_DARK = 'col *= 1.0 - 0.55 * tfWetK;';

const WET = 'vec3(0.62, 0.54, 0.40)';

const SKY_KEYS = [
  'sunDir', 'sunColor', 'panoOn', 'wNight', 'wDawn', 'wDay', 'wSunset', 'wStorm',
  'offDawn', 'offSunset', 'offOther', 'texNight', 'texDawn', 'texDay', 'texSunset', 'texStorm',
] as const;

function bindSky(from: THREE.ShaderMaterial | undefined, to: THREE.ShaderMaterial): void {
  if (!from) return;
  for (const k of SKY_KEYS) {
    if (from.uniforms[k]) to.uniforms[k] = from.uniforms[k];
  }
}

function ensureTex(): void {
  if (!causticU.value) causticU.value = flowCausticTex();
  if (!foamU.value) foamU.value = flowFoamAtlas();
}

function bindReflect(mat: THREE.ShaderMaterial): void {
  ensureTex();
  mat.uniforms.tfReflect = reflectMap;
  mat.uniforms.tfBed = bedMap;
  mat.uniforms.tfCaustic = causticU;
  mat.uniforms.tfReflMat = reflMatU;
  mat.uniforms.tfView = viewSize;
  mat.uniforms.tfReflOn = reflOn;
  mat.uniforms.tfReflY = reflY;
  mat.uniforms.tfFlow = flowU.on;
}

function reflectMix(normal: string): string {
  return `
    if (tfReflOn > 0.5) {
      vec4 proj = tfReflMat * vec4(vW, 1.0);
      if (proj.w > 0.0) {
        vec2 suv = proj.xy / proj.w + ${normal}.xz * 0.02;
        if (suv.x > 0.0 && suv.x < 1.0 && suv.y > 0.0 && suv.y < 1.0) {
          vec4 rp = texture2D(tfReflect, suv);
          vec3 refl = pow(max(rp.rgb, vec3(0.0)), vec3(2.2));
          float yMatch = 1.0 - smoothstep(0.35, 3.0, abs(vW.y - tfReflY));
          skyCol = mix(skyCol, refl, rp.a * yMatch);
        }
      }
    }`;
}

function patchLake(mat: THREE.ShaderMaterial): void {
  if (hooked.has(mat) || mat.fragmentShader.includes('tfFlow')) return;
  if (!mat.fragmentShader.includes(LAKE_FOAM) || !mat.fragmentShader.includes(LAKE_SKY)) return;
  hooked.add(mat);
  bindReflect(mat);
  let frag =
    `uniform float tfFlow;
uniform sampler2D tfReflect;
uniform sampler2D tfBed;
uniform sampler2D tfCaustic;
uniform mat4 tfReflMat;
uniform vec2 tfView;
uniform float tfReflOn;
uniform float tfReflY;
` + mat.fragmentShader;
  frag = frag.replace(LAKE_SKYCOL, `vec3 skyCol = tfSkyColor(r);${reflectMix('n')}`);
  frag = frag.replace(
    LAKE_SKY,
    `vec3 col = mix(body, skyCol, fres * mix(0.55 + 0.45 * smoothstep(0.0, 1.2, depth), 0.62 + 0.38 * smoothstep(0.0, 0.9, depth), tfFlow));`,
  );
  frag = frag.replace(
    LAKE_DAY,
    `${LAKE_DAY}
    if (tfFlow > 0.5 && tfReflOn > 0.5) {
      vec2 buv = gl_FragCoord.xy / max(tfView, vec2(1.0)) + n.xz * 0.028;
      vec4 bd = texture2D(tfBed, clamp(buv, 0.001, 0.999));
      vec3 bed = pow(max(bd.rgb, vec3(0.0)), vec3(2.2));
      float shall = (1.0 - smoothstep(0.08, 1.7, depth)) * (1.0 - smoothstep(8.0, 42.0, dist));
      float cauB = texture2D(tfCaustic, vW.xz * 0.07 + vec2(t * 0.028, -t * 0.019)).r;
      cauB = max(cauB, texture2D(tfCaustic, vW.xz * 0.045 + vec2(-t * 0.017, t * 0.023)).g * 0.85);
      body = mix(body, bed * (0.5 + 0.95 * cauB), shall * 0.88);
    }`,
  );
  frag = frag.replace(
    LAKE_ALPHA,
    `${LAKE_ALPHA}
    if (tfFlow > 0.5 && tfReflOn > 0.5) {
      float see = smoothstep(0.14, 0.5, depth) * (1.0 - smoothstep(1.45, 2.3, depth));
      alpha = mix(alpha, 0.9, see);
    }`,
  );
  frag = frag.replace(
    LAKE_FOAM,
    `${LAKE_FOAM}
    if (tfFlow > 0.5) {
      vec3 wetSand = ${WET};
      float lip = 1.0 - smoothstep(0.0, 0.42, depth);
      col = mix(col, wetSand, lip * 0.72);
      col = mix(col, foamCol, foam * (0.35 + 0.4 * (1.0 - lip)));
    }`,
  );
  mat.fragmentShader = frag;
  mat.needsUpdate = true;
  patches++;
  patchNames.push('water-surface');
}

function patchRiver(mat: THREE.ShaderMaterial, lakeMat?: THREE.ShaderMaterial): void {
  if (hooked.has(mat) || mat.fragmentShader.includes('tfFlow')) return;
  if (!mat.fragmentShader.includes(RIVER_BODY) || !mat.fragmentShader.includes(RIVER_COL)) return;
  hooked.add(mat);
  bindReflect(mat);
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
uniform sampler2D tfReflect;
uniform sampler2D tfBed;
uniform sampler2D tfCaustic;
uniform mat4 tfReflMat;
uniform vec2 tfView;
uniform float tfReflOn;
uniform float tfReflY;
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
      ${reflectMix('wn')}
      float calm = 1.0 - smoothstep(0.55, 0.92, abs(vEdge));
      skyCol = mix(uSky * (0.35 + 0.65 * uDay), skyCol, calm);
      float glint = pow(max(dot(rr, normalize(sunDir)), 0.0), 220.0) + 0.18 * pow(max(dot(rr, normalize(sunDir)), 0.0), 28.0);
      skyCol += sunColor * glint * (0.25 + 0.75 * uDay) * calm;
    }
    vec3 col = mix(body, skyCol, fres);`,
      )
      .replace(
        RIVER_FOAM,
        `if (tfFlow > 0.5) {
      vec3 wetSand = ${WET};
      float shore = smoothstep(0.78, 0.98, abs(vEdge));
      col = mix(col, wetSand, shore * 0.38);
      col = mix(col, vec3(0.93, 0.96, 0.97) * (0.45 + 0.55 * uDay), shore * smoothstep(0.55, 0.9, n) * 0.55);
    } else {
      ${RIVER_FOAM}
    }`,
      );
  mat.needsUpdate = true;
  patches++;
  patchNames.push('world2-rivers');
}

type ShoreShader = { uniforms: Record<string, unknown>; fragmentShader: string };

function applyShore(shader: ShoreShader): void {
  if (shader.fragmentShader.includes('tfFlowShore')) return;
  if (!shader.fragmentShader.includes(SHORE_DARK)) return;
  ensureTex();
  shader.uniforms.tfFlowShore = flowU.on;
  shader.uniforms.tfFlowTime = fx.time;
  shader.uniforms.tfCaustic = causticU;
  shader.fragmentShader =
    'uniform float tfFlowShore;\nuniform float tfFlowTime;\nuniform sampler2D tfCaustic;\n' +
    shader.fragmentShader.replace(
      SHORE_DARK,
      `float wetMul = tfWetK;
        if (tfFlowShore > 0.5) {
          float shoreOnly = (1.0 - smoothstep(uWaterY + 0.04, uWaterY + 0.85, vTfPos.y)) * (1.0 - steep);
          wetMul = tfWetK * (1.0 - shoreOnly * 0.62);
        }
        col *= 1.0 - 0.55 * clamp(wetMul, 0.0, 1.0);
        if (tfFlowShore > 0.5) {
          float lip = (1.0 - smoothstep(uWaterY + 0.02, uWaterY + 0.7, vTfPos.y)) * (1.0 - steep);
          col = mix(col, ${WET}, lip * max(b4.w, 0.35) * 0.85);
          float under = smoothstep(0.04, 0.35, uWaterY - vTfPos.y) * (1.0 - smoothstep(1.3, 2.6, uWaterY - vTfPos.y));
          float cau = texture2D(tfCaustic, vTfPos.xz * 0.08 + vec2(tfFlowTime * 0.03, -tfFlowTime * 0.02)).r;
          col += vec3(0.20, 0.28, 0.09) * cau * under;
        }`,
    );
}

function hookShore(mat: THREE.MeshStandardMaterial): void {
  if (shoreHooked.has(mat)) return;
  shoreHooked.add(mat);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    applyShore(shader as ShoreShader);
  };
  const existing = (mat.userData as { shader?: ShoreShader }).shader;
  if (existing) applyShore(existing);
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|gx-flow-shore`;
  mat.needsUpdate = true;
  patches++;
  patchNames.push('shore');
}

const SHEET_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    float t = uv.y;
    vec3 p = position;
    p.x += sin(t * 16.0 + uTime * 7.0) * 0.1 * t;
    p.y += sin(t * 9.0 - uTime * 5.5) * 0.06 * t;
    p.z += (0.15 + 0.45 * sin(t * 14.0 + uTime * 8.0)) * t * t;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  }
`;
const SHEET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOn;
  uniform sampler2D uFoam;
  varying vec2 vUv;
  void main() {
    float frame = floor(mod(uTime * 12.0, 16.0));
    float colN = mod(frame, 4.0);
    float rowN = floor(frame / 4.0);
    vec2 cell = vec2(colN, 3.0 - rowN) / 4.0;
    vec2 scroll = vec2(0.0, -fract(uTime * 0.55));
    vec2 fuv = cell + fract(vUv + scroll) / 4.0;
    vec4 foam = texture2D(uFoam, fuv);
    float edge = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
    float alpha = foam.a * edge * (0.4 + 0.6 * vUv.y) * uOn;
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(foam.rgb, alpha);
  }
`;
const SPRAY_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aSeed;
  varying float vA;
  void main() {
    float life = fract(uTime * (0.7 + aSeed * 0.4) + aSeed);
    vec3 p = position;
    p.y += life * 1.15;
    p.x += sin(uTime * 3.0 + aSeed * 12.0) * 0.18 * life;
    vA = (1.0 - life) * (1.0 - abs(uv.x * 2.0 - 1.0));
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const SPRAY_FRAG = /* glsl */ `
  uniform float uOn;
  varying float vA;
  void main() {
    float a = vA * 0.55 * uOn;
    if (a < 0.03) discard;
    gl_FragColor = vec4(0.9, 0.95, 0.97, a);
  }
`;
const SPLASH_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    float pulse = 0.85 + 0.35 * sin(uTime * 6.0);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.xy * pulse, position.z, 1.0);
  }
`;
const SPLASH_FRAG = /* glsl */ `
  uniform float uOn;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = smoothstep(0.55, 0.72, r) * (1.0 - smoothstep(0.72, 0.95, r));
    float a = ring * 0.7 * uOn;
    if (a < 0.03) discard;
    gl_FragColor = vec4(0.88, 0.94, 0.96, a);
  }
`;

function shaderMat(vert: string, frag: string, extra: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial {
  ensureTex();
  return new THREE.ShaderMaterial({
    uniforms: { uTime: fx.time, uOn: flowU.on, uFoam: foamU, ...extra },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function ensureRapids(parent: THREE.Object3D, river: THREE.Mesh): void {
  if (rapidGroup) {
    if (rapidGroup.parent !== parent) parent.add(rapidGroup);
    return;
  }
  const pos = river.geometry.getAttribute('position');
  if (!pos || pos.count < 4) return;
  const dummy = new THREE.Object3D();
  const side = new THREE.Vector3();
  const hits: { slope: number; sheet: THREE.Matrix4; splash: THREE.Matrix4; at: THREE.Vector3; from: THREE.Vector3 }[] = [];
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
    const dy = y1 - y0;
    if (!isRapid(dy, run)) continue;
    const top = dy < 0 ? new THREE.Vector3(x0, y0, z0) : new THREE.Vector3(x1, y1, z1);
    const bot = dy < 0 ? new THREE.Vector3(x1, y1, z1) : new THREE.Vector3(x0, y0, z0);
    const mid = top.clone().add(bot).multiplyScalar(0.5);
    const w = Math.min(4.2, Math.hypot(pos.getX(a) - pos.getX(a + 1), pos.getZ(a) - pos.getZ(a + 1)) * 0.75);
    const len = Math.max(1.1, top.distanceTo(bot));
    dummy.position.copy(mid);
    dummy.up.set(0, 1, 0);
    dummy.lookAt(bot);
    dummy.rotateX(Math.PI / 2 - 0.65);
    dummy.scale.set(w, len, 1);
    dummy.updateMatrix();
    const sheet = dummy.matrix.clone();
    dummy.position.copy(bot);
    dummy.position.y += 0.06;
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(w * 1.35, w * 1.35, 1);
    dummy.updateMatrix();
    const splash = dummy.matrix.clone();
    side.set(-(bot.z - top.z), 0, bot.x - top.x);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    hits.push({
      slope: Math.abs(dy) / Math.max(0.05, run),
      sheet,
      splash,
      at: mid.clone(),
      from: mid.clone().add(side.multiplyScalar(7)).add(new THREE.Vector3(0, 2.4, 0)),
    });
  }
  hits.sort((a, b) => b.slope - a.slope);
  const kept = hits.slice(0, 6);
  rapidCount = kept.length;
  if (!kept.length) return;
  const best = kept[0]!;
  rapidLook = {
    from: [best.from.x, best.from.y, best.from.z],
    at: [best.at.x, best.at.y, best.at.z],
  };
  const group = new THREE.Group();
  group.name = 'tf-flow-rapids';
  const sheet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 6, 10), shaderMat(SHEET_VERT, SHEET_FRAG), kept.length);
  sheet.name = 'tf-flow-sheet';
  sheet.frustumCulled = false;
  sheet.renderOrder = 4;
  const sprayN = kept.length * 5;
  const sprayGeo = new THREE.PlaneGeometry(0.45, 1.35);
  const seeds = new Float32Array(sprayN);
  for (let i = 0; i < sprayN; i++) seeds[i] = (i % 5) / 5;
  sprayGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  const spray = new THREE.InstancedMesh(sprayGeo, shaderMat(SPRAY_VERT, SPRAY_FRAG), sprayN);
  spray.name = 'tf-flow-spray';
  spray.frustumCulled = false;
  spray.renderOrder = 5;
  const splash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shaderMat(SPLASH_VERT, SPLASH_FRAG), kept.length);
  splash.name = 'tf-flow-splash';
  splash.frustumCulled = false;
  splash.renderOrder = 4;
  for (let i = 0; i < kept.length; i++) {
    sheet.setMatrixAt(i, kept[i]!.sheet);
    splash.setMatrixAt(i, kept[i]!.splash);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      dummy.position.copy(kept[i]!.at);
      dummy.position.x += Math.cos(ang) * 0.35;
      dummy.position.y += 0.7 + (s % 3) * 0.35;
      dummy.position.z += Math.sin(ang) * 0.35;
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(0.8 + (s % 3) * 0.25);
      dummy.updateMatrix();
      spray.setMatrixAt(i * 5 + s, dummy.matrix);
    }
  }
  sheet.instanceMatrix.needsUpdate = true;
  spray.instanceMatrix.needsUpdate = true;
  splash.instanceMatrix.needsUpdate = true;
  group.add(sheet, spray, splash);
  parent.add(group);
  rapidGroup = group;
}

function resizeRT(rt: THREE.WebGLRenderTarget | null, w: number, h: number, depth = true): THREE.WebGLRenderTarget {
  if (rt && rt.width === w && rt.height === h) return rt;
  rt?.dispose();
  const next = new THREE.WebGLRenderTarget(w, h, {
    depthBuffer: depth,
    stencilBuffer: false,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
  });
  next.texture.generateMipmaps = false;
  next.texture.minFilter = THREE.LinearFilter;
  next.texture.magFilter = THREE.LinearFilter;
  return next;
}

function markReflectLayer(scene: THREE.Scene): void {
  const terrain = scene.getObjectByName('terrain');
  if (terrain) terrain.layers.enable(REFLECT_LAYER);
  // Impostors may appear after the first frame (GLB forest load) — re-tag each mirror.
  scene.traverse((o) => {
    if (o.name === 'tree-impostors') o.layers.enable(REFLECT_LAYER);
  });
}

function needMirror(cam: THREE.PerspectiveCamera): boolean {
  if (mirrorForced) {
    mirrorForced = false;
    return true;
  }
  const moved = cam.position.distanceTo(lastCam) >= MIRROR_MOVE_M;
  frameGate++;
  if (moved || frameGate % 2 === 0) return true;
  mirrorSkipped++;
  return false;
}

function pickPlaneY(lakeY: number, river: THREE.Mesh | undefined, cam: THREE.PerspectiveCamera): number {
  cam.getWorldDirection(tmpDir);
  ahead.copy(cam.position).addScaledVector(tmpDir, 16);
  const pos = river?.geometry.getAttribute('position');
  if (!pos) return lakeY;
  let best = Infinity;
  let y = lakeY;
  const step = Math.max(2, Math.floor(pos.count / 80));
  for (let i = 0; i < pos.count; i += step) {
    const dx = pos.getX(i) - ahead.x;
    const dz = pos.getZ(i) - ahead.z;
    const d = dx * dx + dz * dz;
    if (d < best && d < 22 * 22) {
      best = d;
      y = pos.getY(i);
    }
  }
  return y;
}

/** Virtual-camera math from three's Reflector (MIT), for one horizontal plane. */
function aimMirror(cam: THREE.PerspectiveCamera, planeY: number, out: THREE.PerspectiveCamera, tex: THREE.Matrix4): void {
  planeProxy.position.set(cam.position.x, planeY, cam.position.z);
  planeProxy.rotation.set(-Math.PI / 2, 0, 0);
  planeProxy.scale.set(1, 1, 1);
  planeProxy.updateMatrixWorld(true);
  mirrorPos.setFromMatrixPosition(planeProxy.matrixWorld);
  mirrorCamPos.setFromMatrixPosition(cam.matrixWorld);
  mirrorRot.extractRotation(planeProxy.matrixWorld);
  mirrorNormal.set(0, 0, 1).applyMatrix4(mirrorRot);
  mirrorView.subVectors(mirrorPos, mirrorCamPos);
  mirrorView.reflect(mirrorNormal).negate();
  mirrorView.add(mirrorPos);
  mirrorRot.extractRotation(cam.matrixWorld);
  mirrorLook.set(0, 0, -1).applyMatrix4(mirrorRot).add(mirrorCamPos);
  mirrorTarget.subVectors(mirrorPos, mirrorLook);
  mirrorTarget.reflect(mirrorNormal).negate();
  mirrorTarget.add(mirrorPos);
  out.position.copy(mirrorView);
  out.up.set(0, 1, 0).applyMatrix4(mirrorRot);
  out.up.reflect(mirrorNormal);
  out.lookAt(mirrorTarget);
  out.near = cam.near;
  out.far = cam.far;
  out.updateMatrixWorld();
  out.projectionMatrix.copy(cam.projectionMatrix);
  out.projectionMatrix.elements[8] *= -1;
  out.projectionMatrix.elements[12] *= -1;
  tex.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  tex.multiply(out.projectionMatrix);
  tex.multiply(out.matrixWorldInverse);
  mirrorPlane.setFromNormalAndCoplanarPoint(mirrorNormal, mirrorPos);
  mirrorPlane.applyMatrix4(out.matrixWorldInverse);
  mirrorClip.set(mirrorPlane.normal.x, mirrorPlane.normal.y, mirrorPlane.normal.z, mirrorPlane.constant);
  const p = out.projectionMatrix;
  mirrorQ.set(
    (Math.sign(mirrorClip.x) + p.elements[8]!) / p.elements[0]!,
    (Math.sign(mirrorClip.y) + p.elements[9]!) / p.elements[5]!,
    -1,
    (1 + p.elements[10]!) / p.elements[14]!,
  );
  mirrorClip.multiplyScalar(2 / mirrorClip.dot(mirrorQ));
  p.elements[2] = mirrorClip.x;
  p.elements[6] = mirrorClip.y;
  p.elements[10] = mirrorClip.z + 1;
  p.elements[14] = mirrorClip.w;
}

/** Previous main-frame colour → bed map (0 draws). Called before the next clear. */
function grabBed(renderer: THREE.WebGLRenderer): void {
  const buf = renderer.getDrawingBufferSize(viewSize.value);
  // Same size as the canvas so screen UVs line up (corner-copy would mis-map).
  bedRT = resizeRT(bedRT, buf.x, buf.y, false);
  try {
    renderer.copyFramebufferToTexture(bedRT.texture, blitOrigin);
    bedMap.value = bedRT.texture;
    bedBlit = 1;
  } catch {
    bedBlit = 0;
  }
}

function renderMirror(ctx: PhoneFlowCtx, lakeY: number, river: THREE.Mesh | undefined): void {
  const cam = ctx.camera;
  markReflectLayer(ctx.scene);
  const buf = ctx.renderer.getDrawingBufferSize(viewSize.value);
  const w = Math.max(96, Math.min(160, buf.x >> 2));
  const h = Math.max(48, Math.min(80, buf.y >> 2));
  reflectRT = resizeRT(reflectRT, w, h, true);
  if (!reflCam) reflCam = cam.clone();
  const planeY = pickPlaneY(lakeY, river, cam);
  reflY.value = planeY;
  reflCam.far = Math.min(cam.far, 180);
  reflCam.layers.set(REFLECT_LAYER);
  aimMirror(cam, planeY, reflCam, reflMatU.value);
  reflCam.layers.set(REFLECT_LAYER);

  const renderer = ctx.renderer;
  const prevTarget = renderer.getRenderTarget();
  const prevShadow = renderer.shadowMap.enabled;
  const prevTone = renderer.toneMapping;
  const prevSpace = renderer.outputColorSpace;
  const prevBefore = ctx.scene.onBeforeRender;
  const prevAfter = ctx.scene.onAfterRender;
  ctx.scene.onBeforeRender = () => {};
  ctx.scene.onAfterRender = () => {};
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  try {
    renderer.setRenderTarget(reflectRT);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    renderer.render(ctx.scene, reflCam);
    reflectDraws = renderer.info.render.calls;
    reflectTris = renderer.info.render.triangles;
    reflectPasses = 1;
  } finally {
    renderer.shadowMap.enabled = prevShadow;
    renderer.toneMapping = prevTone;
    renderer.outputColorSpace = prevSpace;
    renderer.setRenderTarget(prevTarget);
    ctx.scene.onBeforeRender = prevBefore;
    ctx.scene.onAfterRender = prevAfter;
  }
  reflectMap.value = reflectRT.texture;
  lastCam.copy(cam.position);
}

function renderAux(ctx: PhoneFlowCtx, lakeY: number, river: THREE.Mesh | undefined): void {
  const cam = ctx.camera;
  if (cam.position.y < lakeY + 0.4) {
    reflOn.value = 0;
    reflectDraws = 0;
    reflectTris = 0;
    reflectPasses = 0;
    bedBlit = 0;
    return;
  }
  // Previous canvas → bed (screen-space refraction). 0 draws / 0 tris.
  grabBed(ctx.renderer);
  if (needMirror(cam)) renderMirror(ctx, lakeY, river);
  // On a skip, keep the last mirror's draws/tris/passes for cost reporting.
  reflOn.value = 1;
}

export function installPhoneFlow(lakeGroup: THREE.Object3D, scene?: THREE.Object3D | null): void {
  const lakeMesh = lakeGroup.getObjectByName('water-surface') as THREE.Mesh | undefined;
  const lakeMat = lakeMesh?.material;
  if (lakeMat instanceof THREE.ShaderMaterial) patchLake(lakeMat);
  const root = scene ?? lakeGroup.parent ?? lakeGroup;
  const river = root.getObjectByName('world2-rivers') as THREE.Mesh | undefined;
  const riverMat = river?.material;
  if (riverMat instanceof THREE.ShaderMaterial) {
    patchRiver(riverMat, lakeMat instanceof THREE.ShaderMaterial ? lakeMat : undefined);
    if (river) {
      ensureRapids(river.parent ?? root, river);
      const pos = river.geometry.getAttribute('position');
      if (pos && pos.count > 8 && !riverLook) {
        const i = Math.floor(pos.count / 4) * 2;
        riverLook = {
          from: [pos.getX(i) + 11, pos.getY(i) + 3.2, pos.getZ(i) + 9],
          at: [pos.getX(i), pos.getY(i), pos.getZ(i)],
        };
      }
    }
  }
  const terrain = root.getObjectByName('terrain') as THREE.Mesh | undefined;
  const tmat = terrain?.material;
  if (tmat instanceof THREE.MeshStandardMaterial) hookShore(tmat);
}

export function syncPhoneFlow(
  lakeGroup: THREE.Object3D,
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  ctx?: PhoneFlowCtx,
): void {
  installPhoneFlow(lakeGroup, ctx?.scene);
  if (!frozen) {
    const on = force !== 'off' && phoneFlow(q, soft, search) > 0.5;
    flowU.on.value = on ? 1 : 0;
  }
  if (rapidGroup) rapidGroup.visible = flowU.on.value > 0.5 && rapidCount > 0 && !budgetRapidsOff;
  syncPhoneLandwet(q, soft, search, {
    scene: ctx?.scene ?? lakeGroup.parent ?? lakeGroup,
    lake: lakeGroup,
    cam: ctx?.camera.position ?? null,
    flowOn: flowU.on.value > 0.5,
  });
  const high = reflectTier(q) && !soft && flowU.on.value > 0.5 && !!ctx && !budgetMirrorOff;
  if (!high || !ctx) {
    reflOn.value = 0;
    reflectDraws = 0;
    reflectTris = 0;
    reflectPasses = 0;
    return;
  }
  const lakeMesh = lakeGroup.getObjectByName('water-surface') as THREE.Mesh | undefined;
  const terrain = ctx.scene.getObjectByName('terrain');
  const river = ctx.scene.getObjectByName('world2-rivers') as THREE.Mesh | undefined;
  if (!lakeMesh || !terrain) {
    reflOn.value = 0;
    return;
  }
  renderAux(ctx, lakeMesh.position.y, river);
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneFlow?: unknown }).__tfPhoneFlow = {
    read: () => ({
      on: flowU.on.value,
      patches,
      rapids: rapidCount,
      names: patchNames.slice(),
      riverLook,
      rapidLook,
      reflectOn: reflOn.value,
      reflectPasses,
      reflectDraws,
      reflectTris,
      bedBlit,
      mirrorSkipped,
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      flowU.on.value = mode === 'off' ? 0 : 1;
      if (mode === 'off') reflOn.value = 0;
      if (rapidGroup) rapidGroup.visible = flowU.on.value > 0.5 && rapidCount > 0;
    },
    forceMirror: () => {
      mirrorForced = true;
      lastCam.set(1e9, 1e9, 1e9);
    },
    freeze: () => {
      frozen = true;
    },
  };
}
