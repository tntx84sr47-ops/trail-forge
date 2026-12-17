/**
 * GFX-52 (ITEMS/GFX) «footprints in snow and mud», client side. The hero, Jacqueline, Adam and the horses leave boot and
 * hoof prints (footprints-model.ts) on snow cover and soaked ground. All prints are ONE InstancedMesh (a ring buffer of
 * CAP flat quads) with a tiny shader that draws the sole / hoof shape procedurally (no texture) and MULTIPLY-blends it
 * onto whatever is drawn underneath, so a print is a darker dent by day and by night alike. Hidden (0 draws) while there
 * are no prints. `?footprints=0` turns it off.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { printPos, printStrength, SIZE, surfaceAt, TINT, Trail, type Print, type Walker } from './footprints-model.ts';
import { rainWetTarget, wetApproach } from '../render/wetness-model.ts';
import { coverAt } from '../render/snowline-model.ts';
import { snowUniform } from '../render/snowline.ts';
import { snowShare } from '../render/snowfall-model.ts';

const CAP = 160;
const LIFT = 0.035;

export const footprintStats = {
  placed: 0,
  live: 0,
  last: '' as string,
  surface: '' as string,
  snow: 0,
  wet: 0,
  /** QA (e2e): set the ground wetness at once (the rain soaks it in over ~a minute in game). */
  qaWet: null as null | ((v: number) => void),
  /** QA (e2e): hide / show the layer (before/after shots). */
  qaShow: null as null | ((v: boolean) => void),
  /** QA (e2e): world centres of the live prints of one surface. */
  qaPoints: null as null | ((surface: string) => { x: number; y: number; z: number }[]),
};

export function footprintsOn(): boolean {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('footprints') !== '0';
  } catch {
    return true;
  }
}

const VERT = /* glsl */ `
attribute vec4 aTint;
attribute float aHoof;
varying vec2 vUv;
varying vec4 vTint;
varying float vHoof;
void main() {
  vUv = uv; vTint = aTint; vHoof = aHoof;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vTint;
varying float vHoof;
void main() {
  vec2 p = vec2(vUv.x * 2.0 - 1.0, 1.0 - vUv.y * 2.0); // x across, y along the step (y = 1 at the toe)
  float m;
  if (vHoof > 0.5) {
    float r = length(p * vec2(1.0, 1.08));
    m = smoothstep(1.0, 0.82, r) - 0.65 * smoothstep(0.5, 0.32, length(p - vec2(0.0, -0.42))); // the frog notch
  } else {
    float sole = smoothstep(1.0, 0.8, length((p - vec2(0.0, 0.3)) / vec2(0.95, 0.66)));
    float heel = smoothstep(1.0, 0.78, length((p - vec2(0.0, -0.64)) / vec2(0.78, 0.33)));
    m = max(sole, heel) * (0.82 + 0.18 * step(0.5, fract(p.y * 5.5))); // tread ridges
  }
  m = clamp(m, 0.0, 1.0) * vTint.a;
  gl_FragColor = vec4(mix(vec3(1.0), vTint.rgb, m), 1.0);
}`;

type Live = { p: Print; born: number; x: number; y: number; z: number };

export class Footprints {
  private readonly on = footprintsOn();
  private mesh: THREE.InstancedMesh | null = null;
  private tint: THREE.InstancedBufferAttribute | null = null;
  private hoof: THREE.InstancedBufferAttribute | null = null;
  private readonly heightAt: (x: number, z: number) => number;
  private readonly live: (Live | null)[] = new Array(CAP).fill(null);
  private next = 0;
  private readonly trails = new Map<string, Trail>();
  private wet = 0;
  private last = -1;
  private tick = 0;
  private hidden = false;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly qy = new THREE.Quaternion();
  private readonly n = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    if (!this.on) return;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
    this.hoof = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1);
    geo.setAttribute('aTint', this.tint);
    geo.setAttribute('aHoof', this.hoof);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
      // keep the frame's alpha as it is: multiplying it too lets the page background show through the canvas
      blendEquationAlpha: THREE.AddEquation,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, CAP);
    mesh.name = 'footprints';
    mesh.frustumCulled = false; // prints are spread around the walkers; one quad each
    mesh.renderOrder = 1;
    mesh.count = 0;
    mesh.visible = false;
    this.mesh = mesh;
    scene.add(mesh);
    footprintStats.qaWet = (v: number) => { this.wet = v; };
    footprintStats.qaShow = (v: boolean) => { mesh.visible = v; this.hidden = !v; };
    footprintStats.qaPoints = (surface: string) => this.live.filter((L): L is Live => !!L && L.p.surface === surface).map((L) => ({ x: L.x, y: L.y, z: L.z }));
    if (typeof window !== 'undefined') (window as unknown as { __tfFootprints?: typeof footprintStats }).__tfFootprints = footprintStats;
  }

  /** Once a frame: `people` = the hero, Jacqueline and Adam roots (main.ts already passes them to GearWear). */
  update(people: ReadonlyArray<THREE.Object3D | undefined>, state: GameState): void {
    const mesh = this.mesh;
    if (!mesh) return;
    const now = (typeof performance === 'undefined' ? Date.now() : performance.now()) / 1000;
    const dt = this.last < 0 ? 0 : Math.min(1, now - this.last);
    this.last = now;
    const weather = String(state.weather ?? 'clear');
    this.wet = wetApproach(this.wet, rainWetTarget(weather), dt);
    const u = snowUniform.value;
    const pl = state.player;
    const walk = (uid: string, kind: Walker, x: number, z: number, skip = false) => {
      let t = this.trails.get(uid);
      if (!t) this.trails.set(uid, (t = new Trail(kind)));
      const gy = this.heightAt(x, z);
      const cover = u.w > 0 ? coverAt(x, gy, z, 1, u.x, 0) : 0;
      const surf = skip ? null : surfaceAt(cover, this.wet);
      if (uid === 'hero') { footprintStats.snow = cover; footprintStats.wet = this.wet; footprintStats.surface = surf ?? ''; }
      for (const p of t.step(x, z, surf)) this.place(p, now);
    };
    const tmp = this.v;
    const mounted = !!pl.mounted || (state.horses ?? []).some((h) => h.mounted);
    const hr = people[0];
    if (hr) hr.getWorldPosition(tmp); else tmp.set(pl.position.x, pl.position.y, pl.position.z);
    walk('hero', 'adult', tmp.x, tmp.z, mounted || !!pl.inWater || !!pl.swimming || !pl.grounded);
    const kinds: Walker[] = ['adult', 'child', 'toddler'];
    for (let i = 1; i < people.length; i++) {
      const r = people[i];
      if (!r || !r.visible) continue;
      r.getWorldPosition(tmp);
      walk(i === 1 ? 'jacqueline' : 'adam', kinds[i] ?? 'child', tmp.x, tmp.z);
    }
    for (const h of state.horses ?? []) if (Number.isFinite(h.x + h.z)) walk(`horse:${h.id}`, 'horse', h.x, h.z);
    // fade every 4th frame (cheap: CAP floats)
    if (++this.tick % 4 !== 0) return;
    const snowing = (weather === 'rain' || weather === 'storm') && snowShare(pl.position.y + 1.2, u.x) > 0.3;
    let liveN = 0, top = 0;
    const a = this.tint!.array as Float32Array;
    for (let i = 0; i < CAP; i++) {
      const L = this.live[i];
      if (!L) continue;
      const k = printStrength(L.p.surface, now - L.born, snowing, this.wet);
      if (k <= 0) {
        this.live[i] = null;
        a[i * 4 + 3] = 0;
        continue;
      }
      a[i * 4 + 3] = k;
      liveN++;
      top = i + 1;
    }
    this.tint!.needsUpdate = true;
    footprintStats.live = liveN;
    mesh.count = top;
    mesh.visible = liveN > 0 && !this.hidden;
  }

  private place(p: Print, now: number): void {
    const mesh = this.mesh!;
    const i = this.next;
    this.next = (this.next + 1) % CAP;
    const c = printPos(p);
    const h = (x: number, z: number) => this.heightAt(x, z);
    const y = h(c.x, c.z);
    // lie on the slope: the ground normal from the height field
    this.n.set(h(c.x - 0.25, c.z) - h(c.x + 0.25, c.z), 0.5, h(c.x, c.z - 0.25) - h(c.x, c.z + 0.25)).normalize();
    this.q.setFromUnitVectors(this.up, this.n);
    this.qy.setFromAxisAngle(this.up, p.yaw);
    this.q.multiply(this.qy);
    const sz = SIZE[p.walker];
    this.m4.compose(this.v.set(c.x, y + LIFT, c.z), this.q, this.s.set(sz.w, 1, sz.l));
    mesh.setMatrixAt(i, this.m4);
    mesh.instanceMatrix.needsUpdate = true;
    const t = TINT[p.surface];
    const a = this.tint!.array as Float32Array;
    a[i * 4] = t[0]; a[i * 4 + 1] = t[1]; a[i * 4 + 2] = t[2]; a[i * 4 + 3] = 1;
    (this.hoof!.array as Float32Array)[i] = p.hoof ? 1 : 0;
    this.hoof!.needsUpdate = true;
    this.tint!.needsUpdate = true;
    this.live[i] = { p, born: now, x: c.x, y: y + LIFT, z: c.z };
    mesh.count = Math.max(mesh.count, i + 1);
    mesh.visible = !this.hidden;
    footprintStats.placed++;
    footprintStats.last = `${p.walker}:${p.surface}`;
  }
}
