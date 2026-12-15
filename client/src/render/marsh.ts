/**
 * GFX-MARSH (LIVEOPS; placement in marsh-model.ts, ground rules in marsh-env.ts, art in marsh-art.ts): wet ground on
 * v2 Moontrail worlds. M1: flat low ground by the lake and the rivers turns to marsh: a darker ground of wet moss and
 * peat, sedge tussocks (swaying in the world wind like the grass), and dark standing pools that mirror the sky with
 * soft edges and a faint shiver of wind on them. Computed once per world; what lies within MARSH.reach[quality] of
 * the camera is refilled on MOVE_M moves; 3 instanced draws. None on Low or battery saver; ?marsh=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { MARSH, cellTussocks, marshOn, marshPools, wetCells, type Pool, type Tussock, type WetCell } from './marsh-model.ts';
import { marshEnv } from './marsh-env.ts';
import { tussockGeometry, wetGroundGeometry } from './marsh-art.ts';
import { windU } from './wind.ts';
import { fx } from './fx.ts';

const CAP = { tussock: 900, ground: 900, pool: 80 } as const;
const MOVE_M = 8;

const POOL_VERT = /* glsl */ `
  varying vec2 vP;
  varying vec3 vW;
  #include <fog_pars_vertex>
  void main() {
    vP = position.xz;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const POOL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  uniform vec3 uSky;
  uniform vec2 uWind;
  uniform float uWindStr;
  varying vec2 vP;
  varying vec3 vW;
  #include <fog_pars_fragment>
  float pH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float pN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(pH(i), pH(i + vec2(1.0, 0.0)), u.x), mix(pH(i + vec2(0.0, 1.0)), pH(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main() {
    // a ragged rim: the pool's edge wanders, and fades through a band of wet peat
    float ang = atan(vP.y, vP.x);
    float rim = 0.82 + 0.14 * pN(vec2(ang * 2.2, 3.7)) + 0.06 * pN(vec2(ang * 6.0, 1.3));
    float d = length(vP) / rim;
    float water = smoothstep(1.0, 0.82, d);
    float peat = smoothstep(1.12, 0.92, d) * (1.0 - water);
    if (water + peat < 0.02) discard;
    // dark peaty water mirroring the sky: steeper views see the dark, grazing views the sky
    vec3 toCam = normalize(cameraPosition - vW);
    float fres = 0.06 + 0.5 * pow(1.0 - max(toCam.y, 0.0), 4.0);
    // a faint shiver of wind on the surface breaks the mirror a little
    vec2 q = vW.xz * 1.6 - uWind * uTime * (0.6 + uWindStr);
    float ripple = (pN(q) - 0.5) * (0.15 + 0.35 * uWindStr);
    vec3 dark = vec3(0.05, 0.05, 0.035);
    vec3 sky = uSky * (0.22 + 0.5 * uDay);
    vec3 c = mix(dark, sky, clamp(fres + ripple, 0.0, 1.0));
    vec3 mud = vec3(0.16, 0.14, 0.09) * (0.35 + 0.65 * uDay);
    c = mix(mud, c, water / max(water + peat, 1e-3));
    gl_FragColor = vec4(c, max(water * 0.92, peat * 0.7));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export class Marsh {
  /** For specs (window.__tfMarsh). */
  readonly info = { on: true, reach: 0, hidden: false, cells: [] as WetCell[], pools: [] as Pool[], tussocks: 0, shown: { tussock: 0, ground: 0, pool: 0 } };
  private readonly root = new THREE.Group();
  private readonly tus: THREE.InstancedMesh;
  private readonly ground: THREE.InstancedMesh;
  private readonly pool: THREE.InstancedMesh;
  private all: Tussock[] = [];
  private readonly u = { uTime: fx.time, uDay: { value: 1 }, uSky: { value: new THREE.Color(0xa8c8e0) }, uWind: windU.dir, uWindStr: windU.str };
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = marshOn(search);
    this.root.name = 'tf-marsh';
    // sedge bends with the world wind, more at the tips (the uniforms the grass reads)
    const tMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    tMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust, uTfSway: windU.sway });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nuniform float uTfSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    mat3 im = mat3(instanceMatrix);
    vec3 wl = transpose(im) * vec3(uTfWind.x, 0.0, uTfWind.y) / dot(im[0], im[0]);
    float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
    float lean = 0.1 * uTfStr + 0.14 * uTfGust + 0.05 * sin(uTfTime * 2.3 + ph) * (0.4 + uTfStr);
    float h = clamp(transformed.y / 0.8, 0.0, 1.3);
    transformed += wl * lean * h * h * uTfSway;
  }
  #endif`);
    };
    tMat.customProgramCacheKey = () => 'tf-marsh-sedge';
    this.tus = new THREE.InstancedMesh(tussockGeometry(), tMat, CAP.tussock);
    const gMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.ground = new THREE.InstancedMesh(wetGroundGeometry(), gMat, CAP.ground);
    this.ground.renderOrder = -1;
    const pMat = new THREE.ShaderMaterial({
      vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, transparent: true, depthWrite: false, fog: true,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...this.u },
    });
    const disc = new THREE.CircleGeometry(1.12, 36);
    disc.rotateX(-Math.PI / 2);
    this.pool = new THREE.InstancedMesh(disc, pMat, CAP.pool);
    this.pool.renderOrder = 0;
    for (const m of [this.tus, this.ground, this.pool]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = m === this.tus || m === this.ground;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfMarsh?: unknown }).__tfMarsh = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      const env = marshEnv(st);
      this.info.cells = env ? wetCells(env) : [];
      this.info.pools = marshPools(this.info.cells, st.seed);
      this.all = this.info.cells.flatMap((c) => cellTussocks(c, st.seed, this.info.pools));
      this.info.tussocks = this.all.length;
      this.last.reach = -1;
    }
    const t = ((st.timeOfDay % 1) + 1) % 1;
    this.u.uDay.value = Math.max(0.12, Math.min(1, (0.5 - Math.abs(t - 0.5)) * 6 - 0.6));
    const reach = this.info.cells.length && !st.batterySaver && !this.info.hidden ? MARSH.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const near = (x: number, z: number) => Math.hypot(x - cam.x, z - cam.z) <= reach;
    let nt = 0, ng = 0, np = 0;
    for (const c of this.info.cells) {
      if (ng >= CAP.ground || !near(c.x, c.z)) continue;
      this.dummy.position.set(c.x, h(c.x, c.z) + 0.02, c.z);
      this.dummy.rotation.set(0, (c.cx * 7 + c.cz * 3) % 6, 0);
      const r = MARSH.cell * (0.55 + 0.4 * c.wet);
      this.dummy.scale.set(r, 1, r);
      this.dummy.updateMatrix();
      this.ground.setMatrixAt(ng, this.dummy.matrix);
      const k = 1.0 - 0.3 * c.wet;
      this.ground.setColorAt(ng++, this.col.setRGB(k, k, k));
    }
    for (const p of this.info.pools) {
      if (np >= CAP.pool || !near(p.x, p.z)) continue;
      this.dummy.position.set(p.x, h(p.x, p.z) + 0.05, p.z);
      this.dummy.rotation.set(0, p.yaw, 0);
      this.dummy.scale.set(p.r * p.stretch, 1, p.r);
      this.dummy.updateMatrix();
      this.pool.setMatrixAt(np++, this.dummy.matrix);
    }
    for (const q of this.all) {
      if (nt >= CAP.tussock || !near(q.x, q.z)) continue;
      this.dummy.position.set(q.x, h(q.x, q.z) - 0.04, q.z);
      this.dummy.rotation.set(0, q.yaw, 0);
      this.dummy.scale.setScalar(q.s);
      this.dummy.updateMatrix();
      this.tus.setMatrixAt(nt, this.dummy.matrix);
      const v = 0.85 + 0.3 * q.tint;
      this.tus.setColorAt(nt++, this.col.setRGB(v, v * (0.95 + 0.1 * q.tint), v * 0.9));
    }
    this.tus.count = nt;
    this.ground.count = ng;
    this.pool.count = np;
    for (const m of [this.tus, this.ground, this.pool]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { tussock: nt, ground: ng, pool: np };
  }
}
