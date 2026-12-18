/**
 * GFX-ROOFRAIN (LIVEOPS) — «rain on the roofs». Rules and numbers: roofrain-model.ts.
 * R1: every roof near the camera (the same near-building scan as GFX-EAVEDRIPS: builds.ts 'build-holder' groups, read
 * only) is sampled once by downward rays on a grid; in rain each roof cell bursts, again and again, into a crown of
 * tiny droplets that bounce up and fall back (timed in the shader, the impact point wandering inside its cell); in a
 * storm a faint spray haze hangs over the roofs. R2: under each eave (the GFX-EAVEDRIPS eave points) the ground gets
 * a darker drip-line strip that comes with the rain and outlasts the ground's own soak (fx.wet).
 * 2 instanced draws. Off on Low / battery saver, when dry, and with `?roofrain=0`; `window.__tfRoofrain` = {stats, rain(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { lakeOverlay } from './lake-overlay';
import { eavesOf, forNearBuildings, levelBox } from './eavedrips';
import { RR, burstPeriod, dripLineK, hazeK, hash1, isRoof, roofGrid, roofrainOff } from './roofrain-model';

const HASH = /* glsl */ `float rrH(float n){ return fract(sin(n*12.9898)*43758.5453); }`;

const BURST_VERT = /* glsl */ `
attribute vec3 aP;
attribute float aSeed;
attribute float aI;
uniform float uTime, uPeriod;
varying vec2 vQ;
varying float vA;
${HASH}
void main(){
  vQ = position.xy;
  if (uPeriod > 1e3) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float c = uTime/uPeriod + aSeed;
  float cyc = floor(c);
  float tt = (c - cyc)*uPeriod;
  if (tt > ${RR.life.toFixed(3)}) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float jx = (rrH(cyc*1.7 + aSeed*91.) - .5)*${RR.jitter.toFixed(3)};
  float jz = (rrH(cyc*3.1 + aSeed*53.) - .5)*${RR.jitter.toFixed(3)};
  float a = (aI/${RR.drops.toFixed(1)} + rrH(cyc + aSeed*17.))*6.2831853;
  float vu = ${RR.up.toFixed(3)}*(.7 + .3*rrH(cyc*5. + aI + aSeed));
  vec3 p = aP + vec3(jx + cos(a)*${RR.out.toFixed(3)}*tt, vu*tt - .5*${RR.g.toFixed(2)}*tt*tt, jz + sin(a)*${RR.out.toFixed(3)}*tt);
  vA = 1. - tt/${RR.life.toFixed(3)};
  vec4 mv = viewMatrix*vec4(p, 1.);
  mv.xy += position.xy*${RR.size.toFixed(4)};
  gl_Position = projectionMatrix*mv;
}`;

const BURST_FRAG = /* glsl */ `
uniform vec3 bottomColor;
uniform float uDay;
varying vec2 vQ;
varying float vA;
void main(){
  float a = (1. - smoothstep(.3, 1., length(vQ)))*.8*vA;
  if (a < .01) discard;
  gl_FragColor = vec4(mix(bottomColor, vec3(1.), .6)*(.3 + .7*uDay), a);
  #include <colorspace_fragment>
}`;

// kind 0: storm spray haze over a roof (camera-facing); kind 1: a drip-line patch flat on the ground under an eave.
const LOW_VERT = /* glsl */ `
attribute vec3 aP;
attribute float aKind;
attribute float aSeed;
uniform float uTime;
varying vec2 vQ;
varying float vKind;
varying float vSeed;
void main(){
  vQ = position.xy; vKind = aKind; vSeed = aSeed;
  vec4 mv;
  if (aKind < .5) {
    mv = viewMatrix*vec4(aP + vec3(0., ${(RR.hazeSize * 0.25).toFixed(3)}, 0.), 1.);
    mv.xy += position.xy*${(RR.hazeSize / 2).toFixed(3)}*(.85 + .15*sin(uTime*1.3 + aSeed*40.));
  } else {
    mv = viewMatrix*vec4(aP + vec3(position.x, 0., position.y)*${(RR.lineW / 2).toFixed(3)}, 1.);
  }
  gl_Position = projectionMatrix*mv;
}`;

const LOW_FRAG = /* glsl */ `
uniform vec3 bottomColor;
uniform float uDay, uHaze, uLine;
varying vec2 vQ;
varying float vKind;
varying float vSeed;
void main(){
  float r = length(vQ);
  if (vKind < .5) {
    float a = exp(-r*r*3.)*${RR.hazeA.toFixed(3)}*uHaze;
    if (a < .003) discard;
    gl_FragColor = vec4(mix(bottomColor, vec3(1.), .5)*(.3 + .7*uDay), a);
  } else {
    float a = (1. - smoothstep(.45, 1., r))*${RR.lineDark.toFixed(3)}*uLine*(.8 + .2*fract(vSeed*7.));
    if (a < .01) discard;
    gl_FragColor = vec4(0., 0., 0., a); // soaked soil: darker than the rest of the wet ground
  }
  #include <colorspace_fragment>
}`;

type Pt = { x: number; y: number; z: number; seed: number };
type Roof = { roof: Pt[]; line: Pt[] };
type Stats = { off: boolean; on: boolean; buildings: number; cells: number; bursts: number; haze: number; lines: number; rain: number; period: number; line: number; scanMs: number; draws: number };
export type RoofRain = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void };

const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);

/** The roof cells of one building's shown full model (world space, just above the roof). */
export function roofOf(holder: THREE.Object3D, level: THREE.Object3D): Pt[] {
  const box = levelBox(holder, level);
  if (!box) return [];
  const out: Pt[] = [];
  const o = new THREE.Vector3();
  const baseY = holder.matrixWorld.elements[13]!;
  for (const [lx, lz] of roofGrid(box.min.x, box.max.x, box.min.z, box.max.z)) {
    o.set(lx, box.max.y + 1, lz).applyMatrix4(holder.matrixWorld);
    ray.set(o, down);
    ray.far = box.max.y - box.min.y + 1.5;
    const hit = ray.intersectObject(level, true)[0];
    if (!hit || !isRoof(hit.point.y - baseY - box.min.y)) continue;
    out.push({ x: hit.point.x, y: hit.point.y + 0.01, z: hit.point.z, seed: hash1(hit.point.x * 7.13 + hit.point.z * 3.71) });
    if (out.length >= RR.perBuilding) break;
  }
  return out;
}

const inst = (n: number, size: number) => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
const quad = (g: THREE.InstancedBufferGeometry) => {
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
};

export function createRoofRain(): RoofRain {
  const off = typeof location !== 'undefined' && roofrainOff(location.search);
  const stats: Stats = { off, on: false, buildings: 0, cells: 0, bursts: 0, haze: 0, lines: 0, rain: 0, period: 0, line: 0, scanMs: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfRoofrain: unknown }).__tfRoofrain = { stats, rain: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };

  const sh = lakeOverlay().shared;
  // R1 bursts: one instance per droplet (roof cell × RR.drops).
  const bg = new THREE.InstancedBufferGeometry();
  quad(bg);
  bg.setAttribute('aP', inst(RR.maxBursts * RR.drops, 3));
  bg.setAttribute('aSeed', inst(RR.maxBursts * RR.drops, 1));
  bg.setAttribute('aI', inst(RR.maxBursts * RR.drops, 1));
  const BU: Record<string, THREE.IUniform> = { uTime: fx.time, uPeriod: { value: 1e9 }, uDay: fx.day, bottomColor: sh.bottomColor! };
  const bursts = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: BU, vertexShader: BURST_VERT, fragmentShader: BURST_FRAG, transparent: true, depthWrite: false, fog: false }));
  // Haze + drip lines.
  const lg = new THREE.InstancedBufferGeometry();
  quad(lg);
  const LMAX = RR.maxBursts;
  lg.setAttribute('aP', inst(LMAX, 3));
  lg.setAttribute('aKind', inst(LMAX, 1));
  lg.setAttribute('aSeed', inst(LMAX, 1));
  const LU: Record<string, THREE.IUniform> = { uTime: fx.time, uDay: fx.day, uHaze: { value: 0 }, uLine: { value: 0 }, bottomColor: sh.bottomColor! };
  const low = new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: LU, vertexShader: LOW_VERT, fragmentShader: LOW_FRAG, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (const [m, n] of [[bursts, 'roofrain-bursts'], [low, 'roofrain-low']] as const) {
    m.name = n;
    m.frustumCulled = false;
    m.raycast = () => {};
    m.visible = false;
  }
  low.renderOrder = 1;

  const cache = new Map<THREE.Object3D, Roof>();
  let scanAt = 0;
  let hctx: { key: string; heightAt: (x: number, z: number) => number } | null = null;
  const cam = new THREE.Vector3();

  const scan = (st: GameState, scene: THREE.Scene) => {
    const t0 = performance.now();
    const key = `${st.seed}|${st.mapId}|${st.worldV}`;
    if (!hctx || hctx.key !== key) { hctx = { key, heightAt: createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1).heightAt }; cache.clear(); }
    const live = new Set<THREE.Object3D>();
    const near: Roof[] = [];
    forNearBuildings(scene, cam, RR.nearM, (holder, level) => {
      live.add(level);
      let r = cache.get(level);
      if (!r) {
        const line = eavesOf(holder, level, hctx!.heightAt).map((d) => ({ x: d.x, y: d.y - d.h + 0.03, z: d.z, seed: d.seed }));
        r = { roof: roofOf(holder, level), line };
        cache.set(level, r);
      }
      if (r.roof.length || r.line.length) near.push(r);
    });
    for (const k of cache.keys()) if (!live.has(k)) cache.delete(k);
    const bP = bg.getAttribute('aP') as THREE.InstancedBufferAttribute, bS = bg.getAttribute('aSeed') as THREE.InstancedBufferAttribute, bI = bg.getAttribute('aI') as THREE.InstancedBufferAttribute;
    const lP = lg.getAttribute('aP') as THREE.InstancedBufferAttribute, lK = lg.getAttribute('aKind') as THREE.InstancedBufferAttribute, lS = lg.getAttribute('aSeed') as THREE.InstancedBufferAttribute;
    let nb = 0, nl = 0, cells = 0, haze = 0, lines = 0;
    for (const r of near) {
      for (let i = 0; i < r.roof.length; i++) {
        const p = r.roof[i]!;
        if (cells < RR.maxBursts) {
          for (let k = 0; k < RR.drops; k++, nb++) { bP.setXYZ(nb, p.x, p.y, p.z); bS.setX(nb, p.seed); bI.setX(nb, k); }
          cells++;
        }
        if (i % RR.hazeEvery === 0 && nl < LMAX) { lP.setXYZ(nl, p.x, p.y, p.z); lK.setX(nl, 0); lS.setX(nl, p.seed); nl++; haze++; }
      }
      for (const p of r.line) if (nl < LMAX) { lP.setXYZ(nl, p.x, p.y, p.z); lK.setX(nl, 1); lS.setX(nl, p.seed); nl++; lines++; }
    }
    bg.instanceCount = nb;
    lg.instanceCount = nl;
    for (const a of [bP, bS, bI, lP, lK, lS]) a.needsUpdate = true;
    Object.assign(stats, { buildings: near.length, cells, bursts: nb, haze, lines, scanMs: +(performance.now() - t0).toFixed(1) });
  };

  return {
    stats,
    update(st, scene, camera) {
      if (!bursts.parent) { scene.add(bursts); scene.add(low); }
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const rain = allowed ? (forced ?? fx.rain.value) : 0;
      const line = allowed ? dripLineK(rain, forced ?? fx.wet.value) : 0;
      const period = burstPeriod(rain);
      stats.rain = +rain.toFixed(3);
      stats.period = Number.isFinite(period) ? +period.toFixed(3) : -1;
      stats.line = +line.toFixed(3);
      if (!Number.isFinite(period) && line < 0.01) { bursts.visible = low.visible = false; stats.on = false; stats.draws = 0; return; }
      camera.getWorldPosition(cam);
      const now = performance.now() / 1000;
      if (now >= scanAt) { scanAt = now + 2; scan(st, scene); }
      BU.uPeriod!.value = Number.isFinite(period) ? period : 1e9;
      LU.uHaze!.value = hazeK(rain);
      LU.uLine!.value = line;
      bursts.visible = Number.isFinite(period) && bg.instanceCount > 0;
      low.visible = lg.instanceCount > 0;
      stats.on = bursts.visible || low.visible;
      stats.draws = (bursts.visible ? 1 : 0) + (low.visible ? 1 : 0);
    },
  };
}
