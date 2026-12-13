/**
 * GX-BB: one instanced batch of two-triangle habitat cards.
 *
 * MeshStandardMaterial, so the phone-light chunk (#1492) applies when that
 * prototype hook is installed, and a later film grade on the tone mapper
 * grades these cards with everything else. The program key is not a foliage
 * wind key, so sun-through-leaf (#1495) does not patch this shader a second
 * time; the card carries its own tip lobe aimed at the same sun.
 *
 * castShadow stays false. Shadow-keep only trims meshes that already cast,
 * and the W10 shadow pass does not grow.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { regionAt } from '@shared/world2-spawn.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { habitatPatch, type HabitatQuality, type HabitatRegion, type HabitatSample } from './gfx/habitat-art-data.mjs';
import { budgetPoints, plantTris } from './habitat-budget';
import { habitatPlantGeometry } from './gfx/habitat-plant-art';
import { roadsideCtx } from './world2/roadside-mesh';
import { renderAlbedoAtlas } from './impostors';
import {
  BB_CAP,
  BB_KINDS,
  billboardAtlasOptOut,
  billboardCards,
  billboardSoftware,
  billboardSunGain,
  billboardSunHeight,
  billboardsActive,
  billboardOptOut,
  habitatArtOn,
  replacedTris,
  type BillboardCard,
} from './habitat-billboard-model.ts';

const VERT_PRELUDE = /* glsl */ `
#define BB_COLS ${BB_KINDS.length.toFixed(1)}
attribute float aBbKind;
attribute float aBbVar;
uniform vec2 tfWindDir;
uniform float tfWindStr;
uniform float tfWindGust;
uniform float tfSway;
uniform float tfTime;
varying float vBbKind;
varying float vBbVar;
varying vec3 vBbWorld;
varying vec2 vBbUv;
`;

const VERT_BODY = /* glsl */ `
vec3 bbCenter = vec3(0.0);
float bbW = 1.0;
float bbH = 1.0;
#ifdef USE_INSTANCING
  bbCenter = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  bbW = length(instanceMatrix[0].xyz);
  bbH = length(instanceMatrix[1].xyz);
#endif
vec3 bbToCam = cameraPosition - bbCenter;
bbToCam.y = 0.0;
float bbLen = length(bbToCam);
vec3 bbFwd = bbLen < 1e-4 ? vec3(0.0, 0.0, 1.0) : bbToCam / bbLen;
vec3 bbRight = vec3(bbFwd.z, 0.0, -bbFwd.x);
vec3 bbWorld = bbCenter + bbRight * position.x * bbW + vec3(0.0, position.y * bbH, 0.0);
float bbTip = clamp(position.y, 0.0, 1.0);
float bbPh = dot(bbWorld.xz, tfWindDir) * 0.22 - tfTime * (1.1 + tfWindStr * 1.2);
float bbWave = sin(bbPh) * 0.65 + sin(bbPh * 2.1 + bbWorld.x * 0.07) * 0.35;
float bbAmp = tfWindStr * (0.45 + 0.8 * tfWindGust) * tfSway * pow(bbTip, 1.45) * 0.22;
bbWorld.xz += tfWindDir * bbWave * bbAmp;
vBbKind = aBbKind;
vBbVar = aBbVar;
vBbWorld = bbWorld;
vBbUv = uv;
#ifdef USE_MAP
  vMapUv = vec2((aBbKind + clamp(uv.x, 0.02, 0.98)) / BB_COLS, clamp(uv.y, 0.02, 0.98));
#endif
vec3 bbN = normalize(vec3(bbFwd.x * 0.35, 1.2, bbFwd.z * 0.35));
vNormal = normalize(mat3(viewMatrix) * bbN);
vec4 mvPosition = viewMatrix * vec4(bbWorld, 1.0);
gl_Position = projectionMatrix * mvPosition;
`;

const FRAG_PRELUDE = /* glsl */ `
uniform vec3 tfBbSun;
uniform float tfBbGain;
varying float vBbKind;
varying float vBbVar;
varying vec3 vBbWorld;
varying vec2 vBbUv;
float bbBlade(vec2 p, float cx, float halfW, float lean, float tip) {
  float alive = 1.0 - step(tip + 0.001, p.y);
  float yn = clamp(p.y / max(tip, 0.001), 0.0, 1.0);
  float x = p.x - 0.5 - cx - lean * yn * yn;
  float w = halfW * (1.0 - 0.62 * yn);
  return smoothstep(w, w * 0.3, abs(x)) * alive;
}
float bbDisc(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / max(r, vec2(0.001));
  return smoothstep(1.0, 0.7, dot(d, d));
}
float bbCover(vec2 uv, float kind) {
  vec2 p = uv;
  if (kind > 3.5 && kind < 4.5) {
    float trunk = smoothstep(0.05, 0.018, abs(p.x - 0.5)) * (1.0 - step(0.58, p.y));
    float a = trunk;
    a = max(a, bbDisc(p, vec2(0.50, 0.74), vec2(0.30, 0.24)));
    a = max(a, bbDisc(p, vec2(0.30, 0.62), vec2(0.18, 0.16)));
    a = max(a, bbDisc(p, vec2(0.70, 0.60), vec2(0.17, 0.15)));
    a = max(a, bbDisc(p, vec2(0.48, 0.88), vec2(0.15, 0.11)));
    return a;
  }
  if (kind > 4.5 && kind < 5.5) {
    float log = smoothstep(0.07, 0.02, abs(p.y - 0.2 - (p.x - 0.5) * 0.12));
    log *= step(0.1, p.x) * step(p.x, 0.92);
    float a = log;
    a = max(a, bbBlade(p, 0.06, 0.03, 0.18, 0.5));
    a = max(a, bbBlade(p, -0.14, 0.025, -0.12, 0.38));
    return a;
  }
  if (kind > 6.5 && kind < 7.5) {
    float a = bbBlade(p, -0.12, 0.032, 0.04, 0.96);
    a = max(a, bbBlade(p, 0.1, 0.028, -0.05, 0.9));
    a = max(a, bbBlade(p, 0.0, 0.024, 0.02, 1.0));
    a = max(a, bbDisc(p, vec2(0.5, 0.86), vec2(0.05, 0.09)));
    return a;
  }
  if (kind > 7.5 && kind < 8.5) {
    float a = bbBlade(p, -0.16, 0.028, 0.12, 1.0);
    a = max(a, bbBlade(p, -0.02, 0.024, 0.02, 0.92));
    a = max(a, bbBlade(p, 0.12, 0.026, -0.1, 0.96));
    a = max(a, bbBlade(p, 0.2, 0.02, -0.02, 0.7));
    return a;
  }
  if (kind > 1.5 && kind < 2.5) {
    float a = bbBlade(p, -0.24, 0.07, 0.2, 0.72);
    a = max(a, bbBlade(p, -0.08, 0.08, 0.04, 0.88));
    a = max(a, bbBlade(p, 0.08, 0.08, -0.04, 0.88));
    a = max(a, bbBlade(p, 0.24, 0.07, -0.2, 0.72));
    return a;
  }
  if (kind > 2.5 && kind < 3.5) {
    float a = bbBlade(p, -0.18, 0.055, 0.22, 0.78);
    a = max(a, bbBlade(p, 0.0, 0.065, 0.0, 0.92));
    a = max(a, bbBlade(p, 0.18, 0.055, -0.22, 0.74));
    return a;
  }
  if (kind > 8.5 && kind < 9.5) {
    float a = bbDisc(p, vec2(0.5, 0.48), vec2(0.42, 0.4));
    a = max(a, bbDisc(p, vec2(0.28, 0.4), vec2(0.26, 0.28)));
    a = max(a, bbDisc(p, vec2(0.72, 0.42), vec2(0.24, 0.26)));
    return a;
  }
  if (kind > 10.5) return bbDisc(p, vec2(0.5, 0.42), vec2(0.46, 0.4));
  float a = bbBlade(p, -0.2, 0.065, 0.1, 0.92);
  a = max(a, bbBlade(p, -0.05, 0.075, -0.02, 1.0));
  a = max(a, bbBlade(p, 0.1, 0.07, 0.05, 0.86));
  a = max(a, bbBlade(p, 0.22, 0.055, -0.12, 0.74));
  a = max(a, bbBlade(p, 0.0, 0.045, 0.14, 0.6));
  return a;
}
`;

const FRAG_BODY = /* glsl */ `
{
  float bbA = bbCover(vBbUv, vBbKind);
  if (bbA < 0.5) discard;
  diffuseColor.rgb *= vec3(1.25, 1.4, 0.95);
  if (vBbKind > 0.5 && vBbKind < 1.5 && vBbUv.y > 0.7) {
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.8, 0.42), smoothstep(0.7, 0.94, vBbUv.y));
  }
  if (vBbKind > 6.5 && vBbKind < 7.5 && vBbUv.y > 0.76) {
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.26, 0.14), smoothstep(0.76, 0.92, vBbUv.y));
  }
  vec3 bbToSun = normalize(tfBbSun);
  vec3 bbView = normalize(cameraPosition - vBbWorld);
  float bbAlign = max(0.0, dot(bbView, bbToSun));
  float bbLobe = pow(bbAlign, 1.7);
  float bbTip = smoothstep(0.22, 0.88, vBbUv.y);
  diffuseColor.rgb += diffuseColor.rgb * vec3(0.85, 1.0, 0.46) * bbLobe * bbTip * tfBbGain;
}
`;

const WORLD_FIX = /* glsl */ `
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
  worldPosition = vec4(vBbWorld, 1.0);
#endif
`;

export interface BillboardStats {
  active: boolean;
  instances: number;
  triangles: number;
  calls: number;
  /** Triangles the trimmed meshes would have added. The batch replaces them. */
  replaced: number;
  kept: number;
  /** 1 when the cards show the baked real meshes. */
  atlas: number;
  /** Opaque texels in the bake. 0 means the photograph failed. */
  opaque: number;
}

const stats: BillboardStats = { active: false, instances: 0, triangles: 0, calls: 0, replaced: 0, kept: 0, atlas: 0, opaque: 0 };
const U = {
  sun: { value: new THREE.Vector3(0.4, 0.8, 0.2) },
  gain: { value: 0 },
};
const sunDir = new THREE.Vector3();
const dummy = new THREE.Object3D();
const color = new THREE.Color();

let mesh: THREE.InstancedMesh | null = null;
let procedural: THREE.Material | null = null;
let atlasMat: THREE.MeshStandardMaterial | null = null;
let atlasTex: THREE.DataTexture | null = null;
let kindSize: { w: number; h: number }[] = [];
let lastCards: BillboardCard[] = [];
let kindAttr: THREE.InstancedBufferAttribute | null = null;
let varAttr: THREE.InstancedBufferAttribute | null = null;
let force: 'auto' | 'off' = 'auto';
let atlasMode: 'auto' | 'off' = 'auto';
let glName: string | null = null;
let cx = 1e9;
let cz = 1e9;
let builtQ = '';

function quadGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  // Soil contact stays a little darker; the tip is the colour that reads at 8–18 m.
  const c = [0.78, 0.86, 0.58, 0.78, 0.86, 0.58, 1.2, 1.32, 0.86, 1.2, 1.32, 0.86];
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  kindAttr = new THREE.InstancedBufferAttribute(new Float32Array(BB_CAP), 1);
  varAttr = new THREE.InstancedBufferAttribute(new Float32Array(BB_CAP), 1);
  kindAttr.setUsage(THREE.DynamicDrawUsage);
  varAttr.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aBbKind', kindAttr);
  g.setAttribute('aBbVar', varAttr);
  g.computeBoundingSphere();
  return g;
}

function wantAtlas(search: string): boolean {
  return atlasMode !== 'off' && !billboardAtlasOptOut(search) && !!atlasTex;
}

/** Photograph the 12 real plants once, the way far trees are photographed. A second context is dropped before we return. */
function bakeAtlas(): void {
  if (atlasTex) return;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, stencil: false });
  try {
    const geos = BB_KINDS.map((k) => habitatPlantGeometry(k));
    renderer.setPixelRatio(1);
    renderer.setSize(BB_KINDS.length * 128, 192, false);
    const baked = renderAlbedoAtlas(renderer, geos);
    for (const g of geos) g.dispose();
    let opaque = 0;
    for (let i = 3; i < baked.pixels.length; i += 4) if (baked.pixels[i]! > 40) opaque++;
    const tex = new THREE.DataTexture(baked.pixels, baked.width, baked.height, THREE.RGBAFormat);
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    atlasTex = tex;
    kindSize = baked.size;
    stats.opaque = opaque;
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

function atlasMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: atlasTex,
    roughness: 0.92,
    metalness: 0,
    side: THREE.DoubleSide,
    alphaTest: 0.35,
  });
  mat.customProgramCacheKey = () => 'tf-hab-bb-atlas-v1';
  mat.onBeforeCompile = (shader) => {
    THREE.Material.prototype.onBeforeCompile.call(mat, shader, undefined as never);
    shader.uniforms.tfWindDir = windU.dir;
    shader.uniforms.tfWindStr = windU.str;
    shader.uniforms.tfWindGust = windU.gust;
    shader.uniforms.tfSway = windU.sway;
    shader.uniforms.tfTime = fx.time;
    shader.uniforms.tfBbSun = U.sun;
    shader.uniforms.tfBbGain = U.gain;
    shader.vertexShader = VERT_PRELUDE + shader.vertexShader.replace('#include <project_vertex>', VERT_BODY);
  };
  mat.needsUpdate = true;
  return mat;
}

function cardMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'tf-hab-bb-v1';
  mat.onBeforeCompile = (shader) => {
    // Height fog, and phone-light when its prototype hook is installed.
    THREE.Material.prototype.onBeforeCompile.call(mat, shader, undefined as never);
    shader.uniforms.tfWindDir = windU.dir;
    shader.uniforms.tfWindStr = windU.str;
    shader.uniforms.tfWindGust = windU.gust;
    shader.uniforms.tfSway = windU.sway;
    shader.uniforms.tfTime = fx.time;
    shader.uniforms.tfBbSun = U.sun;
    shader.uniforms.tfBbGain = U.gain;
    shader.vertexShader = VERT_PRELUDE + shader.vertexShader.replace('#include <project_vertex>', VERT_BODY);
    shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${WORLD_FIX}`);
    shader.fragmentShader = FRAG_PRELUDE + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>\n${FRAG_BODY}`,
    );
  };
  mat.needsUpdate = true;
  return mat;
}

function ensure(scene: THREE.Object3D): THREE.InstancedMesh {
  if (mesh) return mesh;
  procedural = cardMaterial();
  const m = new THREE.InstancedMesh(quadGeometry(), procedural, BB_CAP);
  m.name = 'habitat-billboards';
  m.count = 0;
  m.visible = false;
  m.castShadow = false;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.raycast = () => {};
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(m);
  mesh = m;
  return m;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfBb?: unknown }).__tfBb = {
    read: () => ({ ...stats, gain: U.gain.value }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      // Immediate, so a same-frame A/B (sceneInfo) does not wait for the next tick.
      if (!mesh) return;
      if (mode === 'off') {
        mesh.visible = false;
        stats.active = false;
      } else {
        mesh.visible = stats.instances > 0;
        stats.active = stats.instances > 0;
        builtQ = '';
      }
    },
    atlas: (mode: 'auto' | 'off') => {
      atlasMode = mode;
      if (mesh && lastCards.length) paint(lastCards, wantAtlas(''));
    },
  };
}

function paint(cards: readonly BillboardCard[], useAtlas: boolean): void {
  if (!mesh || !kindAttr || !varAttr) return;
  lastCards = cards as BillboardCard[];
  if (useAtlas && atlasTex) {
    if (!atlasMat) atlasMat = atlasMaterial();
    mesh.material = atlasMat;
    stats.atlas = 1;
  } else if (procedural) {
    mesh.material = procedural;
    stats.atlas = 0;
  }
  const n = Math.min(cards.length, BB_CAP);
  for (let i = 0; i < n; i++) {
    const c = cards[i]!;
    const baked = useAtlas ? kindSize[c.kindId] : undefined;
    const w = baked ? baked.w * c.scale : c.width;
    const h = baked ? baked.h * c.scale : c.height;
    dummy.position.set(c.x, c.y + 0.02, c.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w, h, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHex(useAtlas ? 0xffffff : c.hex);
    mesh.setColorAt(i, color);
    kindAttr.setX(i, c.kindId);
    varAttr.setX(i, c.variant);
  }
  mesh.count = n;
  mesh.visible = n > 0;
  mesh.castShadow = false;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  kindAttr.needsUpdate = true;
  varAttr.needsUpdate = true;
  stats.instances = n;
  stats.triangles = n * 2;
  stats.calls = n > 0 ? 1 : 0;
}

function rendererName(parent: HTMLElement): string {
  if (glName !== null) return glName;
  const canvas = parent.querySelector('canvas');
  const gl = (canvas?.getContext('webgl2') ?? canvas?.getContext('webgl')) as WebGLRenderingContext | null;
  glName = gl ? String(gl.getParameter(gl.RENDERER) || '') : '';
  return glName;
}

function findSun(scene: THREE.Object3D): THREE.Vector3 {
  let sun: THREE.DirectionalLight | undefined;
  for (const o of scene.children) {
    const light = o as THREE.DirectionalLight;
    if (light.isDirectionalLight && light.castShadow) {
      sun = light;
      break;
    }
  }
  if (sun) sunDir.copy(sun.position).sub(sun.target.position);
  if (sunDir.lengthSq() < 1e-8) sunDir.set(0.35, 0.85, 0.25);
  else sunDir.normalize();
  return sunDir;
}

export interface BillboardCtx {
  scene: THREE.Object3D;
  parent: HTMLElement;
  game: {
    state: {
      quality: string;
      batterySaver?: boolean;
      seed?: number;
      timeOfDay: number;
      weather: string;
      worldV?: 1 | 2;
      mapId?: string;
      lake?: { y: number };
      player: { position: { x: number; z: number } };
    };
    heightAt(x: number, z: number): number;
    waterLevel: number;
  };
}

/** One call per frame from wire.ts. The patch rebuilds when the hero moves 24 m, same as the meshes. */
export function syncHabitatBillboards(ctx: BillboardCtx, search: string): void {
  const st = ctx.game.state;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const soft = billboardSoftware(search, rendererName(ctx.parent), ua);
  const enabled = force !== 'off' && !billboardOptOut(search) && habitatArtOn(search);
  const active = billboardsActive(st.quality, { soft, saver: !!st.batterySaver, enabled });
  U.sun.value.copy(findSun(ctx.scene));
  U.gain.value = billboardSunGain(st.quality, billboardSunHeight(st.timeOfDay), active);
  if (!active) {
    if (mesh) {
      mesh.visible = false;
      mesh.count = 0;
    }
    stats.active = false;
    stats.instances = 0;
    stats.triangles = 0;
    stats.calls = 0;
    stats.replaced = 0;
    stats.atlas = 0;
    builtQ = '';
    return;
  }
  const p = st.player.position;
  if (builtQ === st.quality && Math.hypot(p.x - cx, p.z - cz) < 24 && mesh) {
    stats.active = true;
    mesh.visible = stats.instances > 0;
    return;
  }
  cx = p.x;
  cz = p.z;
  builtQ = st.quality;
  const game = ctx.game as unknown as Game;
  const waterCtx = roadsideCtx(game);
  const waterY = waterCtx?.waterLevel ?? st.lake?.y ?? ctx.game.waterLevel;
  const sample = (x: number, z: number): HabitatSample => {
    const y = ctx.game.heightAt(x, z);
    const slope = Math.hypot(ctx.game.heightAt(x + 1.5, z) - y, ctx.game.heightAt(x, z + 1.5) - y) / 1.5;
    return { y, waterY, slope, blocked: false };
  };
  const r = regionAt(p.x, p.z);
  const region: HabitatRegion = r === 'wild' ? 'meadow' : r;
  const quality = (st.quality === 'medium' || st.quality === 'high' || st.quality === 'ultra' ? st.quality : 'medium') as HabitatQuality;
  const all = habitatPatch({ seed: st.seed ?? 1, cx: p.x, cz: p.z, region, quality, sample });
  const keptPts = budgetPoints(all, quality, habitatPlantGeometry);
  const cards = billboardCards(all, keptPts.length);
  ensure(ctx.scene);
  const atlasOn = atlasMode !== 'off' && !billboardAtlasOptOut(typeof location !== 'undefined' ? location.search : '');
  if (atlasOn && !atlasTex) {
    try { bakeAtlas(); } catch (e) { console.warn('habitat atlas', String(e)); }
  }
  paint(cards, atlasOn && !!atlasTex);
  stats.active = true;
  stats.kept = keptPts.length;
  stats.replaced = replacedTris(cards, (k) => plantTris(k, habitatPlantGeometry));
}

export function disposeHabitatBillboards(): void {
  if (!mesh) return;
  mesh.removeFromParent();
  mesh.geometry.dispose();
  procedural?.dispose();
  atlasMat?.dispose();
  atlasTex?.dispose();
  mesh.dispose();
  mesh = null;
  procedural = null;
  atlasMat = null;
  atlasTex = null;
  kindSize = [];
  lastCards = [];
  kindAttr = null;
  varAttr = null;
  builtQ = '';
  stats.active = false;
  stats.instances = 0;
  stats.triangles = 0;
  stats.calls = 0;
}
