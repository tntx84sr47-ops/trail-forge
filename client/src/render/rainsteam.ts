/**
 * GFX-RAINSTEAM (LIVEOPS) — «steam after rain». Rules and numbers: rainsteam-model.ts.
 * When the sun comes out on a soaked world, soft wisps rise from the near roofs (GFX-ROOFRAIN roof cells), the tops
 * of the near tree crowns (GFX-CANOPYDRIP crown scan) and the open ground round the camera, drift downwind and fade;
 * thickest right after the shower, gone as fx.wet falls. Wisps are camera-facing soft sprites timed in the shader
 * (1 instanced draw), lit by the sun's colour. Off on Low / battery saver, in rain / fog / at night, and with
 * `?rainsteam=0`; `window.__tfRainsteam` = {stats, k(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { forNearBuildings } from './eavedrips';
import { roofOf } from './roofrain';
import { forNearCrowns } from './canopydrip';
import { RS2, groundSpots, hs, rainsteamOff, steamK } from './rainsteam-model';

const VERT = /* glsl */ `
attribute vec3 aP;
attribute float aSeed;
attribute float aGround;
uniform float uTime;
uniform vec2 uDir;
uniform float uWind;
varying vec2 vQ;
varying float vA;
varying float vSeed;
varying float vG;
void main(){
  vQ = position.xy; vSeed = aSeed; vG = aGround;
  float k = fract(uTime/${RS2.life.toFixed(1)} + aSeed);
  float riseM = mix(${RS2.rise.toFixed(2)}, ${RS2.groundRise.toFixed(2)}, aGround);
  float rise = riseM*(1. - (1. - k)*(1. - k));
  float s1 = mix(${RS2.size1.toFixed(2)}, ${RS2.groundSize.toFixed(2)}, aGround);
  float size = ${RS2.size0.toFixed(2)} + (s1 - ${RS2.size0.toFixed(2)})*k;
  vA = smoothstep(0., .35, k)*(1. - smoothstep(.5, 1., k));
  float curl = sin(uTime*.7 + aSeed*31.)*.25*k;
  vec2 dr = uDir*(${RS2.drift.toFixed(2)}*k*(.4 + uWind)) + vec2(-uDir.y, uDir.x)*curl;
  vec4 mv = viewMatrix*vec4(aP + vec3(dr.x, rise + size*.35, dr.y), 1.);
  mv.xy += position.xy*size*.5*vec2(1., mix(1., .6, aGround));
  gl_Position = projectionMatrix*mv;
}`;

const FRAG = /* glsl */ `
uniform float uK;
uniform vec3 sunColor, bottomColor;
varying vec2 vQ;
varying float vA;
varying float vSeed;
varying float vG;
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  float a = fract(sin(dot(i, vec2(127.1, 311.7)))*43758.5453), b = fract(sin(dot(i + vec2(1., 0.), vec2(127.1, 311.7)))*43758.5453);
  float c = fract(sin(dot(i + vec2(0., 1.), vec2(127.1, 311.7)))*43758.5453), d = fract(sin(dot(i + vec2(1., 1.), vec2(127.1, 311.7)))*43758.5453);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
void main(){
  float r = length(vQ);
  float wisp = .55 + .45*n2(vQ*2.2 + vSeed*17.); // ragged, not a disc
  float a = exp(-r*r*2.6)*wisp*vA*uK*${RS2.alpha.toFixed(3)}*mix(1., ${RS2.groundA.toFixed(2)}, vG);
  if (a < .003) discard;
  vec3 col = mix(bottomColor, vec3(1.), .55)*.6 + sunColor*.45;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

type Src = { x: number; y: number; z: number; seed: number; ground: number };
type Stats = { off: boolean; on: boolean; k: number; roofs: number; crowns: number; ground: number; wisps: number; scanMs: number; draws: number };
export type RainSteam = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void };

export function createRainSteam(): RainSteam {
  const off = typeof location !== 'undefined' && rainsteamOff(location.search);
  const stats: Stats = { off, on: false, k: 0, roofs: 0, crowns: 0, ground: 0, wisps: 0, scanMs: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfRainsteam: unknown }).__tfRainsteam = { stats, k: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(RS2.maxWisps * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const aS = new THREE.InstancedBufferAttribute(new Float32Array(RS2.maxWisps), 1).setUsage(THREE.DynamicDrawUsage);
  const aG = new THREE.InstancedBufferAttribute(new Float32Array(RS2.maxWisps), 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aP', aP);
  geo.setAttribute('aSeed', aS);
  geo.setAttribute('aGround', aG);
  geo.instanceCount = 0;
  const sh = lakeOverlay().shared;
  const U: Record<string, THREE.IUniform> = { uTime: fx.time, uDir: windU.dir, uWind: windU.str, uK: { value: 0 }, sunColor: sh.sunColor!, bottomColor: sh.bottomColor! };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false }));
  mesh.name = 'rainsteam';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.renderOrder = 4; // after water and the other weather sprites

  const roofCache = new Map<THREE.Object3D, Src[]>();
  const crownCache = new Map<string, Src[]>();
  let scanAt = 0;
  let hctx: { key: string; heightAt: (x: number, z: number) => number } | null = null;
  const cam = new THREE.Vector3();

  const scan = (st: GameState, scene: THREE.Scene) => {
    const t0 = performance.now();
    const key = `${st.seed}|${st.mapId}|${st.worldV}`;
    if (!hctx || hctx.key !== key) { hctx = { key, heightAt: createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1).heightAt }; roofCache.clear(); crownCache.clear(); }
    const src: Src[] = [];
    const liveR = new Set<THREE.Object3D>(), liveC = new Set<string>();
    let roofs = 0, crowns = 0, ground = 0;
    forNearBuildings(scene, cam, RS2.nearM, (holder, level) => {
      liveR.add(level);
      let r = roofCache.get(level);
      if (!r) {
        r = roofOf(holder, level).filter((_, i) => i % RS2.roofEvery === 0).map((p) => ({ x: p.x, y: p.y, z: p.z, seed: p.seed, ground: 0 }));
        roofCache.set(level, r);
      }
      if (r.length) roofs++;
      src.push(...r);
    });
    forNearCrowns(scene, cam, RS2.nearM, (b, k) => {
      liveC.add(k);
      let c = crownCache.get(k);
      if (!c) {
        c = [];
        const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rx = (b.max.x - b.min.x) * 0.3, rz = (b.max.z - b.min.z) * 0.3;
        const seed = hs(cx * 1.3 + cz * 2.9);
        for (let i = 0; i < RS2.perCrown; i++) {
          const a = hs(seed * 50 + i) * Math.PI * 2;
          c.push({ x: cx + Math.cos(a) * rx, y: b.max.y - (b.max.y - b.min.y) * 0.15, z: cz + Math.sin(a) * rz, seed: hs(seed * 9 + i * 3.1), ground: 0 });
        }
        crownCache.set(k, c);
      }
      crowns++;
      src.push(...c);
    });
    for (const k of roofCache.keys()) if (!liveR.has(k)) roofCache.delete(k);
    for (const k of crownCache.keys()) if (!liveC.has(k)) crownCache.delete(k);
    for (const g of groundSpots(cam.x, cam.z)) {
      src.push({ x: g.x, y: hctx.heightAt(g.x, g.z) + 0.05, z: g.z, seed: g.seed, ground: 1 });
      ground++;
    }
    if (src.length > RS2.maxWisps) src.sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z));
    const n = Math.min(src.length, RS2.maxWisps);
    for (let i = 0; i < n; i++) { const p = src[i]!; aP.setXYZ(i, p.x, p.y, p.z); aS.setX(i, p.seed); aG.setX(i, p.ground); }
    geo.instanceCount = n;
    aP.needsUpdate = aS.needsUpdate = aG.needsUpdate = true;
    Object.assign(stats, { roofs, crowns, ground, wisps: n, scanMs: +(performance.now() - t0).toFixed(1) });
  };

  return {
    stats,
    update(st, scene, camera) {
      if (!mesh.parent) scene.add(mesh);
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const sunY = (sh.sunDir?.value as THREE.Vector3 | undefined)?.y ?? 1;
      const k = allowed ? (forced ?? steamK(fx.wet.value, fx.rain.value, fx.day.value, sunY, st.weather)) : 0;
      stats.k = +k.toFixed(3);
      if (k < 0.01) { mesh.visible = false; stats.on = false; stats.draws = 0; return; }
      camera.getWorldPosition(cam);
      const now = performance.now() / 1000;
      if (now >= scanAt) { scanAt = now + 2; scan(st, scene); }
      U.uK!.value = k;
      U.sunColor = sh.sunColor!;
      U.bottomColor = sh.bottomColor!;
      mesh.visible = geo.instanceCount > 0;
      stats.on = mesh.visible;
      stats.draws = mesh.visible ? 1 : 0;
    },
  };
}
