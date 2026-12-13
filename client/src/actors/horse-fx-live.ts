/**
 * Coat grain, hair sheen, living face, hoof marks and the loose-horse idle.
 * The rig batch stays: a colour map is allowed, a physical material is not, so the
 * hair highlight is a small shader on the batch meshes only (one program, same draws).
 * The coat and the mane stripe are generated here (64², our pixels, CC0). No download.
 */
import * as THREE from 'three';
import type { HorseAnatomyAnchors } from '../render/gfx/anatomy-binding.ts';
import { findMane } from './horse-mane-live.ts';
import { horseGround } from './horse-gait.ts';
import { audioEngine } from '../audio/engine.ts';
import { hoofHeights, hoofSurfaceAt } from './horse-hoof-sfx.ts';
import {
  brakeSlide,
  hairFlutter,
  hoofMark,
  horseFxOn,
  dustBurst,
  idleLife,
  jumpHeight,
  lidAngle,
  shouldJump,
  slopeFrame,
  type HoofMark,
} from './horse-fx.ts';

export const horseFxStats = { faceTris: 0, batches: 0, tris: 0, marks: 0, sheen: 0, jump: -1 };
if (typeof window !== 'undefined') (window as unknown as { __tfHorseFx?: typeof horseFxStats }).__tfHorseFx = horseFxStats;

const wind = { value: 0 };
let coatTex: THREE.CanvasTexture | null = null;
let hairTex: THREE.CanvasTexture | null = null;

function tile(paint: (x: number, y: number, n: number) => [number, number, number]): THREE.CanvasTexture {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [r, gv, b] = paint(x, y, n);
      const i = (y * n + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = gv;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function coatMap(): THREE.CanvasTexture {
  coatTex ??= tile((x, _y, n) => {
    // Locks run along the body (uv.y) and repeat around it (uv.x).
    const streak = 0.5 + 0.5 * Math.sin((x / n) * Math.PI * 2 * 36);
    const v = Math.round(255 * (0.86 + 0.14 * streak));
    return [v, Math.round(v * 0.97), Math.round(v * 0.92)];
  });
  return coatTex;
}

function hairMap(): THREE.CanvasTexture {
  hairTex ??= tile((x, _y, n) => {
    const lock = 0.5 + 0.5 * Math.sin((x / n) * Math.PI * 2 * 18);
    const v = Math.round(255 * (0.62 + 0.38 * lock));
    return [v, v, v];
  });
  return hairTex;
}

function sheenMaterial(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const mat = src.clone();
  mat.userData.horseSheen = true;
  mat.customProgramCacheKey = () => 'horse-hair-sheen';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;\nvarying vec3 vHairDir;')
      .replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x += uWind;\n#endif\nvHairDir = normalize(mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0));',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHairDir;')
      .replace(
        '#include <opaque_fragment>',
        'vec3 viewDir = normalize(-vViewPosition);\nfloat along = dot(normalize(vHairDir), viewDir);\nfloat facing = pow(abs(dot(normalize(normal), viewDir)), 3.0);\nfloat sheen = facing * pow(max(0.0, 1.0 - along * along), 2.0);\noutgoingLight += sheen * 0.16 * vec3(1.0, 0.94, 0.82);\n#include <opaque_fragment>',
      );
  };
  horseFxStats.sheen++;
  return mat;
}

function paint(geo: THREE.BufferGeometry, rgb: [number, number, number], highlight = false): void {
  const n = geo.attributes.position!.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = highlight && i === 0 ? 0.95 : 1;
    c[i * 3] = rgb[0] * k;
    c[i * 3 + 1] = rgb[1] * k;
    c[i * 3 + 2] = rgb[2] * k;
  }
  if (highlight && n > 1) { c[0] = 0.95; c[1] = 0.93; c[2] = 0.88; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

export function clearHorseFace(m: THREE.Group): void {
  const face = m.userData.horseFace as THREE.Object3D[] | undefined;
  if (!face) return;
  const gone = new Set<THREE.BufferGeometry>();
  for (const o of face) {
    o.removeFromParent();
    const me = o as THREE.Mesh;
    if (me.isMesh && !gone.has(me.geometry)) { gone.add(me.geometry); me.geometry.dispose(); }
  }
  m.userData.horseFace = undefined;
  const old = m.userData.horseSheenMats as THREE.Material[] | undefined;
  old?.forEach((mat) => mat.dispose());
  m.userData.horseSheenMats = undefined;
}

/** Colour maps and the face, before the rig batch. No-op when `?horsefx=0`. */
export function paintHorseFx(m: THREE.Group, a: HorseAnatomyAnchors): void {
  clearHorseFace(m);
  if (!horseFxOn()) return;
  const coat = coatMap();
  const hair = hairMap();
  const mane = (m.userData.hairRig as { mane?: THREE.Mesh } | undefined)?.mane ?? findMane(a.body);
  m.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || me.userData.kneeSplit) return;
    const mat = me.material as THREE.MeshStandardMaterial;
    if (!mat?.isMeshStandardMaterial) return;
    if (me.name !== 'anatomy-art' && me.name !== 'anatomy-tail') return;
    mat.map = me === mane || me.name === 'anatomy-tail' ? hair : coat;
    mat.vertexColors = true;
  });
  const head = a.head;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, map: coat });
  const eyeGeo = new THREE.SphereGeometry(0.034, 6, 5);
  paint(eyeGeo, [0.08, 0.06, 0.05], true);
  const earGeo = new THREE.ConeGeometry(0.028, 0.11, 5);
  paint(earGeo, [0.55, 0.36, 0.22]);
  const noseGeo = new THREE.SphereGeometry(0.016, 5, 4);
  paint(noseGeo, [0.15, 0.08, 0.06]);
  const face: THREE.Object3D[] = [];
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const me = new THREE.Mesh(geo, mat);
    me.name = 'anatomy-art';
    me.position.set(x, y, z);
    me.castShadow = false;
    head.add(me);
    face.push(me);
    return me;
  };
  const eyeL = add(eyeGeo, 0.18, 0.03, 0.145);
  const eyeR = add(eyeGeo, 0.18, 0.03, -0.145);
  const earL = add(earGeo, 0.04, 0.16, 0.07);
  earL.rotation.z = -0.4;
  const earR = add(earGeo, 0.04, 0.16, -0.07);
  earR.rotation.z = 0.4;
  const noseL = add(noseGeo, 0.4, -0.05, 0.04);
  const noseR = add(noseGeo, 0.4, -0.05, -0.04);
  const lidGeo = new THREE.SphereGeometry(0.04, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
  paint(lidGeo, [0.42, 0.26, 0.16]);
  const lids: THREE.Mesh[] = [];
  for (const eye of [eyeL, eyeR]) {
    const lid = new THREE.Mesh(lidGeo, mat);
    lid.name = 'anatomy-art';
    lid.position.set(0.012, 0.018, 0);
    lid.rotation.x = lidAngle(0);
    lid.castShadow = false;
    eye.add(lid);
    face.push(lid);
    lids.push(lid);
  }
  m.userData.horseLids = lids;
  m.userData.horseFace = face;
  m.userData.horseEyes = [eyeL, eyeR];
  m.userData.horseEars = [earL, earR];
  m.userData.horseNose = [noseL, noseR];
  let tris = 0;
  for (const o of face) tris += ((o as THREE.Mesh).geometry.index?.count ?? 0) / 3;
  horseFxStats.faceTris = tris;
}

/** Hair sheen on the batch meshes. Same number of draws; a cloned material so other rigs stay plain. */
export function sheenHorse(m: THREE.Group): void {
  if (!horseFxOn()) return;
  const batch = m.userData.rigBatch as { meshes?: THREE.SkinnedMesh[] } | undefined;
  const mats: THREE.Material[] = [];
  for (const sk of batch?.meshes ?? []) {
    const src = sk.material as THREE.MeshStandardMaterial;
    if (!src?.isMeshStandardMaterial) continue;
    const mat = sheenMaterial(src);
    sk.material = mat;
    mats.push(mat);
  }
  m.userData.horseSheenMats = mats;
  horseFxStats.batches = batch?.meshes?.length ?? 0;
}

interface FxState { jump: number; rise: number; slide: number; prev: number; dustAt: number; }
const states = new WeakMap<THREE.Object3D, FxState>();

export interface HorseMark { kind: HoofMark; x: number; y: number; z: number; yaw: number; sand: boolean; nx: number; ny: number; nz: number; n: number; scale: number; }

interface HorseShot { phase?: number; jump?: number; blink?: number; dust?: boolean; }
function horseShot(): HorseShot | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { __tfHorseShot?: HorseShot }).__tfHorseShot ?? null;
}

/** A footfall or a skid. Queued until the ground fx drains it. */
export function noteHorseHoof(x: number, y: number, z: number, yaw: number, speed: number, landed: boolean): void {
  if (!horseFxOn()) return;
  const surface = hoofSurfaceAt(x, z) ?? 'grass';
  const kind = hoofMark(surface, speed, landed);
  if (kind === 'none') return;
  const h = hoofHeights(x, z);
  const n = h ? slopeFrame(h.y, h.yx, h.yz) : { x: 0, y: 1, z: 0 };
  const burst = kind === 'dust' || kind === 'splash' ? dustBurst(kind === 'splash' ? 'grass' : surface) : { n: 1, scale: 1 };
  queue.push({
    kind, x, y: kind === 'print' && h ? h.y : y, z, yaw, sand: surface === 'sand' || surface === 'stone',
    nx: n.x, ny: n.y, nz: n.z,
    n: kind === 'dust' ? Math.max(1, burst.n) : kind === 'splash' ? 4 : 1,
    scale: kind === 'dust' ? burst.scale : 1,
  });
}
const queue: HorseMark[] = [];
export function takeHorseMarks(): HorseMark[] {
  const q = queue.slice();
  queue.length = 0;
  return q;
}

/** After the gait has posed the horse. Adds idle, the hop and the skid. No control input. */
export function tickHorseFx(m: THREE.Group, dt: number, speed: number, mounted: boolean, x: number, y: number, z: number, yaw: number): void {
  if (!horseFxOn()) return;
  const step = Math.max(0, Math.min(0.05, dt || 0));
  const life = idleLife(performance.now() / 1000, mounted, speed);
  const head = m.userData.motionHead as THREE.Object3D | undefined;
  const tail = m.userData.motionTail as THREE.Object3D | undefined;
  if (head) {
    head.rotation.z -= life.graze * 0.65;
    head.rotation.y += life.look;
  }
  if (tail) tail.rotation.y += life.tail;
  m.rotation.x += life.step;
  const gait = (m.userData.horseGait as { gait?: string } | undefined)?.gait ?? 'idle';
  wind.value = (performance.now() / 1000) * (gait === 'gallop' ? 0.35 : 0.08);
  if (tail) tail.rotation.y += hairFlutter(speed, performance.now() / 1000, gait) * 0.6;
  const eyes = m.userData.horseEyes as THREE.Object3D[] | undefined;
  const ears = m.userData.horseEars as THREE.Object3D[] | undefined;
  const nose = m.userData.horseNose as THREE.Object3D[] | undefined;
  const lids = m.userData.horseLids as THREE.Object3D[] | undefined;
  const shot = horseShot();
  const blink = shot && typeof shot.blink === 'number' ? shot.blink : life.blink;
  if (eyes) for (const e of eyes) e.scale.set(1, 1, 1);
  if (lids) for (const lid of lids) lid.rotation.x = lidAngle(blink);
  if (ears) {
    ears[0]!.rotation.z = -0.4 - life.ear;
    ears[1]!.rotation.z = 0.4 + life.ear;
  }
  if (nose) {
    const f = 1 + life.nostril * 0.65;
    for (const n of nose) n.scale.set(f, 1, f);
  }
  if (life.snort) {
    const at = m.userData.horseSnortAt as number | undefined ?? -99;
    const now = performance.now() / 1000;
    if (now - at > 8) {
      m.userData.horseSnortAt = now;
      audioEngine.play('horse-snort', { x, y: y + 1.4, z }, 0.55);
    }
  }
  const st = states.get(m) ?? { jump: -1, rise: 0, slide: 0, prev: speed, dustAt: 0 };
  states.set(m, st);
  const ground = horseGround();
  if (shot && typeof shot.jump === 'number') {
    st.jump = Math.max(0, Math.min(1, shot.jump));
    st.rise = 0.4;
  } else if (ground && st.jump < 0) {
    const ax = x + Math.sin(yaw) * 1.15;
    const az = z + Math.cos(yaw) * 1.15;
    const rise = ground(ax, az) - ground(x, z);
    if (shouldJump(speed, rise)) { st.jump = 0; st.rise = rise; }
  }
  if (st.jump >= 0) {
    if (!(shot && typeof shot.jump === 'number')) st.jump += step / 0.55;
    const hop = jumpHeight(Math.min(1, st.jump), st.rise);
    m.position.y += hop;
    const seat = m.userData.horseSeat as { y?: number } | undefined;
    if (seat) seat.y = (seat.y ?? 0) + hop;
    const tuck = Math.sin(Math.PI * Math.min(1, st.jump));
    const legs = m.userData.motionLegs as THREE.Object3D[] | undefined;
    const knees = m.userData.kneeLegs as { knee: THREE.Object3D }[] | undefined;
    if (legs) for (let i = 0; i < legs.length; i++) {
      const hind = i >= 2;
      legs[i]!.rotation.z = tuck * (hind ? 0.55 : -0.4);
      const knee = knees?.[i]?.knee;
      if (knee) knee.rotation.z = tuck * (hind ? 0.9 : -0.75);
    }
    if (!(shot && typeof shot.jump === 'number') && st.jump >= 1) st.jump = -1;
  }
  horseFxStats.jump = st.jump;
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __tfSeatRaw?: number; __tfFxMounted?: boolean };
    w.__tfSeatRaw = (m.userData.horseSeat as { y?: number } | undefined)?.y;
    w.__tfFxMounted = mounted;
  }
  const decel = step > 0 ? (st.prev - speed) / step : 0;
  st.slide = brakeSlide(decel, st.slide, step);
  st.prev = speed;
  if (st.slide > 0.08) {
    m.rotation.z -= st.slide * 0.14;
    const seat = m.userData.horseSeat as { pitch?: number } | undefined;
    if (seat && mounted) seat.pitch = (seat.pitch ?? 0) - st.slide * 0.14;
    const legs = m.userData.motionLegs as THREE.Object3D[] | undefined;
    if (legs) for (const leg of legs) leg.rotation.z += st.slide * 0.25;
  }
  const now = performance.now() / 1000;
  const wantDust = !!shot?.dust || st.slide > 0.25 || speed > 6.2;
  if (shot?.dust || (wantDust && now - st.dustAt > 0.06)) {
    st.dustAt = now;
    const spots = m.userData.horseHoofPos as { x: number; y: number; z: number }[] | undefined;
    const list = spots?.length ? spots : [{ x, y, z }];
    for (const spot of list) noteHorseHoof(spot.x, spot.y + 0.15, spot.z, yaw, Math.max(speed, 8), false);
  }
}

const MUD = new THREE.Color(0x5c4030);
const SAND = new THREE.Color(0xc2a36a);
const PRINTS = 24;
const MOTES = 48;

/** One instanced print and one point cloud for every horse. Hidden while nothing is alive. */
export class HorseGroundFx {
  readonly group = new THREE.Group();
  private readonly prints: THREE.InstancedMesh;
  private readonly motes: THREE.Points;
  private readonly life = new Float32Array(PRINTS);
  private readonly moteLife = new Float32Array(MOTES);
  private readonly moteSize = new Float32Array(MOTES);
  private readonly moteV = new Float32Array(MOTES * 3);
  private readonly dummy = new THREE.Object3D();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly normal = new THREE.Vector3();
  private readonly align = new THREE.Quaternion();
  private readonly spin = new THREE.Quaternion();
  private cursor = 0;
  private moteCursor = 0;
  constructor() {
    const geo = new THREE.PlaneGeometry(0.26, 0.14);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0x6a4b32, transparent: true, depthWrite: false, opacity: 0.55 });
    this.prints = new THREE.InstancedMesh(geo, mat, PRINTS);
    this.prints.count = PRINTS;
    this.prints.frustumCulled = false;
    this.prints.visible = false;
    const pos = new Float32Array(MOTES * 3);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('life', new THREE.BufferAttribute(this.moteLife, 1));
    pg.setAttribute('size', new THREE.BufferAttribute(this.moteSize, 1));
    const pm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'attribute float life; attribute float size; varying float vLife; void main(){vLife=life; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(40./max(1.,-p.z),4.,22.)*max(0.4,size);}',
      fragmentShader: 'varying float vLife; void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.)*vLife*.55; if(a<.02)discard; gl_FragColor=vec4(.72,.6,.42,a);}',
    });
    this.motes = new THREE.Points(pg, pm);
    this.motes.frustumCulled = false;
    this.motes.visible = false;
    this.group.add(this.prints, this.motes);
  }
  spawn(mark: HorseMark): void {
    if (!horseFxOn() || mark.kind === 'none') return;
    horseFxStats.marks++;
    if (mark.kind === 'print') {
      const i = this.cursor++ % PRINTS;
      this.life[i] = 1;
      this.dummy.position.set(mark.x, mark.y + 0.03, mark.z);
      this.normal.set(mark.nx, mark.ny, mark.nz);
      if (this.normal.lengthSq() < 1e-6) this.normal.set(0, 1, 0);
      else this.normal.normalize();
      this.align.setFromUnitVectors(this.up, this.normal);
      this.spin.setFromAxisAngle(this.normal, mark.yaw);
      this.dummy.quaternion.copy(this.spin).multiply(this.align);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.prints.setMatrixAt(i, this.dummy.matrix);
      this.prints.setColorAt(i, mark.sand ? SAND : MUD);
      return;
    }
    const n = Math.max(1, mark.n || (mark.kind === 'splash' ? 4 : 3));
    const big = mark.scale || 1;
    const pos = this.motes.geometry.attributes.position!.array as Float32Array;
    for (let k = 0; k < n; k++) {
      const i = this.moteCursor++ % MOTES;
      const a = k * 1.7;
      pos[i * 3] = mark.x + Math.cos(a) * 0.12;
      pos[i * 3 + 1] = mark.y + 0.08;
      pos[i * 3 + 2] = mark.z + Math.sin(a) * 0.12;
      this.moteV[i * 3] = Math.cos(a) * 0.8;
      this.moteV[i * 3 + 1] = mark.kind === 'splash' ? 1.6 : 1.1;
      this.moteV[i * 3 + 2] = Math.sin(a) * 0.8;
      this.moteLife[i] = 1;
      this.moteSize[i] = big;
    }
  }
  update(dt: number): void {
    const step = Math.max(0, Math.min(0.05, dt || 0));
    let live = false;
    for (let i = 0; i < PRINTS; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i] = Math.max(0, this.life[i]! - step * 0.12);
      const s = 0.4 + 0.6 * this.life[i]!;
      this.prints.getMatrixAt(i, this.dummy.matrix);
      this.dummy.matrix.decompose(this.dummy.position, this.dummy.quaternion, this.dummy.scale);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.prints.setMatrixAt(i, this.dummy.matrix);
      live = live || this.life[i]! > 0;
    }
    this.prints.visible = live;
    if (live) this.prints.instanceMatrix.needsUpdate = true;
    const pos = this.motes.geometry.attributes.position!.array as Float32Array;
    let mote = false;
    for (let i = 0; i < MOTES; i++) {
      if (this.moteLife[i]! <= 0) continue;
      this.moteLife[i] = Math.max(0, this.moteLife[i]! - step * 1.6);
      pos[i * 3] += this.moteV[i * 3]! * step;
      pos[i * 3 + 1] += this.moteV[i * 3 + 1]! * step;
      pos[i * 3 + 2] += this.moteV[i * 3 + 2]! * step;
      this.moteV[i * 3 + 1] -= step * 3;
      mote = mote || this.moteLife[i]! > 0;
    }
    this.motes.visible = mote;
    if (mote) {
      this.motes.geometry.attributes.position!.needsUpdate = true;
      (this.motes.geometry.attributes.life as THREE.BufferAttribute).needsUpdate = true;
      (this.motes.geometry.attributes.size as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
