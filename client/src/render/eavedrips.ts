/**
 * GFX-EAVEDRIPS (LIVEOPS) — «rain drips from the eaves». Rules and numbers: eavedrips-model.ts.
 * Every 2 s the near buildings (builds.ts 'build-holder' groups showing their full model; village kit models, fallback
 * gable roofs, player builds — none of their files touched) are checked; a new one gets its eaves once: rays cast down
 * along the outline of its footprint onto its own meshes, the lowest roof hits kept. Each eave point drips: one
 * instanced draw of thin camera-facing streaks that fall freely to the ground (heightAt) and turn into small flat
 * splashes there, timed in the shader. As fast as the rain, then single slow drips for a while after it (fx.wet).
 * Off on Low / battery saver and with `?eavedrips=0`; `window.__tfEavedrips` = {stats, rate(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { ED, dripPeriod, dripRate, eavedripsOff, outline, pickEaves } from './eavedrips-model';

const VERT = /* glsl */ `
attribute vec3 aTop;
attribute float aH;
attribute float aSeed;
uniform float uTime, uPeriod, uWind, uJit;
uniform vec2 uDir;
varying float vA;
varying vec2 vQ;
varying float vSplash;
void main(){
  vec2 c = position.xy; // quad corner: x -1..1, y 0..1
  float P = uPeriod*(1. + uJit*(fract(aSeed*7.31) - .5)); // canopy drops keep their own pace; eaves: uJit 0
  float tt = fract(uTime/P + aSeed)*P;
  float tf = sqrt(2.*aH/${ED.g.toFixed(2)});
  vec3 p;
  vA = 0.; vSplash = 0.; vQ = c;
  if (uPeriod > 1e3) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (tt < tf) {
    float y = .5*${ED.g.toFixed(2)}*tt*tt;
    float L = ${ED.len.toFixed(3)} + ${ED.g.toFixed(2)}*tt*${ED.blurS.toFixed(3)};
    vec3 toC = cameraPosition - aTop;
    vec3 rt = normalize(cross(vec3(0., 1., 0.), toC));
    vec2 drift = uDir*uWind*tt*tt*.6; // a gusty storm blows the falling drop a little
    p = aTop + vec3(drift.x, -y + c.y*L, drift.y) + rt*c.x*${ED.width.toFixed(4)};
    vA = 1.;
  } else if (tt < tf + ${ED.splashS.toFixed(3)}) {
    float k = (tt - tf)/${ED.splashS.toFixed(3)};
    float r = ${ED.splashR.toFixed(3)}*(.35 + .65*k);
    vec2 drift = uDir*uWind*tf*tf*.6;
    p = vec3(aTop.x + drift.x + c.x*r, aTop.y - aH + .02, aTop.z + drift.y + (c.y*2. - 1.)*r);
    vA = 1. - k; vSplash = 1.;
  } else { gl_Position = vec4(2., 2., 2., 1.); return; }
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const FRAG = /* glsl */ `
uniform vec3 bottomColor;
uniform float uDay;
varying float vA;
varying vec2 vQ;
varying float vSplash;
void main(){
  float a;
  if (vSplash > .5) {
    float r = length(vec2(vQ.x, vQ.y*2. - 1.));
    a = (1. - smoothstep(.75, 1., r))*smoothstep(.35, .7, r)*.55*vA; // a ring of spray
  } else {
    a = (1. - abs(vQ.x))*smoothstep(0., .35, vQ.y)*.85*vA;
  }
  if (a < .01) discard;
  vec3 col = mix(bottomColor, vec3(1.), .55)*(.3 + .7*uDay);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

export type Drip = { x: number; y: number; z: number; h: number; seed: number };
type Stats = { off: boolean; on: boolean; buildings: number; drips: number; rate: number; period: number; scanMs: number; draws: number };
export type EaveDrips = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void };

const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);

/** The local (holder space) bounding box of a building's shown full model, or null when too small to have a roof. */
export function levelBox(holder: THREE.Object3D, level: THREE.Object3D): THREE.Box3 | null {
  holder.updateMatrixWorld(true);
  const inv = holder.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const m4 = new THREE.Matrix4();
  level.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox!.clone().applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)));
  });
  if (box.isEmpty() || box.max.y - box.min.y < ED.minH || Math.min(box.max.x - box.min.x, box.max.z - box.min.z) < ED.minW) return null;
  return box;
}

/** Each built building (builds.ts 'build-holder' showing its full model) within `nearM` of `cam` (read-only). */
export function forNearBuildings(scene: THREE.Scene, cam: THREE.Vector3, nearM: number, fn: (holder: THREE.Object3D, level: THREE.Object3D) => void): void {
  scene.traverse((o) => {
    if (o.name !== 'build-holder' || o.userData.lod !== 0 || !o.visible) return;
    const level = (o.userData.levels as (THREE.Object3D | undefined)[] | undefined)?.[0];
    if (!level) return;
    const stage = o.userData.stage as string | undefined;
    if (stage && stage !== 'done' && stage !== 'roof') return;
    if (Math.hypot(o.position.x - cam.x, o.position.z - cam.z) > nearM) return;
    fn(o, level);
  });
}

/** The eave drip points of one building holder's shown full model (world space). */
export function eavesOf(holder: THREE.Object3D, level: THREE.Object3D, heightAt: (x: number, z: number) => number): Drip[] {
  const box = levelBox(holder, level);
  if (!box) return [];
  const hits: { x: number; z: number; y: number; wx: number; wy: number; wz: number }[] = [];
  const o = new THREE.Vector3();
  // From each outline point step inwards (towards the footprint centre) until a ray meets roof height: the overhang edge,
  // even when a rod, a sign or a barrel widens the bounding box past the roof.
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const roofY = box.min.y + ED.minEave;
  for (const [ox, oz] of outline(box.min.x, box.max.x, box.min.z, box.max.z)) {
    const dx = cx - ox, dz = cz - oz, len = Math.hypot(dx, dz);
    for (let s = 0; s < len * 0.6; s += ED.stepIn) {
      const lx = ox + (dx / len) * s, lz = oz + (dz / len) * s;
      o.set(lx, box.max.y + 1, lz).applyMatrix4(holder.matrixWorld);
      ray.set(o, down);
      ray.far = box.max.y - box.min.y + 1.5;
      const hit = ray.intersectObject(level, true)[0];
      if (!hit) continue;
      const ly = o.y - hit.distance - holder.matrixWorld.elements[13]!;
      if (ly < roofY) continue;
      hits.push({ x: lx, z: lz, y: ly - box.min.y, wx: hit.point.x, wy: hit.point.y, wz: hit.point.z });
      break;
    }
  }
  const eaves = pickEaves(hits);
  const out: Drip[] = [];
  for (let i = 0; i < eaves.length && out.length < ED.perBuilding; i++) {
    const e = eaves[i]!;
    const g = heightAt(e.wx, e.wz);
    if (e.wy - g < 0.8) continue;
    out.push({ x: e.wx, y: e.wy - 0.02, z: e.wz, h: e.wy - 0.02 - g, seed: (Math.sin(e.wx * 12.9898 + e.wz * 78.233) * 43758.5453) % 1 });
  }
  return out;
}

/**
 * The falling-streak + splash mesh (one instanced draw), shared with GFX-CANOPYDRIP. `set` loads drip points (first
 * `max`) and returns how many; uniforms: uPeriod (s, 1e9 = none), uWind, uJit (per-drop period spread, 0..1).
 */
export function makeDripMesh(name: string, max: number) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const top = new Float32Array(max * 3), hh = new Float32Array(max), sd = new Float32Array(max);
  geo.setAttribute('aTop', new THREE.InstancedBufferAttribute(top, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aH', new THREE.InstancedBufferAttribute(hh, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 1).setUsage(THREE.DynamicDrawUsage));
  geo.instanceCount = 0;
  const sh = lakeOverlay().shared;
  const U: Record<string, THREE.IUniform> = { uTime: fx.time, uPeriod: { value: 1e9 }, uWind: { value: 0 }, uJit: { value: 0 }, uDir: windU.dir, uDay: fx.day, bottomColor: sh.bottomColor! };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  const set = (pts: readonly Drip[]) => {
    let n = 0;
    for (const p of pts) {
      if (n >= max) break;
      top[n * 3] = p.x; top[n * 3 + 1] = p.y; top[n * 3 + 2] = p.z; hh[n] = p.h; sd[n] = p.seed < 0 ? p.seed + 1 : p.seed;
      n++;
    }
    geo.instanceCount = n;
    for (const a of ['aTop', 'aH', 'aSeed']) (geo.getAttribute(a) as THREE.InstancedBufferAttribute).needsUpdate = true;
    return n;
  };
  return { mesh, geo, U, set };
}

export function createEaveDrips(): EaveDrips {
  const off = typeof location !== 'undefined' && eavedripsOff(location.search);
  const stats: Stats = { off, on: false, buildings: 0, drips: 0, rate: 0, period: 0, scanMs: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfEavedrips: unknown }).__tfEavedrips = { stats, rate: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };

  const { mesh, geo, U, set } = makeDripMesh('eavedrips', ED.maxDrips);
  const sh = lakeOverlay().shared;

  const cache = new Map<THREE.Object3D, Drip[]>(); // per shown full model
  let scanAt = 0;
  let hctx: { key: string; heightAt: (x: number, z: number) => number } | null = null;
  const cam = new THREE.Vector3();

  const scan = (st: GameState, scene: THREE.Scene) => {
    const t0 = performance.now();
    const key = `${st.seed}|${st.mapId}|${st.worldV}`;
    if (!hctx || hctx.key !== key) { hctx = { key, heightAt: createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1).heightAt }; cache.clear(); }
    const live = new Set<THREE.Object3D>();
    const near: Drip[][] = [];
    forNearBuildings(scene, cam, ED.nearM, (_o, level) => {
      live.add(level);
      let d = cache.get(level);
      if (!d) { d = eavesOf(_o, level, hctx!.heightAt); cache.set(level, d); }
      if (d.length) near.push(d);
    });
    for (const k of cache.keys()) if (!live.has(k)) cache.delete(k);
    const n = set(near.flat());
    stats.buildings = near.length;
    stats.drips = n;
    stats.scanMs = +(performance.now() - t0).toFixed(1);
  };

  return {
    stats,
    update(st, scene, camera) {
      if (!mesh.parent) scene.add(mesh);
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const rate = allowed ? (forced ?? dripRate(fx.rain.value, fx.wet.value)) : 0;
      const period = dripPeriod(rate);
      stats.rate = +rate.toFixed(3);
      stats.period = Number.isFinite(period) ? +period.toFixed(2) : -1;
      if (!Number.isFinite(period)) { mesh.visible = false; stats.on = false; stats.draws = 0; return; }
      camera.getWorldPosition(cam);
      const now = performance.now() / 1000;
      if (now >= scanAt) { scanAt = now + 2; scan(st, scene); }
      U.uPeriod!.value = period;
      U.uWind!.value = st.weather === 'storm' ? windU.str.value : 0.3 * windU.str.value;
      U.bottomColor = sh.bottomColor!;
      mesh.visible = geo.instanceCount > 0;
      stats.on = mesh.visible;
      stats.draws = mesh.visible ? 1 : 0;
    },
  };
}
