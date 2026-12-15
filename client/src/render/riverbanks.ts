/**
 * GFX-RIVERBANKS (LIVEOPS; placement in riverbanks-model.ts / riverbanks-env.ts, art in riverbanks-art.ts): the v2
 * rivers get boulders breaking the surface — each with an animated foam collar and a wake streaming downstream (faster
 * and whiter where the river falls steeply) — and gravel bars on the inside of their bends. Everything is computed once
 * per world; one InstancedMesh per kind (3 draws) holds what lies within BANKS.reach[quality] of the camera, refilled
 * when the camera has moved a few metres. R2: rush clumps (swaying) along calm water, stones on the banks of fast water,
 * driftwood snags on the outside of the bends (3 more draws). R3: shingle, stones and washed-up driftwood round the lake. None on Low graphics or battery saver. ?riverbanks=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { BANKS, bankThings, lakeShore, boulders, gravelBars, riverbanksOn, type BankKind, type BankThing, type Boulder, type GravelBar } from './riverbanks-model.ts';
import { bankEnv } from './riverbanks-env.ts';
import { bankStoneGeometry, barGeometry, boulderGeometry, foamGeometry, rushGeometry, snagGeometry } from './riverbanks-art.ts';
import { windU } from './wind.ts';
import { fx } from './fx.ts';

const CAP = { boulder: 200, bar: 40, rush: 500, bankstone: 360, snag: 30 } as const;
const MOVE_M = 8;

const FOAM_VERT = /* glsl */ `
  attribute float aFoam;
  varying vec2 vP;
  varying float vFoam;
  void main() {
    vP = position.xz;
    vFoam = aFoam;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const FOAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  varying vec2 vP;
  varying float vFoam;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main() {
    float speed = 0.8 + 2.2 * vFoam;
    float d = length(vP);
    // the collar: churned water hugging the stone, broken up by fast noise
    float collar = smoothstep(1.75, 1.1, d) * step(0.95, d) * (0.65 + 0.35 * vn(vec2(atan(vP.x, vP.y) * 3.0, d * 4.0 - uTime * speed * 1.6)));
    // the pressure wave upstream: a thin bright arc
    float bow = smoothstep(0.18, 0.0, abs(d - 1.25)) * smoothstep(0.2, -0.6, vP.y) * 0.6;
    // the wake: a widening V of streaks carried downstream, fading out
    float z = vP.y;
    float half_ = 0.9 + z * 0.2;
    float inV = smoothstep(half_, half_ * 0.55, abs(vP.x)) * step(0.4, z);
    float streak = vn(vec2(vP.x * 4.5, z * 1.3 - uTime * speed * 2.2)) * vn(vec2(vP.x * 9.0 + 3.0, z * 2.6 - uTime * speed * 3.1));
    float wake = inV * smoothstep(0.12, 0.4, streak) * smoothstep(7.2, 0.8, z);
    float a = max(collar, max(bow, wake)) * (0.5 + 0.5 * vFoam);
    if (a < 0.02) discard;
    vec3 c = mix(vec3(0.55, 0.62, 0.66), vec3(0.93, 0.96, 0.98), uDay);
    gl_FragColor = vec4(c, min(1.0, a * 1.05));
  }
`;

export class Riverbanks {
  /** For specs (window.__tfRiverbanks). */
  readonly info = { on: true, reach: 0, hidden: false, boulders: [] as Boulder[], bars: [] as GravelBar[], banks: [] as BankThing[], shown: { boulder: 0, bar: 0, rush: 0, bankstone: 0, snag: 0 } };
  private readonly root = new THREE.Group();
  private readonly stone: THREE.InstancedMesh;
  private readonly foam: THREE.InstancedMesh;
  private readonly bar: THREE.InstancedMesh;
  private readonly foamAttr: THREE.InstancedBufferAttribute;
  /** R2: rushes (they sway), bank stones, driftwood snags */
  private readonly bank = new Map<BankKind, THREE.InstancedMesh>();
  private readonly u = { uTime: fx.time, uDay: { value: 1 } };
  private key = '';
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, search: string) {
    this.info.on = riverbanksOn(search);
    this.root.name = 'tf-riverbanks';
    this.stone = new THREE.InstancedMesh(boulderGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 }), CAP.boulder);
    const foamMat = new THREE.ShaderMaterial({ vertexShader: FOAM_VERT, fragmentShader: FOAM_FRAG, uniforms: this.u, transparent: true, depthWrite: false });
    this.foam = new THREE.InstancedMesh(foamGeometry(), foamMat, CAP.boulder);
    this.foamAttr = new THREE.InstancedBufferAttribute(new Float32Array(CAP.boulder), 1);
    this.foam.geometry.setAttribute('aFoam', this.foamAttr);
    this.foam.renderOrder = 2; // after the river ribbon
    this.bar = new THREE.InstancedMesh(barGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), CAP.bar);
    this.bar.renderOrder = -1;
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    // rushes bend with the world wind, more at the tip (the same uniforms the grass reads)
    const rushMat = solid.clone();
    rushMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust, uTfSway: windU.sway });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;\nuniform float uTfSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    mat3 im = mat3(instanceMatrix);
    vec3 wl = transpose(im) * vec3(uTfWind.x, 0.0, uTfWind.y) / dot(im[0], im[0]);
    float ph = instanceMatrix[3].x * 0.41 + instanceMatrix[3].z * 0.29;
    float lean = 0.12 * uTfStr + 0.16 * uTfGust + 0.05 * sin(uTfTime * 2.1 + ph) * (0.4 + uTfStr);
    float h = clamp(transformed.y / 1.2, 0.0, 1.3);
    transformed += wl * lean * h * h * uTfSway;
  }
  #endif`);
    };
    const kinds: [BankKind, THREE.BufferGeometry, THREE.Material][] = [['rush', rushGeometry(), rushMat], ['bankstone', bankStoneGeometry(), solid], ['snag', snagGeometry(), solid]];
    for (const [k, g, mat] of kinds) {
      const m = new THREE.InstancedMesh(g, mat, CAP[k]);
      m.castShadow = k !== 'rush';
      this.bank.set(k, m);
    }
    for (const m of [this.stone, this.foam, this.bar, ...this.bank.values()]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = m !== this.foam;
      this.root.add(m);
    }
    this.stone.castShadow = true;
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfRiverbanks?: unknown }).__tfRiverbanks = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      const env = bankEnv(st);
      this.info.boulders = env ? boulders(env) : [];
      const shore = env ? lakeShore(env) : { bars: [], things: [] };
      this.info.bars = env ? [...gravelBars(env), ...shore.bars] : [];
      this.info.banks = env ? [...bankThings(env), ...shore.things] : [];
      this.last.reach = -1;
    }
    const t = ((st.timeOfDay % 1) + 1) % 1;
    this.u.uDay.value = Math.max(0.15, Math.min(1, (0.5 - Math.abs(t - 0.5)) * 6 - 0.6));
    const reach = !st.batterySaver && !this.info.hidden ? BANKS.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    let nb = 0;
    for (const b of this.info.boulders) {
      if (nb >= CAP.boulder || Math.hypot(b.x - cam.x, b.z - cam.z) > reach) continue;
      this.dummy.position.set(b.x, b.surface - b.r * 0.08, b.z); // a third of it shows above the water
      this.dummy.rotation.set(0, b.rot, 0);
      this.dummy.scale.setScalar(b.r);
      this.dummy.updateMatrix();
      this.stone.setMatrixAt(nb, this.dummy.matrix);
      // the foam lies on the water, its +z downstream
      this.dummy.position.set(b.x, b.surface, b.z);
      this.dummy.rotation.set(0, b.flow, 0);
      this.dummy.updateMatrix();
      this.foam.setMatrixAt(nb, this.dummy.matrix);
      this.foamAttr.setX(nb, b.foam);
      nb++;
    }
    let nr = 0;
    for (const g of this.info.bars) {
      if (nr >= CAP.bar || Math.hypot(g.x - cam.x, g.z - cam.z) > reach + g.len) continue;
      // flat on the water line (the bank rises over its outer half, the shallows lie under its inner half)
      const y = Math.max(h(g.x, g.z) + 0.02, g.surface + 0.03);
      this.dummy.quaternion.setFromAxisAngle(this.up, g.flow);
      this.dummy.position.set(g.x, y, g.z);
      this.dummy.scale.setScalar(g.wide);
      this.dummy.updateMatrix();
      this.bar.setMatrixAt(nr, this.dummy.matrix);
      nr++;
    }
    const nk: Record<BankKind, number> = { rush: 0, bankstone: 0, snag: 0 };
    for (const t of this.info.banks) {
      if (nk[t.kind] >= CAP[t.kind] || Math.hypot(t.x - cam.x, t.z - cam.z) > reach) continue;
      const g0 = h(t.x, t.z);
      // rushes root in the shallows, stones sit on the bank (just under the surface where it is awash), snags lie awash
      const y = t.kind === 'rush' ? Math.max(g0, t.surface - 0.35) : t.kind === 'bankstone' ? Math.max(g0 - 0.06, t.surface - 0.12) : Math.max(g0, t.surface - 0.06);
      this.dummy.position.set(t.x, y, t.z);
      this.dummy.rotation.set(0, t.yaw, 0);
      this.dummy.scale.setScalar(t.s);
      this.dummy.updateMatrix();
      this.bank.get(t.kind)!.setMatrixAt(nk[t.kind]++, this.dummy.matrix);
    }
    for (const [k, m] of this.bank) { m.count = nk[k]; m.instanceMatrix.needsUpdate = true; }
    this.stone.count = this.foam.count = nb;
    this.bar.count = nr;
    for (const m of [this.stone, this.foam, this.bar]) m.instanceMatrix.needsUpdate = true;
    this.foamAttr.needsUpdate = true;
    this.info.shown = { boulder: nb, bar: nr, ...nk };
  }
}
