/**
 * GFX-MIST (LIVEOPS; rules in mist-model.ts, the water in mist-env.ts): visible mist on the v2 lake and rivers —
 * thickest around sunrise, burning off as the sun climbs, a lighter band in the evening, everywhere in fog, thicker
 * on soaked ground, torn up by wind and cleared by a storm. Each sheet is three stacked soft discs a metre apart just
 * above the water, their alpha from a drifting value-noise in world space (it moves downwind), fading at the rim, near
 * the camera (never a wall on the screen) and toward the reach. One transparent InstancedMesh (1 draw), coloured from
 * the scene fog so it sits in the same air. None on Low or battery saver; ?mist=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { MIST, mistLevel, mistOn, waterSheets, type MistSheet } from './mist-model.ts';
import { mistEnv } from './mist-env.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';

const CAP = 600;
const MOVE_M = 12;
const SEG = 20;

function sheetGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], layer: number[] = [], rad: number[] = [], idx: number[] = [];
  for (let l = 0; l < MIST.layers; l++) {
    const base = pos.length / 3;
    const y = l * MIST.layerStep;
    pos.push(0, y, 0); layer.push(l); rad.push(0);
    for (let r = 1; r <= 2; r++) for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, rr = r / 2;
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); layer.push(l); rad.push(rr);
    }
    for (let i = 0; i < SEG; i++) idx.push(base, base + 1 + ((i + 1) % SEG), base + 1 + i);
    for (let i = 0; i < SEG; i++) {
      const a0 = base + 1 + i, a1 = base + 1 + ((i + 1) % SEG), b0 = a0 + SEG, b1 = a1 + SEG;
      idx.push(a0, a1, b1, a0, b1, b0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLayer', new THREE.Float32BufferAttribute(layer, 1));
  g.setAttribute('aRad', new THREE.Float32BufferAttribute(rad, 1));
  g.setIndex(idx);
  return g;
}

const VERT = /* glsl */ `
attribute float aLayer;
attribute float aRad;
attribute float aPhase;
varying vec3 vWorld;
varying float vLayer;
varying float vRad;
varying float vPhase;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vLayer = aLayer;
  vRad = aRad;
  vPhase = aPhase;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uWind;
uniform float uLevel;
uniform vec3 uColor;
uniform vec3 uCam;
uniform float uReach;
uniform float uNear;
varying vec3 vWorld;
varying float vLayer;
varying float vRad;
varying float vPhase;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.15 * vnoise(p * 4.3 + 1.3); }
void main() {
  // drifting downwind, each layer a little faster than the one below
  vec2 drift = uWind * uTime * (0.35 + 0.25 * vLayer);
  float n = fbm((vWorld.xz - drift) * 0.05 + vPhase * 9.0 + vLayer * 4.1);
  float wisp = smoothstep(0.22, 0.68, n);
  float rim = 1.0 - smoothstep(0.45, 1.0, vRad);
  float d = distance(vWorld, uCam);
  float nearF = smoothstep(uNear * 0.35, uNear, d);
  float farF = 1.0 - smoothstep(uReach * 0.7, uReach, d);
  float layerA = vLayer < 0.5 ? 0.95 : vLayer < 1.5 ? 0.65 : 0.4;
  float a = uLevel * wisp * rim * nearF * farF * layerA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, min(a * 1.5, 0.88));
}`;

export class Mist {
  /** For specs (window.__tfMist). */
  readonly info = { on: true, reach: 0, level: 0, sheets: 0, shown: 0, hidden: false, all: [] as MistSheet[] };
  private readonly mesh: THREE.InstancedMesh | null = null;
  private readonly mat: THREE.ShaderMaterial | null = null;
  private readonly phase: THREE.InstancedBufferAttribute | null = null;
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly white = new THREE.Color(0xffffff);
  private readonly warm = new THREE.Color(0xffd9b0);

  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = mistOn(search);
    if (!this.info.on) return;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: fx.time,
        uWind: windU.dir,
        uLevel: { value: 0 },
        uColor: { value: new THREE.Color(0xdde4ea) },
        uCam: { value: new THREE.Vector3() },
        uReach: { value: 300 },
        uNear: { value: MIST.nearFade },
      },
    });
    const g = sheetGeometry();
    this.phase = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1);
    g.setAttribute('aPhase', this.phase);
    this.mesh = new THREE.InstancedMesh(g, this.mat, CAP);
    this.mesh.name = 'tf-mist';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 5; // after the water and the ground
    this.mesh.raycast = () => undefined;
    scene.add(this.mesh);
    (window as unknown as { __tfMist?: unknown }).__tfMist = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.mesh || !this.mat) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      const env = mistEnv(st);
      this.info.all = env ? waterSheets(env) : [];
      this.info.sheets = this.info.all.length;
      this.last.reach = -1;
    }
    const reach = this.info.all.length && !st.batterySaver && !this.info.hidden ? MIST.reach[st.quality] ?? 0 : 0;
    const level = reach ? mistLevel(st.timeOfDay, st.weather, windU.str.value, fx.wet.value) : 0;
    this.info.reach = reach;
    this.info.level = level;
    this.mesh.visible = level > 0.02;
    if (!this.mesh.visible) return;
    const u = this.mat.uniforms;
    u.uLevel!.value = level;
    u.uReach!.value = reach;
    (u.uCam!.value as THREE.Vector3).copy(cam);
    // the colour of the air: the scene's fog, lifted toward white, warmed by a low sun
    const c = u.uColor!.value as THREE.Color;
    const fog = (this.scene.fog as THREE.Fog | null)?.color;
    c.copy(fog ?? this.white).lerp(this.white, 0.4);
    const d = ((st.timeOfDay % 1) + 1) % 1;
    const low = Math.max(0, 1 - Math.abs(d - 0.27) / 0.06) + Math.max(0, 1 - Math.abs(d - 0.76) / 0.05);
    c.lerp(this.warm, Math.min(0.35, low * 0.35));
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    const near = this.info.all
      .map((s) => ({ s, d: Math.hypot(s.x - cam.x, s.z - cam.z) }))
      .filter((q) => q.d - q.s.r < reach)
      .sort((a, b) => a.d - b.d)
      .slice(0, CAP);
    near.forEach(({ s }, i) => {
      this.dummy.position.set(s.x, s.y + 0.35, s.z);
      this.dummy.rotation.set(0, s.phase * Math.PI * 2, 0);
      this.dummy.scale.set(s.r, 1, s.r);
      this.dummy.updateMatrix();
      this.mesh!.setMatrixAt(i, this.dummy.matrix);
      this.phase!.setX(i, s.phase);
    });
    this.mesh.count = near.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.phase!.needsUpdate = true;
    this.info.shown = near.length;
  }
}
