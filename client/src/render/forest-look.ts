/**
 * GX-FOREST: bark atlas, alpha leaf clusters, and the forest-floor dress.
 *
 * One MeshStandardMaterial, wind height 7, so the cache key stays `tfwind-f-7-…`.
 * GX-LEAF (#1493, #1495) is not on this branch. Sun-through-leaf for these cards
 * lives here, on this one material, and ?forestfx=0 sets the gain to 0.
 * Far trees stay on the existing impostor atlas (ForestLOD). Low, battery saver,
 * software GL, and `?forest=0` never build this mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { regionAt } from '@shared/world2-spawn.ts';
import { applyWind, windU } from './wind.ts';
import { loadTexture } from '../assets/loader.ts';
import {
  BARK_SIDES,
  atlasUv,
  cardUv,
  dressPlan,
  mossUv,
  forestLookWanted,
  forestOptOut,
  forestSoftware,
  instanceTint,
  kindFromUrl,
  positionSalt,
  recipeFor,
} from './forest-look-model.ts';
import type { Card, DressItem, DressTree, LookKind, Seg, TreeRecipe } from './forest-look-model.ts';
import { forestFxOptOut, forestWind, forestXmit, undergrowthPlan, type UnderItem } from './forest-fx-model.ts';

const ATLAS = 1024;
const ATLAS_H = 512;

function paintAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ATLAS;
  c.height = ATLAS_H;
  const g = c.getContext('2d');
  if (!g) return c;
  g.clearRect(0, 0, ATLAS, ATLAS_H);

  // Bark cell: vertical plates, a few lenticel dashes. Vertex colour tints birch white and pine dark.
  const bw = Math.floor(ATLAS * 0.34);
  g.fillStyle = '#c4b29a';
  g.fillRect(0, 0, bw, ATLAS_H);
  for (let x = 4; x < bw; x += 7) {
    g.strokeStyle = x % 14 === 4 ? 'rgba(70,48,32,0.55)' : 'rgba(90,64,44,0.28)';
    g.lineWidth = x % 14 === 4 ? 2.2 : 1.1;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 3, 40, x - 2, 90, x + 1, ATLAS_H);
    g.stroke();
  }
  g.strokeStyle = 'rgba(40,28,18,0.65)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    const y = 12 + ((i * 47) % (ATLAS_H - 20));
    const x = 8 + ((i * 29) % (bw - 30));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 10 + (i % 5) * 3, y + (i % 2 === 0 ? 1 : -1));
    g.stroke();
  }

  // Broad leaves: a lumpy cluster, transparent corners, holes between leaves.
  paintLeafCluster(g, bw, 0, Math.floor(ATLAS * 0.33), ATLAS_H);
  // Needle fan in the top of the right cell (v 0.5–1 with flipY).
  paintNeedles(g, Math.floor(ATLAS * 0.67), 0, ATLAS - Math.floor(ATLAS * 0.67), ATLAS_H / 2);
  // Palm frond in the bottom of the right cell.
  paintFrond(g, Math.floor(ATLAS * 0.67), ATLAS_H / 2, ATLAS - Math.floor(ATLAS * 0.67), ATLAS_H / 2);
  return c;
}

function paintLeafCluster(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.46;
  const cols = ['#6eae4e', '#4f9238', '#8cc45e', '#3d7a30', '#a0d070', '#5aa044'];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399963;
    const rad = 28 + (i % 4) * 22;
    g.save();
    g.translate(cx + Math.cos(a) * rad * 0.55, cy + Math.sin(a) * rad * 0.42);
    g.rotate(a);
    g.fillStyle = cols[i % cols.length]!;
    g.beginPath();
    g.ellipse(0, 0, 26 + (i % 3) * 8, 14 + (i % 2) * 5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function paintNeedles(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.28;
  g.save();
  g.translate(cx, cy);
  for (let i = 0; i < 16; i++) {
    const a = -2.45 + (i / 15) * 2.2;
    const len = h * (0.42 + (i % 3) * 0.1);
    const wide = 0.11 + (i % 2) * 0.04;
    g.fillStyle = i % 3 === 0 ? '#3d8a38' : i % 3 === 1 ? '#62aa48' : '#2f7030';
    g.beginPath();
    g.moveTo(0, 4);
    g.lineTo(Math.cos(a - wide) * len * 0.92, Math.sin(a - wide) * len);
    g.lineTo(Math.cos(a + wide) * len, Math.sin(a + wide) * len);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function paintFrond(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const cx = x + w * 0.12;
  const cy = y + h * 0.5;
  g.save();
  g.translate(cx, cy);
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = -1.05 + (i / 8) * 2.1;
    g.strokeStyle = i % 2 === 0 ? '#3a8a40' : '#5aaa4c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(Math.cos(a) * w * 0.35, Math.sin(a) * h * 0.15, Math.cos(a) * w * 0.82, Math.sin(a) * h * 0.42);
    g.stroke();
  }
  g.restore();
}

let mapTex: THREE.Texture | null = null;
let norTex: THREE.Texture | null = null;
let lookMat: THREE.MeshStandardMaterial | null = null;
const fxU = {
  on: { value: 0 },
  rain: { value: 0 },
  xmit: { value: 0 },
  sun: { value: new THREE.Vector3(0, 1, 0) },
};
let atlasPromise: Promise<void> | null = null;

/** Photo atlas (PNG in dev, KTX2 after the client asset build). Must finish before the forest is meshed. */
export function whenForestAtlas(): Promise<void> {
  if (atlasPromise) return atlasPromise;
  atlasPromise = (async () => {
    try {
      const [map, nor] = await Promise.all([
        loadTexture('./assets/textures/forest-atlas.png'),
        loadTexture('./assets/textures/forest-atlas_nor.png', { normal: true, color: false }),
      ]);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
      map.anisotropy = 4;
      nor.colorSpace = THREE.NoColorSpace;
      nor.wrapS = nor.wrapT = THREE.ClampToEdgeWrapping;
      mapTex = map;
      norTex = nor;
    } catch (e) {
      console.warn('forest atlas', e);
      const tex = new THREE.CanvasTexture(paintAtlas());
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      mapTex = tex;
    }
  })();
  return atlasPromise;
}

/** Shared by every species and by the dress. Wind key prefix `tfwind-f-7-` is what GX-LEAF matches. */
export function forestMaterial(): THREE.MeshStandardMaterial {
  if (lookMat) return lookMat;
  const mat = new THREE.MeshStandardMaterial({
    map: mapTex ?? undefined,
    normalMap: norTex ?? undefined,
    normalScale: new THREE.Vector2(0.85, 0.85),
    alphaTest: 0.42,
    roughness: 0.82,
    metalness: 0,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  mat.userData.forestLook = true;
  applyWind(mat, { height: 7, amp: 0.62 });
  const prev = mat.onBeforeCompile;
  const windKey = mat.customProgramCacheKey?.() ?? 'tfwind-f-7-0.62';
  mat.customProgramCacheKey = () => `${windKey}|forest-look|fx`;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    if (shader.fragmentShader.includes('tfForestAge')) return;
    shader.uniforms.tfForestFx = fxU.on;
    shader.uniforms.tfForestRain = fxU.rain;
    shader.uniforms.tfForestXmit = fxU.xmit;
    shader.uniforms.tfForestSun = fxU.sun;
    shader.vertexShader = 'uniform float tfForestFx;\nuniform float tfForestRain;\n' + shader.vertexShader;
    shader.fragmentShader = 'uniform float tfForestFx;\nuniform float tfForestXmit;\nuniform vec3 tfForestSun;\n' + shader.fragmentShader;
    shader.vertexShader = shader.vertexShader.replace(
      'mvPosition.xyz += tfWindOffset(mvPosition.xyz, vTfH);',
      `mvPosition.xyz += tfWindOffset(mvPosition.xyz, vTfH);
      {
        // Trunk and branches bend with the wind. Leaves, farther from the trunk axis, shiver.
        // Rain weighs the sway down and speeds the shiver. tfForestFx is 0 on ?forestfx=0.
        float tfRad = length(position.xz);
        float tfLeaf = smoothstep(0.12, 0.45, tfRad) * smoothstep(0.25, 0.65, vTfH);
        float tfBend = pow(clamp(vTfH, 0.0, 1.3), 1.85);
        float tfGust = tfWindStr * (0.6 + tfWindGust);
        // One angle per tree and per height band, so a leaf card rotates whole instead of shearing into sparkles.
        float tfPh = tfTime * (1.15 + tfWindStr * 0.8) + vTfI.x * 0.13 + floor(position.y * 2.0) * 0.4;
        float tfAng = sin(tfPh) * tfBend * tfGust * (1.0 - 0.28 * tfForestRain) * 0.11;
        float tfC = cos(tfAng);
        float tfS = sin(tfAng);
        vec3 tfArm = vec3(position.x, 0.0, position.z);
        vec3 tfSpun = vec3(tfArm.x * tfC - tfArm.z * tfS, 0.0, tfArm.x * tfS + tfArm.z * tfC);
        float tfLeafPh = tfPh * 2.7 + floor(tfRad * 0.8);
        float tfLeafAng = sin(tfLeafPh) * tfLeaf * (0.16 + 0.34 * tfGust) * (1.0 + 0.85 * tfForestRain);
        float tfLc = cos(tfLeafAng);
        float tfLs = sin(tfLeafAng);
        vec3 tfLeafSpun = vec3(tfSpun.x * tfLc - tfSpun.z * tfLs, 0.0, tfSpun.x * tfLs + tfSpun.z * tfLc);
        vec3 tfDelta = (tfLeafSpun - tfArm);
        #ifdef USE_INSTANCING
          tfDelta = mat3(instanceMatrix) * tfDelta;
        #endif
        mvPosition.xyz += tfDelta * tfForestFx * tfSway;
      }`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float tfForestSalt = fract(sin(dot(vTfI, vec2(127.1, 311.7))) * 43758.5453);
        float tfForestAge = mix(1.06, 0.9, smoothstep(0.2, 0.85, tfForestSalt));
        diffuseColor.rgb *= tfForestAge;
        float tfHue = fract(sin(dot(vTfWorld.xz, vec2(19.1, 73.7))) * 43758.5453);
        vec3 tfVar = mix(vec3(0.84, 0.97, 0.76), vec3(1.1, 1.06, 0.8), tfHue);
        diffuseColor.rgb *= mix(vec3(1.0), tfVar, tfForestFx);
      }`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        float tfGreen = smoothstep(0.04, 0.2, diffuseColor.g - diffuseColor.r);
        vec3 tfToSun = normalize(vTfWorld - cameraPosition);
        float tfAlign = max(0.0, dot(tfToSun, normalize(tfForestSun)));
        float tfBack = pow(tfAlign, 4.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.55, 1.2, 0.38) * tfBack * tfGreen * tfForestXmit * smoothstep(0.45, 0.9, vTfH);
      }`,
    );
  };
  lookMat = mat;
  return mat;
}

function pushVert(
  P: number[], N: number[], U: number[], C: number[], T: number[],
  x: number, y: number, z: number, nx: number, ny: number, nz: number,
  u: number, v: number, tx: number, ty: number, tz: number, col: THREE.Color, shade: number,
): void {
  P.push(x, y, z);
  N.push(nx, ny, nz);
  U.push(u, v);
  T.push(tx, ty, tz, 1);
  C.push(col.r * shade, col.g * shade, col.b * shade);
}

function pushSeg(P: number[], N: number[], U: number[], C: number[], T: number[], seg: Seg): void {
  const dx = seg.bx - seg.ax;
  const dy = seg.by - seg.ay;
  const dz = seg.bz - seg.az;
  const len = Math.hypot(dx, dy, dz) || 0.001;
  const dir = { x: dx / len, y: dy / len, z: dz / len };
  let hx = 0, hy = 1, hz = 0;
  if (Math.abs(dir.y) > 0.92) { hx = 1; hy = 0; hz = 0; }
  let sx = dir.y * hz - dir.z * hy;
  let sy = dir.z * hx - dir.x * hz;
  let sz = dir.x * hy - dir.y * hx;
  const sl = Math.hypot(sx, sy, sz) || 1;
  sx /= sl; sy /= sl; sz /= sl;
  const ux = sy * dir.z - sz * dir.y;
  const uy = sz * dir.x - sx * dir.z;
  const uz = sx * dir.y - sy * dir.x;
  const [u0, v0, u1, v1] = atlasUv(0);
  const col = new THREE.Color(seg.bark);
  const ring = (ang: number, r: number, ox: number, oy: number, oz: number) => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    return {
      x: ox + (sx * c + ux * s) * r,
      y: oy + (sy * c + uy * s) * r,
      z: oz + (sz * c + uz * s) * r,
      nx: sx * c + ux * s,
      ny: sy * c + uy * s,
      nz: sz * c + uz * s,
      tx: -sx * s + ux * c,
      ty: -sy * s + uy * c,
      tz: -sz * s + uz * c,
    };
  };
  for (let i = 0; i < BARK_SIDES; i++) {
    const a0 = (i / BARK_SIDES) * Math.PI * 2;
    const a1 = ((i + 1) / BARK_SIDES) * Math.PI * 2;
    const p0 = ring(a0, seg.r0, seg.ax, seg.ay, seg.az);
    const p1 = ring(a1, seg.r0, seg.ax, seg.ay, seg.az);
    const p2 = ring(a1, seg.r1, seg.bx, seg.by, seg.bz);
    const p3 = ring(a0, seg.r1, seg.bx, seg.by, seg.bz);
    const uu0 = u0 + (u1 - u0) * (i / BARK_SIDES);
    const uu1 = u0 + (u1 - u0) * ((i + 1) / BARK_SIDES);
    const vv1 = v0 + (v1 - v0) * Math.min(1, len / 1.5);
    const shade = (ang: number) => 0.92 + 0.08 * Math.sin(ang * 3 + seg.ay) ** 2;
    const tri = (a: typeof p0, b: typeof p0, c: typeof p0, ua: number, va: number, ub: number, vb: number, uc: number, vc: number, sa: number, sb: number, sc: number) => {
      pushVert(P, N, U, C, T, a.x, a.y, a.z, a.nx, a.ny, a.nz, ua, va, a.tx, a.ty, a.tz, col, sa);
      pushVert(P, N, U, C, T, b.x, b.y, b.z, b.nx, b.ny, b.nz, ub, vb, b.tx, b.ty, b.tz, col, sb);
      pushVert(P, N, U, C, T, c.x, c.y, c.z, c.nx, c.ny, c.nz, uc, vc, c.tx, c.ty, c.tz, col, sc);
    };
    tri(p0, p1, p2, uu0, v0, uu1, v0, uu1, vv1, shade(a0), shade(a1), shade(a1));
    tri(p0, p2, p3, uu0, v0, uu1, vv1, uu0, vv1, shade(a0), shade(a1), shade(a0));
  }
}

function pushCard(P: number[], N: number[], U: number[], C: number[], T: number[], card: Card): void {
  const [u0, v0, u1, v1] = cardUv(card.leaf, card.slot);
  const col = new THREE.Color(card.rgb);
  const hw = card.w * 0.5;
  const hh = card.h * 0.5;
  const cy = Math.cos(card.yaw);
  const sy = Math.sin(card.yaw);
  const cp = Math.cos(card.pitch);
  const sp = Math.sin(card.pitch);
  const rx = cy;
  const ry = 0;
  const rz = sy;
  const fx = -sy;
  const fz = cy;
  const ux = fx * sp;
  const uy = cp;
  const uz = fz * sp;
  const nx = ry * uz - rz * uy;
  const ny = rz * ux - rx * uz;
  const nz = rx * uy - ry * ux;
  const corners: [number, number, number, number][] = [
    [-hw, -hh, u0, v0],
    [hw, -hh, u1, v0],
    [hw, hh, u1, v1],
    [-hw, hh, u0, v1],
  ];
  const verts = corners.map(([lx, ly, u, v]) => ({
    x: card.x + rx * lx + ux * ly,
    y: card.y + ry * lx + uy * ly,
    z: card.z + rz * lx + uz * ly,
    u, v,
    shade: ly < 0 ? 0.8 : 1,
  }));
  const tri = (a: number, b: number, c: number) => {
    for (const i of [a, b, c]) {
      const v = verts[i]!;
      pushVert(P, N, U, C, T, v.x, v.y, v.z, nx, ny, nz, v.u, v.v, rx, ry, rz, col, v.shade);
    }
  };
  tri(0, 1, 2);
  tri(0, 2, 3);
}

export function buildRecipeGeometry(recipe: TreeRecipe): THREE.BufferGeometry {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const C: number[] = [];
  const T: number[] = [];
  for (const seg of recipe.segs) pushSeg(P, N, U, C, T, seg);
  for (const card of recipe.cards) pushCard(P, N, U, C, T, card);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.userData.lookKind = recipe.kind;
  geo.computeBoundingSphere();
  return geo;
}

/** Drop-in for artTreeParts. Scaled to the GLB it replaces so instance scales stay put. Null = not a tree. */
export function lookTreeParts(
  url: string,
  glb: { geo: THREE.BufferGeometry; mat: THREE.Material }[],
  seed: number,
): { geo: THREE.BufferGeometry; mat: THREE.Material }[] | null {
  const kind = kindFromUrl(url);
  if (!kind || !glb.length) return null;
  const recipe = recipeFor(kind, seed, 'mature');
  const geo = buildRecipeGeometry(recipe);
  glb[0]!.geo.computeBoundingBox();
  const gh = Math.max(0.5, glb[0]!.geo.boundingBox?.max.y ?? recipe.height);
  const f = gh / Math.max(0.5, recipe.height);
  geo.scale(f, f, f);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return [{ geo, mat: forestMaterial() }];
}

export function forestLookActive(): boolean {
  if (typeof location === 'undefined') return false;
  if (forestOptOut(location.search)) return false;
  const st = (globalThis as unknown as { __tf?: { state?: { quality?: string; batterySaver?: boolean } } }).__tf?.state;
  const q = st?.quality ?? 'high';
  let renderer = '';
  let ua = '';
  try {
    ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const canvas = typeof document !== 'undefined' ? document.querySelector('canvas') : null;
    const gl = (canvas?.getContext('webgl2') ?? canvas?.getContext('webgl')) as WebGLRenderingContext | null;
    renderer = gl ? String(gl.getParameter(gl.RENDERER) || '') : '';
  } catch { /* document not ready */ }
  return forestLookWanted(q, {
    saver: !!st?.batterySaver,
    soft: forestSoftware(location.search, renderer, ua),
    enabled: true,
  });
}

export interface ForestRead {
  on: boolean;
  wanted: boolean;
  templates: number;
  logs: number;
  stumps: number;
  saplings: number;
  trees: number;
  fx: boolean;
  ferns: number;
  moss: number;
  litter: number;
  sticks: number;
  bushes: number;
  blobs: number;
}

let bound: THREE.Object3D | null = null;
let snapped: DressTree[] = [];
let dressMesh: THREE.Mesh | null = null;
let anchorX = 1e9;
let anchorZ = 1e9;
let lastRead: ForestRead = { on: false, wanted: false, templates: 0, logs: 0, stumps: 0, saplings: 0, trees: 0, fx: false, ferns: 0, moss: 0, litter: 0, sticks: 0, bushes: 0, blobs: 0 };
let blobMesh: THREE.InstancedMesh | null = null;
const blobDummy = new THREE.Object3D();
let blobTex: THREE.CanvasTexture | null = null;

function blobTexture(): THREE.CanvasTexture {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const rad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
    rad.addColorStop(0, 'rgba(12,10,8,0.72)');
    rad.addColorStop(0.55, 'rgba(12,10,8,0.28)');
    rad.addColorStop(1, 'rgba(12,10,8,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 64, 64);
  }
  blobTex = new THREE.CanvasTexture(c);
  blobTex.needsUpdate = true;
  return blobTex;
}

function clearBlobs(scene: THREE.Object3D): void {
  if (!blobMesh) return;
  scene.remove(blobMesh);
  blobMesh.geometry.dispose();
  blobMesh = null;
}

/** One instanced disc for the trees that do not cast a real shadow (alder, harvest). */
function syncBlobs(scene: THREE.Object3D, heightAt: (x: number, z: number) => number, on: boolean): number {
  if (!on) {
    clearBlobs(scene);
    return 0;
  }
  const spots: { x: number; z: number; s: number }[] = [];
  scene.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh || m.castShadow) return;
    const alder = (m.geometry.userData.lookKind as string | undefined) === 'alder';
    const harvest = typeof m.name === 'string' && m.name.startsWith('resource-nodes:tree');
    if (!alder && !harvest) return;
    for (let i = 0; i < m.count && spots.length < 64; i++) {
      m.getMatrixAt(i, dummyM);
      const x = dummyM.elements[12] ?? 0;
      const z = dummyM.elements[14] ?? 0;
      spots.push({ x, z, s: harvest ? 2.4 : 3.4 });
    }
  });
  if (!spots.length) {
    clearBlobs(scene);
    return 0;
  }
  if (!blobMesh || blobMesh.instanceMatrix.count < spots.length) {
    clearBlobs(scene);
    const geo = new THREE.CircleGeometry(1, 10);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false });
    blobMesh = new THREE.InstancedMesh(geo, mat, Math.max(8, spots.length));
    blobMesh.name = 'forest-blob-shadow';
    blobMesh.frustumCulled = false;
    blobMesh.castShadow = false;
    blobMesh.receiveShadow = false;
    blobMesh.raycast = () => {};
    scene.add(blobMesh);
  }
  spots.forEach((p, i) => {
    blobDummy.position.set(p.x, heightAt(p.x, p.z) + 0.12, p.z);
    blobDummy.rotation.set(0, 0, 0);
    blobDummy.scale.set(p.s, 1, p.s * 0.72);
    blobDummy.updateMatrix();
    blobMesh!.setMatrixAt(i, blobDummy.matrix);
  });
  blobMesh.count = spots.length;
  blobMesh.instanceMatrix.needsUpdate = true;
  return spots.length;
}
const saplingGeo = new Map<LookKind, THREE.BufferGeometry>();
let logGeo: THREE.BufferGeometry | null = null;
let stumpGeo: THREE.BufferGeometry | null = null;

function saplingGeometry(kind: LookKind): THREE.BufferGeometry {
  const hit = saplingGeo.get(kind);
  if (hit) return hit;
  const geo = buildRecipeGeometry(recipeFor(kind === 'oak' ? 'oak' : 'pine', kind === 'oak' ? 3 : 9, 'sapling'));
  saplingGeo.set(kind, geo);
  return geo;
}

function lyingLog(): THREE.BufferGeometry {
  if (logGeo) return logGeo;
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const C: number[] = [];
  const T: number[] = [];
  pushSeg(P, N, U, C, T, {
    ax: 0, ay: 0.22, az: -1.7,
    bx: 0, by: 0.22, bz: 1.7,
    r0: 0.22, r1: 0.16, bark: 0xf0d8c8,
  });
  pushSeg(P, N, U, C, T, { ax: 0.05, ay: 0.28, az: 0.2, bx: 0.45, by: 0.42, bz: 0.55, r0: 0.07, r1: 0.03, bark: 0xe4c8a4 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  logGeo = geo;
  return geo;
}

function stumpGeometry(): THREE.BufferGeometry {
  if (stumpGeo) return stumpGeo;
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const C: number[] = [];
  const T: number[] = [];
  pushSeg(P, N, U, C, T, { ax: 0, ay: 0, az: 0, bx: 0, by: 0.55, bz: 0, r0: 0.34, r1: 0.3, bark: 0xe4c8a4 });
  pushSeg(P, N, U, C, T, { ax: 0, ay: 0.5, az: 0, bx: 0, by: 0.62, bz: 0, r0: 0.3, r1: 0.28, bark: 0xc8d0a0 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  stumpGeo = geo;
  return geo;
}

function finishGeo(P: number[], N: number[], U: number[], C: number[], T: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return geo;
}

function flatCard(leaf: 1 | 4 | 5, w: number, h: number): THREE.BufferGeometry {
  const P: number[] = []; const N: number[] = []; const U: number[] = []; const C: number[] = []; const T: number[] = [];
  pushCard(P, N, U, C, T, { x: 0, y: 0.04, z: 0, w, h, yaw: 0.4, pitch: 1.5, leaf, slot: 0, rgb: 0xffffff });
  return finishGeo(P, N, U, C, T);
}

let mossGeo: THREE.BufferGeometry | null = null;
let fernGeo: THREE.BufferGeometry | null = null;
let litterGeo: THREE.BufferGeometry | null = null;
let stickGeo: THREE.BufferGeometry | null = null;
let bushGeo: THREE.BufferGeometry | null = null;

function mossPatch(): THREE.BufferGeometry {
  if (mossGeo) return mossGeo;
  mossGeo = flatCard(1, 2.4, 2.4);
  const uv = mossGeo.getAttribute('uv') as THREE.BufferAttribute;
  const m = mossUv();
  const corners = [m[0], m[1], m[2], m[1], m[2], m[3], m[0], m[1], m[2], m[3], m[0], m[3]];
  uv.array.set(corners);
  return mossGeo;
}

function fernClump(): THREE.BufferGeometry {
  if (fernGeo) return fernGeo;
  const P: number[] = []; const N: number[] = []; const U: number[] = []; const C: number[] = []; const T: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.2;
    pushCard(P, N, U, C, T, {
      x: Math.cos(a) * 0.22, y: 0.95, z: Math.sin(a) * 0.22,
      w: 1.35, h: 1.9, yaw: a, pitch: 0.38, leaf: 5, slot: i % 2, rgb: 0xb6e8a8,
    });
  }
  fernGeo = finishGeo(P, N, U, C, T);
  return fernGeo;
}

function litterCard(): THREE.BufferGeometry {
  if (litterGeo) return litterGeo;
  const P: number[] = []; const N: number[] = []; const U: number[] = []; const C: number[] = []; const T: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5;
    pushCard(P, N, U, C, T, {
      x: Math.cos(a) * 0.35, y: 0.04, z: Math.sin(a) * 0.35,
      w: 0.48, h: 0.62, yaw: a, pitch: 1.48, leaf: i % 2 === 0 ? 4 : 1, slot: i % 2, rgb: 0xf0e0b0,
    });
  }
  litterGeo = finishGeo(P, N, U, C, T);
  return litterGeo;
}

function deadStick(): THREE.BufferGeometry {
  if (stickGeo) return stickGeo;
  const P: number[] = []; const N: number[] = []; const U: number[] = []; const C: number[] = []; const T: number[] = [];
  pushSeg(P, N, U, C, T, { ax: 0, ay: 0.08, az: -0.95, bx: 0.15, by: 0.1, bz: 0.95, r0: 0.07, r1: 0.04, bark: 0xf0d8c8 });
  pushSeg(P, N, U, C, T, { ax: 0.2, ay: 0.07, az: 0.1, bx: 0.7, by: 0.12, bz: 0.45, r0: 0.045, r1: 0.02, bark: 0xe4c8a4 });
  stickGeo = finishGeo(P, N, U, C, T);
  return stickGeo;
}

function bushClump(): THREE.BufferGeometry {
  if (bushGeo) return bushGeo;
  const P: number[] = []; const N: number[] = []; const U: number[] = []; const C: number[] = []; const T: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25;
    pushCard(P, N, U, C, T, {
      x: Math.cos(a) * 0.32, y: 0.58, z: Math.sin(a) * 0.32,
      w: 1.05, h: 1.05, yaw: a, pitch: 0.32, leaf: 4, slot: i % 2, rgb: 0xd4f0b0,
    });
  }
  bushGeo = finishGeo(P, N, U, C, T);
  return bushGeo;
}

function clearDress(scene: THREE.Object3D): void {
  if (!dressMesh) return;
  scene.remove(dressMesh);
  dressMesh.geometry.dispose();
  dressMesh = null;
}

function placeDress(
  scene: THREE.Object3D,
  items: DressItem[],
  heightAt: (x: number, z: number) => number,
  water: number,
  under: UnderItem[],
): void {
  clearDress(scene);
  const bits: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();
  for (const it of items) {
    const y = heightAt(it.x, it.z);
    if (y < water + 0.35) continue;
    dummy.position.set(it.x, y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.setScalar(it.scale);
    dummy.updateMatrix();
    const src = it.what === 'log' ? lyingLog() : it.what === 'stump' ? stumpGeometry() : saplingGeometry(it.sapling);
    const g = src.clone();
    g.applyMatrix4(dummy.matrix);
    bits.push(g);
  }
  for (const it of under) {
    const y = heightAt(it.x, it.z);
    if (y < water + 0.35) continue;
    dummy.position.set(it.x, y, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.setScalar(it.scale);
    dummy.updateMatrix();
    const src = it.what === 'fern' ? fernClump() : it.what === 'moss' ? mossPatch() : it.what === 'litter' ? litterCard() : it.what === 'stick' ? deadStick() : bushClump();
    const g = src.clone();
    g.applyMatrix4(dummy.matrix);
    bits.push(g);
  }
  if (!bits.length) return;
  const merged = mergeGeometries(bits, false);
  for (const g of bits) g.dispose();
  if (!merged) return;
  merged.computeBoundingSphere();
  const mesh = new THREE.Mesh(merged, forestMaterial());
  mesh.name = 'forest-dress';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  scene.add(mesh);
  dressMesh = mesh;
}

function snapshot(meshes: THREE.InstancedMesh[]): DressTree[] {
  const out: DressTree[] = [];
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  for (const mesh of meshes) {
    const kind = (mesh.geometry.userData.lookKind as LookKind | undefined) ?? 'oak';
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, dummyM);
      dummyM.decompose(pos, quat, scl);
      out.push({ x: pos.x, z: pos.z, kind, scale: scl.x });
    }
  }
  return out;
}

const dummyM = new THREE.Matrix4();

function installTint(mesh: THREE.InstancedMesh): void {
  const kind = (mesh.geometry.userData.lookKind as LookKind | undefined) ?? 'oak';
  mesh.userData.forestTint = (x: number, z: number, out: THREE.Color) => {
    let region = 'wild';
    try { region = regionAt(x, z); } catch { /* v1 still tints by salt */ }
    const t = instanceTint(kind, region, positionSalt(x, z));
    out.setRGB(t.r, t.g, t.b);
  };
}

export function syncForestLook(
  scene: THREE.Object3D,
  game: {
    state: { quality: string; batterySaver?: boolean; camp: { x: number; z: number }; weather?: string; timeOfDay?: number };
    heightAt(x: number, z: number): number;
    waterLevel: number;
  },
  parent: HTMLElement,
  camera: THREE.Camera | undefined,
  search: string,
): ForestRead {
  const canvas = parent.querySelector('canvas');
  const gl = (canvas?.getContext('webgl2') ?? canvas?.getContext('webgl')) as WebGLRenderingContext | null;
  const renderer = gl ? String(gl.getParameter(gl.RENDERER) || '') : '';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const wanted = forestLookWanted(game.state.quality, {
    saver: !!game.state.batterySaver,
    soft: forestSoftware(search, renderer, ua),
    enabled: !forestOptOut(search),
  });
  const group = scene.getObjectByName('trees');
  if (!wanted || !group) {
    clearDress(scene);
    bound = null;
    snapped = [];
    clearBlobs(scene);
    fxU.on.value = 0;
    lastRead = { on: false, wanted, templates: 0, logs: 0, stumps: 0, saplings: 0, trees: 0, fx: false, ferns: 0, moss: 0, litter: 0, sticks: 0, bushes: 0, blobs: 0 };
    return lastRead;
  }
  const meshes: THREE.InstancedMesh[] = [];
  group.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (m.isInstancedMesh && m.material && (m.material as THREE.Material).userData?.forestLook) meshes.push(m);
  });
  if (!meshes.length) {
    lastRead = { on: false, wanted, templates: 0, logs: 0, stumps: 0, saplings: 0, trees: 0, fx: false, ferns: 0, moss: 0, litter: 0, sticks: 0, bushes: 0, blobs: 0 };
    return lastRead;
  }
  const fxOn = wanted && !forestFxOptOut(search);
  const rain = game.state.weather === 'storm' ? 1 : game.state.weather === 'rain' ? 0.7 : 0;
  const day = Math.max(0, Math.sin(((game.state.timeOfDay ?? 0.5) - 0.25) * Math.PI * 2));
  fxU.on.value = fxOn ? 1 : 0;
  fxU.rain.value = rain;
  fxU.xmit.value = forestXmit({ enabled: fxOn, day });
  forestWind({ strength: windU.str.value, gust: windU.gust.value, rain, enabled: fxOn });
  // The sky disc, not the shadow light: the camp camera looks along this same azimuth.
  const az = ((game.state.timeOfDay ?? 0.5) - 0.25) * Math.PI * 2;
  fxU.sun.value.set(Math.cos(az), 0.42 + day * 0.35, Math.sin(az * 0.35) * 0.25).normalize();
  if (group !== bound) {
    bound = group;
    snapped = snapshot(meshes);
    for (const m of meshes) installTint(m);
    anchorX = 1e9;
  }
  const fx = camera?.position.x ?? game.state.camp.x;
  const fz = camera?.position.z ?? game.state.camp.z;
  let logs = 0;
  let stumps = 0;
  let saplings = 0;
  if (Math.hypot(fx - anchorX, fz - anchorZ) > 14) {
    anchorX = fx;
    anchorZ = fz;
    const plan = dressPlan(snapped, { camp: game.state.camp, focus: { x: fx, z: fz } });
    for (const it of plan) {
      if (it.what === 'log') logs++;
      else if (it.what === 'stump') stumps++;
      else saplings++;
    }
    const under = fxOn ? undergrowthPlan(snapped, { camp: game.state.camp, focus: { x: fx, z: fz } }) : [];
    placeDress(scene, plan, (x, z) => game.heightAt(x, z), game.waterLevel, under);
    const tally = (w: UnderItem['what']) => under.filter((i) => i.what === w).length;
    lastRead = {
      on: true, wanted, templates: meshes.length, logs, stumps, saplings, trees: snapped.length,
      fx: fxOn, ferns: tally('fern'), moss: tally('moss'), litter: tally('litter'), sticks: tally('stick'), bushes: tally('bush'), blobs: 0,
    };
  } else {
    lastRead = { ...lastRead, on: true, wanted, templates: meshes.length, trees: snapped.length, fx: fxOn };
  }
  lastRead.blobs = syncBlobs(scene, (x, z) => game.heightAt(x, z), fxOn);
  return lastRead;
}

export function forestRead(): ForestRead {
  return lastRead;
}

/**
 * A chopped tree (W-C1) uses this bark log and a few real leaves instead of the
 * brown cylinder and the icosahedron crown. Null when the forest look is off,
 * so Low and `?forest=0` keep the old log. The crown stays a child so the
 * existing "flatten once it lies down" scale still works.
 */
export function forestFelledLog(l: { len: number; r: number }): THREE.Group | null {
  if (!forestLookActive()) return null;
  const g = new THREE.Group();
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const C: number[] = [];
  const T: number[] = [];
  pushSeg(P, N, U, C, T, {
    ax: 0, ay: -l.len / 2, az: 0,
    bx: 0, by: l.len / 2, bz: 0,
    r0: l.r, r1: l.r * 0.72, bark: 0xf0d8c8,
  });
  const trunk = new THREE.BufferGeometry();
  trunk.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  trunk.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  trunk.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  trunk.setAttribute('tangent', new THREE.Float32BufferAttribute(T, 4));
  trunk.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const mesh = new THREE.Mesh(trunk, forestMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  const crown = new THREE.Mesh(buildRecipeGeometry(recipeFor('oak', 5, 'sapling')), forestMaterial());
  crown.position.y = l.len * 0.42;
  crown.scale.setScalar(Math.max(0.35, l.len * 0.08));
  g.add(crown);
  g.userData.crown = crown;
  return g;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfForest?: unknown }).__tfForest = { read: forestRead };
}
