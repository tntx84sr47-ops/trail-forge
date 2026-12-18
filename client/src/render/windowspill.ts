/**
 * GFX-WINDOWSPILL (LIVEOPS) — «light from the windows». Rules and numbers: windowspill-model.ts.
 * The near buildings (the GFX-EAVEDRIPS near-building scan, read-only) are searched once each for their lit-window
 * mesh (dark glass, warm emissive: village-meshes.ts WIN); its boxes give the panes, in the holder's own frame (so
 * a rotated house works), each with its outward wall normal. Two instanced draws, both additive and only at night:
 * a soft warm halo over each pane (wider in rain / fog) and a widening warm patch on the ground in front of it
 * (brighter on wet ground). Strength = the window material's own emissiveIntensity, so it follows village-meshes.ts.
 * Off on Low / battery saver and with `?windowspill=0`; `window.__tfWindowspill` = {stats, lit(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { forNearBuildings } from './eavedrips';
import { WS2, haloScale, isWindowMat, litK, panesOf, patchGain, windowspillOff } from './windowspill-model';

const HALO_VERT = /* glsl */ `
attribute vec3 aP;
attribute vec3 aN;
attribute vec2 aS;
uniform float uScale;
varying vec2 vQ;
varying float vFace;
void main(){
  vQ = position.xy;
  vec3 toC = normalize(cameraPosition - aP);
  vFace = smoothstep(-.1, .5, dot(toC, aN)); // from inside / behind the wall: no halo
  vec4 mv = viewMatrix*vec4(aP + aN*.06, 1.);
  mv.xy += position.xy*vec2(aS.x, aS.y)*.5*${WS2.halo.toFixed(2)}*uScale;
  gl_Position = projectionMatrix*mv;
}`;

const HALO_FRAG = /* glsl */ `
uniform float uLit;
uniform vec3 uCol;
varying vec2 vQ;
varying float vFace;
void main(){
  float r2 = dot(vQ, vQ);
  float a = exp(-r2*4.)*${WS2.haloA.toFixed(3)}*uLit*vFace;
  if (a < .003) discard;
  gl_FragColor = vec4(uCol*a, 1.);
  #include <colorspace_fragment>
}`;

const PATCH_VERT = /* glsl */ `
attribute vec3 aP;
attribute vec3 aN;
attribute vec2 aS;
attribute float aG;
varying vec2 vQ;
void main(){
  vQ = position.xy;
  float t = (position.y + 1.)*.5; // 0 at the wall, 1 at the far end
  float along = ${WS2.patchFrom.toFixed(2)} + t*${WS2.patchLen.toFixed(2)};
  float half_w = .5*aS.x*mix(${WS2.patchW0.toFixed(2)}, ${WS2.patchW1.toFixed(2)}, t);
  vec3 side = vec3(-aN.z, 0., aN.x);
  vec3 p = vec3(aP.x, aG, aP.z) + aN*along + side*position.x*half_w;
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const PATCH_FRAG = /* glsl */ `
uniform float uLit, uGain;
uniform vec3 uCol;
varying vec2 vQ;
void main(){
  float t = (vQ.y + 1.)*.5;
  float a = pow(1. - t, 1.6)*(1. - smoothstep(.55, 1., abs(vQ.x)))*smoothstep(0., .08, t)*${WS2.patchA.toFixed(3)}*uLit*uGain;
  if (a < .003) discard;
  gl_FragColor = vec4(uCol*a, 1.);
  #include <colorspace_fragment>
}`;

export type PaneW = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; g: number };
type Stats = { off: boolean; on: boolean; lit: number; buildings: number; panes: number; scanMs: number; draws: number };
export type WindowSpill = {
  stats: Stats;
  update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void;
  /** the lit panes near the camera (a new array each scan; GFX-WETGLINT reads it) and how lit they are now (0..1) */
  panes(): readonly PaneW[];
  lit(): number;
};

/** The lit-window meshes of a building's shown model. */
function windowMeshes(level: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  level.traverse((o) => {
    const m = o as THREE.Mesh;
    const mat = m.material as THREE.MeshStandardMaterial | undefined;
    if (!m.isMesh || !mat || Array.isArray(mat) || !mat.emissive || !mat.color) return;
    if (isWindowMat([mat.color.r, mat.color.g, mat.color.b], [mat.emissive.r, mat.emissive.g, mat.emissive.b])) out.push(m);
  });
  return out;
}

/** The panes of one building (world space), each with its ground height. */
export function panesOfBuilding(holder: THREE.Object3D, level: THREE.Object3D, heightAt: (x: number, z: number) => number): { panes: PaneW[]; mats: THREE.MeshStandardMaterial[] } {
  holder.updateMatrixWorld(true);
  const panes: PaneW[] = [];
  const mats: THREE.MeshStandardMaterial[] = [];
  const centre = new THREE.Box3().setFromObject(level).getCenter(new THREE.Vector3());
  // In the window mesh's own frame (the house model may be turned inside its holder): the panes are axis-aligned boxes.
  for (const m of windowMeshes(level)) {
    const pos = m.geometry.getAttribute('position');
    if (!pos) continue;
    const inv = m.matrixWorld.clone().invert();
    const rot = new THREE.Matrix3().setFromMatrix4(m.matrixWorld);
    const c = centre.clone().applyMatrix4(inv);
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { arr[i * 3] = pos.getX(i); arr[i * 3 + 1] = pos.getY(i); arr[i * 3 + 2] = pos.getZ(i); }
    mats.push(m.material as THREE.MeshStandardMaterial);
    const sc = new THREE.Vector3().setFromMatrixScale(m.matrixWorld);
    for (const p of panesOf(arr, c.x, c.z, m.geometry.index ? 24 : 36)) {
      const wp = new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(m.matrixWorld);
      const wn = new THREE.Vector3(p.nx, 0, p.nz).applyMatrix3(rot).setY(0).normalize();
      panes.push({ x: wp.x, y: wp.y, z: wp.z, nx: wn.x, nz: wn.z, w: p.w * (p.nx ? sc.z : sc.x), h: p.h * sc.y, g: heightAt(wp.x + wn.x * 1.2, wp.z + wn.z * 1.2) + 0.03 });
    }
  }
  return { panes, mats };
}

function instGeo(max: number) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', mk(3));
  g.setAttribute('aN', mk(3));
  g.setAttribute('aS', mk(2));
  g.setAttribute('aG', mk(1));
  g.instanceCount = 0;
  return g;
}

export function createWindowSpill(): WindowSpill {
  const off = typeof location !== 'undefined' && windowspillOff(location.search);
  const stats: Stats = { off, on: false, lit: 0, buildings: 0, panes: 0, scanMs: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfWindowspill: unknown }).__tfWindowspill = { stats, lit: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {}, panes: () => [], lit: () => 0 };

  const col = new THREE.Color(0xffc46f);
  const geo = instGeo(WS2.maxPanes);
  const HU: Record<string, THREE.IUniform> = { uLit: { value: 0 }, uScale: { value: 1 }, uCol: { value: col } };
  const PU: Record<string, THREE.IUniform> = { uLit: { value: 0 }, uGain: { value: 1 }, uCol: { value: col } };
  const add = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending } as const;
  const halo = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: HU, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, ...add }));
  const patch = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: PU, vertexShader: PATCH_VERT, fragmentShader: PATCH_FRAG, ...add, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (const [m, n] of [[halo, 'windowspill-halo'], [patch, 'windowspill-patch']] as const) { m.name = n; m.frustumCulled = false; m.raycast = () => {}; m.visible = false; }
  patch.renderOrder = 1;
  halo.renderOrder = 5;

  const cache = new Map<THREE.Object3D, { panes: PaneW[]; mats: THREE.MeshStandardMaterial[] }>();
  let winMat: THREE.MeshStandardMaterial | null = null;
  let scanAt = 0;
  let hctx: { key: string; heightAt: (x: number, z: number) => number } | null = null;
  const cam = new THREE.Vector3();
  let lastPanes: PaneW[] = [];

  const scan = (st: GameState, scene: THREE.Scene) => {
    const t0 = performance.now();
    const key = `${st.seed}|${st.mapId}|${st.worldV}`;
    if (!hctx || hctx.key !== key) { hctx = { key, heightAt: createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1).heightAt }; cache.clear(); }
    const live = new Set<THREE.Object3D>();
    const all: PaneW[] = [];
    let buildings = 0;
    forNearBuildings(scene, cam, WS2.nearM, (holder, level) => {
      live.add(level);
      let b = cache.get(level);
      if (!b) { b = panesOfBuilding(holder, level, hctx!.heightAt); cache.set(level, b); }
      if (b.panes.length) { buildings++; all.push(...b.panes); }
      if (b.mats[0]) winMat = b.mats[0];
    });
    for (const k of cache.keys()) if (!live.has(k)) cache.delete(k);
    lastPanes = all;
    if (all.length > WS2.maxPanes) all.sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z));
    const n = Math.min(all.length, WS2.maxPanes);
    const P = geo.getAttribute('aP') as THREE.InstancedBufferAttribute, N = geo.getAttribute('aN') as THREE.InstancedBufferAttribute;
    const S = geo.getAttribute('aS') as THREE.InstancedBufferAttribute, G = geo.getAttribute('aG') as THREE.InstancedBufferAttribute;
    for (let i = 0; i < n; i++) { const p = all[i]!; P.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, p.nx, 0, p.nz); S.setXY(i, p.w, p.h); G.setX(i, p.g); }
    geo.instanceCount = n;
    P.needsUpdate = N.needsUpdate = S.needsUpdate = G.needsUpdate = true;
    Object.assign(stats, { buildings, panes: n, scanMs: +(performance.now() - t0).toFixed(1) });
  };

  return {
    stats,
    panes: () => lastPanes,
    lit: () => (stats.on ? stats.lit : 0),
    update(st, scene, camera) {
      if (!halo.parent) { scene.add(halo); scene.add(patch); }
      const allowed = !(st.quality === 'low' || st.batterySaver);
      camera.getWorldPosition(cam);
      const now = performance.now() / 1000;
      // keep finding the window material by day too (cheap: every 2 s), so the night switch-on is not late
      if (allowed && now >= scanAt) { scanAt = now + 2; scan(st, scene); }
      const wm = winMat as THREE.MeshStandardMaterial | null;
      const k = allowed ? (forced ?? (wm ? litK(wm.emissiveIntensity) : 0)) : 0;
      stats.lit = +k.toFixed(3);
      const on = k > 0.01 && geo.instanceCount > 0;
      halo.visible = patch.visible = on;
      stats.on = on;
      stats.draws = on ? 2 : 0;
      if (!on) return;
      HU.uLit!.value = PU.uLit!.value = k;
      HU.uScale!.value = haloScale(fx.rain.value, st.weather === 'fog');
      PU.uGain!.value = patchGain(fx.wet.value);
    },
  };
}
