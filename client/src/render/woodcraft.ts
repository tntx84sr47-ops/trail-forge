/**
 * GFX-WOODCRAFT (LIVEOPS; placement in woodcraft-model.ts / woodcraft-env.ts, art in woodcraft-art.ts): the people's
 * work in the v2 Moontrail woods. W1: a charcoal hearth in a clearing a short walk out of each village (two for a big
 * one): the earth-covered kiln smoking while it chars (or, when cold, opened into a black heap of charcoal), the black
 * hearth ring round it, a cordwood stack and the charcoal burner's bark hut. Built once per world (and when the
 * standing trees change); drawn within WOOD.reach[quality]: 5 instanced/draped draws plus one smoke draw per burning
 * kiln in reach (the campfire's smoke, larger). W2: the woodcutters' clearing nearer each village (log piles, a
 * sawbuck with a log, the chopping block in split wood, fresh pale stumps, wood chips on the ground): 5 draws.
 * W3: the bee yard by each village (the skep shelter, log hives, a wattle windbreak: 3 draws) and its bees (one
 * small GPU-animated point cloud per yard in reach). W4: the washing place on the river by each village (the landing
 * with its tub, the line on its forked poles, the washing flapping in the world wind: 3 draws). W5: the fishers' shore
 * on the lake by the lakeside village (an upturned boat on logs, nets drying on a rack, fish drying on a pole: 3 draws).
 * W6: at dusk and night the burning kilns' vents and chimney glow ember-orange and breathe (one additive point draw).
 * None on Low or battery saver; ?woodcraft=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { BEES, CUT, FISH, LAYOUT, WASH, WOOD, beeYards, cuttings, fishShores, hearths, partAt, washPlaces, woodcraftOn, type BeeYard, type Cutting, type FishShore, type Hearth, type WashPlace, type WoodEnv } from './woodcraft-model.ts';
import { washEnv, woodEnv } from './woodcraft-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { boatGeometry, fishRackGeometry, netRackGeometry, blockGeometry, clothGeometry, freshStumpGeometry, hutGeometry, kilnGeometry, landingGeometry, lineGeometry, lineY, logHiveGeometry, logPileGeometry, sawbuckGeometry, shelterGeometry, stackGeometry, windbreakGeometry } from './woodcraft-art.ts';
import { windU } from './wind.ts';
import { fx } from './fx.ts';
import { createSmokeFx } from './campfire-fx.ts';

const CAP = 24;
const MOVE_M = 10;
const SMOKE_SCALE = 2.2;
const SMOKE_ALPHA = 3.2;

const BEE_N = 48;
const BEE_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uPx;
void main() {
  // each bee loops between the skeps (front of the shelter) and a spot out in the flowers, weaving as it goes
  float t = uTime * (0.25 + 0.35 * aSeed.y) + aSeed.x * 6.2832;
  float go = 0.5 + 0.5 * sin(t);
  float ang = aSeed.z * 6.2832 * 0.6 - 0.9;
  vec3 home = vec3((aSeed.w - 0.5) * 2.0, 0.75, 0.35);
  vec3 far = vec3(sin(ang) * 6.0, 0.5 + aSeed.y, cos(ang) * 6.0 + 2.0);
  vec3 p = mix(home, far, go * go);
  p += vec3(sin(uTime * 7.0 + aSeed.x * 40.0), 0.6 * sin(uTime * 9.0 + aSeed.w * 30.0), cos(uTime * 6.0 + aSeed.z * 50.0)) * 0.12;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPx * 0.022 / max(0.5, -mv.z), 1.5, 7.0);
}`;
const BEE_FRAG = /* glsl */ `
void main() {
  vec2 q = gl_PointCoord - 0.5;
  if (dot(q, q) > 0.25) discard;
  gl_FragColor = vec4(mix(vec3(0.04, 0.03, 0.0), vec3(0.45, 0.32, 0.02), step(0.0, q.y) * step(abs(q.x), 0.18)), 1.0);
  #include <colorspace_fragment>
}`;

const CLOTHES = 6;
/** Washing colours (linear): white linen, faded blue, red, ochre, white, green. */
const DYES = [[0.85, 0.84, 0.8], [0.22, 0.32, 0.55], [0.55, 0.1, 0.08], [0.6, 0.42, 0.12], [0.8, 0.8, 0.78], [0.2, 0.38, 0.18]];

export const GLOW_VERT = /* glsl */ `
attribute float aPhase;
uniform float uTime, uPx, uDay;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float night = 1.0 - smoothstep(0.15, 0.55, uDay);
  float breathe = 0.65 + 0.35 * sin(uTime * (0.9 + 0.4 * fract(aPhase * 7.0)) + aPhase * 6.2832);
  vA = night * breathe;
  gl_PointSize = clamp(uPx * 0.3 / max(0.5, -mv.z), 2.0, 56.0) * (0.8 + 0.4 * breathe);
}`;
export const GLOW_FRAG = /* glsl */ `
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(1.0, 0.38, 0.08) * 1.6 * a, a);
  #include <colorspace_fragment>
}`;

/** W6: the glowing points of a kiln of radius 1 and height 1 (its shoulder vents and its chimney), local. */
export function kilnGlowPoints(): [number, number, number][] {
  const out: [number, number, number][] = [];
  // kilnGeometry: the vents are ring 3 of 7 (every third of 18 sides), the chimney is the top
  const t = 3 / 7;
  const r = Math.cos(t * Math.PI * 0.5) * (1 - 0.06 * t) + 0.04, y = Math.sin(t * Math.PI * 0.5) - 0.05;
  for (let i = 0; i < 18; i += 3) {
    const a = (i / 18) * Math.PI * 2;
    out.push([Math.cos(a) * r * 1.03, y, Math.sin(a) * r * 1.03]);
  }
  out.push([0, 0.97, 0]);
  return out;
}

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The draped black hearth rings (and the trodden ground out to the hut and the stack): colour with alpha. */
export function hearthGroundGeometry(list: readonly { x: number; z: number; yaw: number }[], h: (x: number, z: number) => number, R: number = LAYOUT.hearthR, coal = [0.012, 0.011, 0.01], soil = [0.06, 0.045, 0.03]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const NS = 32, RINGS = 6;
  list.forEach((hh, hi) => {
    const base = pos.length / 3;
    pos.push(hh.x, h(hh.x, hh.z) + 0.08, hh.z);
    col.push(coal[0]!, coal[1]!, coal[2]!, 0.95);
    for (let j = 1; j <= RINGS; j++) for (let i = 0; i < NS; i++) {
      const a = (i / NS) * Math.PI * 2;
      const t = j / RINGS;
      // the ring reaches out a little toward the hut and the stack (trodden, dusted with coal)
      const toward = Math.max(0, Math.cos(a - Math.PI / 2 - hh.yaw)) ** 4 * 0.5 + Math.max(0, Math.cos(a + Math.PI / 2 - hh.yaw)) ** 4 * 0.45;
      const rr = R * (t * 1.35) * (1 + toward * t) * (j === RINGS ? 1 : 0.92 + 0.16 * rnd(hi * 97 + j * 13 + i));
      const x = hh.x + Math.sin(a) * rr, z = hh.z + Math.cos(a) * rr;
      pos.push(x, h(x, z) + 0.08, z);
      const e = Math.max(0, (t - 0.55) / 0.45);
      const c = [0, 1, 2].map((k) => coal[k]! * (1 - e) + soil[k]! * e);
      col.push(c[0]!, c[1]!, c[2]!, j === RINGS ? 0 : 0.95 - 0.35 * e);
    }
    for (let i = 0; i < NS; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % NS));
    for (let j = 0; j < RINGS - 1; j++) for (let i = 0; i < NS; i++) {
      const a = base + 1 + j * NS + i, b = base + 1 + j * NS + ((i + 1) % NS), c = a + NS, d = b + NS;
      idx.push(a, c, b, b, c, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Woodcraft {
  /** For specs (window.__tfWoodcraft). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0, hearths: [] as Hearth[], cuttings: [] as Cutting[], yards: [] as BeeYard[], washes: [] as WashPlace[], shores: [] as FishShore[],
    shown: { hearths: 0, smoke: 0, cuttings: 0, stumps: 0, yards: 0, bees: 0, washes: 0, clothes: 0, shores: 0, glow: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly ground: THREE.Mesh;
  private readonly kiln: THREE.InstancedMesh;
  private readonly heap: THREE.InstancedMesh;
  private readonly stack: THREE.InstancedMesh;
  private readonly hut: THREE.InstancedMesh;
  private readonly smokes: THREE.Points[] = [];
  private readonly chips: THREE.Mesh;
  private readonly pile: THREE.InstancedMesh;
  private readonly buck: THREE.InstancedMesh;
  private readonly block: THREE.InstancedMesh;
  private readonly fresh: THREE.InstancedMesh;
  private cuts: Cutting[] = [];
  private yards: BeeYard[] = [];
  private washes: WashPlace[] = [];
  private shores: FishShore[] = [];
  private readonly boat: THREE.InstancedMesh;
  private readonly nets: THREE.InstancedMesh;
  private readonly fishRack: THREE.InstancedMesh;
  private readonly landing: THREE.InstancedMesh;
  private readonly line: THREE.InstancedMesh;
  private readonly cloth: THREE.InstancedMesh;
  private readonly shelter: THREE.InstancedMesh;
  private readonly logHive: THREE.InstancedMesh;
  private readonly fence: THREE.InstancedMesh;
  private readonly bees: THREE.Points[] = [];
  private beeGeo: THREE.BufferGeometry | null = null;
  private beeMat: THREE.ShaderMaterial | null = null;
  private readonly beePx = { value: 400 };
  private readonly glow: THREE.Points;
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Hearth[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private shownKey = '';
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = woodcraftOn(search);
    this.root.name = 'tf-woodcraft';
    const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.ground = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
    this.ground.renderOrder = -1;
    this.ground.receiveShadow = true;
    this.ground.raycast = () => undefined;
    this.root.add(this.ground);
    this.chips = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
    this.chips.renderOrder = -1;
    this.chips.receiveShadow = true;
    this.chips.raycast = () => undefined;
    this.root.add(this.chips);
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    this.kiln = new THREE.InstancedMesh(kilnGeometry(false), solid, CAP);
    this.heap = new THREE.InstancedMesh(kilnGeometry(true), solid, CAP);
    this.stack = new THREE.InstancedMesh(stackGeometry(), solid, CAP);
    this.hut = new THREE.InstancedMesh(hutGeometry(), solid, CAP);
    this.pile = new THREE.InstancedMesh(logPileGeometry(), solid, CAP * 2);
    this.buck = new THREE.InstancedMesh(sawbuckGeometry(), solid, CAP);
    this.block = new THREE.InstancedMesh(blockGeometry(), solid, CAP);
    this.fresh = new THREE.InstancedMesh(freshStumpGeometry(), solid, CAP * CUT.stumps);
    this.shelter = new THREE.InstancedMesh(shelterGeometry(), solid, CAP);
    this.logHive = new THREE.InstancedMesh(logHiveGeometry(), solid, CAP * BEES.logHives.length);
    this.fence = new THREE.InstancedMesh(windbreakGeometry(BEES.fenceR, BEES.fenceArc), solid, CAP);
    this.landing = new THREE.InstancedMesh(landingGeometry(WASH.reach, WASH.width), solid, CAP);
    this.line = new THREE.InstancedMesh(lineGeometry(WASH.lineLen, WASH.lineBack), solid, CAP);
    this.cloth = new THREE.InstancedMesh(clothGeometry(), this.clothMat(), CAP * CLOTHES);
    this.glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      uniforms: { uTime: fx.time, uPx: this.beePx, uDay: fx.day },
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.glow.name = 'tf-woodcraft-glow';
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 2;
    this.glow.raycast = () => undefined;
    const gsize = new THREE.Vector2(), gpx = this.beePx;
    this.glow.onBeforeRender = (renderer, _s, camera) => {
      renderer.getDrawingBufferSize(gsize);
      gpx.value = gsize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
    };
    this.root.add(this.glow);
    this.boat = new THREE.InstancedMesh(boatGeometry(), solid, CAP);
    this.nets = new THREE.InstancedMesh(netRackGeometry(), solid, CAP);
    this.fishRack = new THREE.InstancedMesh(fishRackGeometry(), solid, CAP);
    for (const m of [this.kiln, this.heap, this.stack, this.hut, this.pile, this.buck, this.block, this.fresh, this.shelter, this.logHive, this.fence, this.landing, this.line, this.cloth, this.boat, this.nets, this.fishRack]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfWoodcraft?: unknown }).__tfWoodcraft = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}|${st.worldV === 2 ? 0 : st.builds?.length ?? 0}`;
    if (key !== this.key) {
      this.key = key;
      this.env = woodEnv(st) ?? v1WoodEnv(st); // GFX-FAMILY-LAND: the family (v1) world too
      this.seed = st.seed;
      this.list = null;
      this.last.reach = -1;
      const we = washEnv(st);
      this.washes = we ? washPlaces(we, st.seed) : [];
      this.info.washes = this.washes;
      this.shores = we ? fishShores(we, st.seed, this.washes) : [];
      this.info.shores = this.shores;
    }
    this.syncTrees();
    if (this.env && this.trees && !this.list) {
      // keep clear of the fire scars (GFX-BURNS places them with the same ground rules and trees)
      const scars = burns(this.env, this.seed, this.trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
      this.list = hearths(this.env, this.seed, this.trees, scars);
      this.info.hearths = this.list;
      this.cuts = cuttings(this.env, this.seed, this.trees, [...this.list, ...scars]);
      this.info.cuttings = this.cuts;
      this.yards = beeYards(this.env, this.seed, this.trees, [...this.list, ...this.cuts, ...scars]);
      this.info.yards = this.yards;
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? WOOD.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): a hearth sits in a clearing of a wood. */
  private syncTrees(): void {
    const m = this.scene.getObjectByName('tree-colliders') as THREE.InstancedMesh | undefined;
    if (!m) return;
    if (m === this.treeSrc.mesh && m.count === this.treeSrc.count) return;
    this.treeSrc = { mesh: m, count: m.count };
    const pts: { x: number; z: number }[] = [];
    const e = m.instanceMatrix.array;
    for (let i = 0; i < m.count; i++) pts.push({ x: e[i * 16 + 12]!, z: e[i * 16 + 14]! });
    this.trees = new TreeIndex(pts);
    this.info.trees = pts.length;
    this.list = null;
    this.last.reach = -1;
  }

  /** W4: the washing flaps downwind from the line: the lower edge swings most, with a fast flutter. */
  private clothMat(): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTfTime: fx.time, uTfWind: windU.dir, uTfStr: windU.str, uTfGust: windU.gust });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTfTime;\nuniform vec2 uTfWind;\nuniform float uTfStr;\nuniform float uTfGust;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    mat3 im = mat3(instanceMatrix);
    vec3 wl = transpose(im) * vec3(uTfWind.x, 0.0, uTfWind.y) / dot(im[0], im[0]);
    float ph = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.53;
    float h = clamp(-transformed.y / 0.6, 0.0, 1.0);
    float swing = (0.15 + 0.5 * uTfStr + 0.3 * uTfGust) * h;
    transformed += wl * swing * (0.6 + 0.4 * sin(uTfTime * 1.7 + ph));
    transformed.z += h * (0.04 + 0.08 * uTfStr) * sin(uTfTime * 7.0 + transformed.x * 9.0 + ph);
  }
  #endif`);
    };
    m.customProgramCacheKey = () => 'tf-woodcraft-cloth';
    return m;
  }

  /** The i-th bee cloud (one draw; geometry and material shared). */
  private beeCloud(i: number): THREE.Points {
    let p = this.bees[i];
    if (p) return p;
    if (!this.beeGeo || !this.beeMat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BEE_N * 3), 3));
      const seeds = new Float32Array(BEE_N * 4);
      for (let k = 0; k < seeds.length; k++) seeds[k] = rnd(k * 7.31 + 11);
      g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 2), 8);
      this.beeGeo = g;
      this.beeMat = new THREE.ShaderMaterial({ uniforms: { uTime: fx.time, uPx: this.beePx }, vertexShader: BEE_VERT, fragmentShader: BEE_FRAG });
    }
    p = new THREE.Points(this.beeGeo, this.beeMat);
    p.name = 'tf-woodcraft-bees';
    p.raycast = () => undefined;
    const px = this.beePx, size = new THREE.Vector2();
    p.onBeforeRender = (renderer, _s, camera) => {
      renderer.getDrawingBufferSize(size);
      px.value = size.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
    };
    this.bees.push(p);
    this.root.add(p);
    return p;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const near = (this.list ?? []).filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const nearC = this.cuts.filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const nearY = this.yards.filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const nearW = this.washes.filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const nearF = this.shores.filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const sk = [...near, ...nearC, ...nearY, ...nearW, ...nearF].map((q) => `${q.x.toFixed(1)},${q.z.toFixed(1)}`).join('|');
    if (sk === this.shownKey) return;
    this.shownKey = sk;
    this.ground.geometry.dispose();
    this.ground.geometry = hearthGroundGeometry(near, h);
    this.chips.geometry.dispose();
    this.chips.geometry = hearthGroundGeometry(nearC, h, CUT.chipsR, [0.2, 0.15, 0.085], [0.07, 0.05, 0.03]);
    let np = 0, nb = 0, nc = 0, nf = 0;
    for (const q of nearC) {
      const v = 0.9 + 0.2 * q.tint;
      for (const [px, pz, py] of CUT.piles) {
        const p = partAt(q, px, pz);
        this.dummy.position.set(p.x, Math.min(h(p.x, p.z), h(p.x + 1.5, p.z), h(p.x - 1.5, p.z)) - 0.06, p.z);
        this.dummy.rotation.set(0, q.yaw + Math.PI / 2 + py, 0);
        this.dummy.scale.setScalar(0.9 + 0.2 * q.tint);
        this.dummy.updateMatrix();
        this.pile.setMatrixAt(np, this.dummy.matrix);
        this.pile.setColorAt(np++, this.col.setRGB(v, v, v));
      }
      const bp = partAt(q, CUT.buck.x, CUT.buck.z);
      this.dummy.position.set(bp.x, h(bp.x, bp.z) - 0.03, bp.z);
      this.dummy.rotation.set(0, q.yaw + 0.3, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.buck.setMatrixAt(nb, this.dummy.matrix);
      this.buck.setColorAt(nb++, this.col.setRGB(v, v, v));
      this.dummy.position.set(q.x, h(q.x, q.z) - 0.03, q.z);
      this.dummy.rotation.set(0, q.yaw, 0);
      this.dummy.updateMatrix();
      this.block.setMatrixAt(nc, this.dummy.matrix);
      this.block.setColorAt(nc++, this.col.setRGB(v, v, v));
      for (const st of q.stumps) {
        this.dummy.position.set(st.x, h(st.x, st.z) - 0.05, st.z);
        this.dummy.rotation.set(0, st.x * 1.7, 0);
        this.dummy.scale.set(st.s, 0.8 + 0.4 * st.s, st.s);
        this.dummy.updateMatrix();
        this.fresh.setMatrixAt(nf, this.dummy.matrix);
        this.fresh.setColorAt(nf++, this.col.setRGB(v, v, v));
      }
    }
    let ny = 0, nl = 0, nbz = 0;
    for (const q of nearY) {
      const v = 0.9 + 0.2 * q.tint;
      this.dummy.position.set(q.x, h(q.x, q.z) - 0.04, q.z);
      this.dummy.rotation.set(0, q.yaw, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.shelter.setMatrixAt(ny, this.dummy.matrix);
      this.shelter.setColorAt(ny, this.col.setRGB(v, v, v));
      this.fence.setMatrixAt(ny++, this.dummy.matrix);
      BEES.logHives.forEach(([lx, lz], k) => {
        const p = partAt(q, lx, lz);
        this.dummy.position.set(p.x, h(p.x, p.z) - 0.04, p.z);
        this.dummy.rotation.set(0, q.yaw + (rnd(k + q.x) - 0.5) * 0.5, 0);
        this.dummy.scale.set(1, 0.85 + 0.3 * rnd(k * 3 + q.z), 1);
        this.dummy.updateMatrix();
        this.logHive.setMatrixAt(nl, this.dummy.matrix);
        this.logHive.setColorAt(nl++, this.col.setRGB(v, v, v));
      });
      const bee = this.beeCloud(nbz++);
      bee.position.set(q.x, h(q.x, q.z), q.z);
      bee.rotation.set(0, q.yaw, 0);
      bee.visible = true;
    }
    for (let i = nbz; i < this.bees.length; i++) this.bees[i]!.visible = false;
    let nw = 0, ncl = 0;
    for (const q of nearW) {
      const v = 0.9 + 0.2 * q.tint;
      this.dummy.position.set(q.x, q.bank + 0.05, q.z);
      this.dummy.rotation.set(0, q.yaw, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.landing.setMatrixAt(nw, this.dummy.matrix);
      this.landing.setColorAt(nw, this.col.setRGB(v, v, v));
      // the line's foot: the lower of its two poles' ground
      const p0 = partAt(q, -WASH.lineLen / 2, -WASH.lineBack), p1 = partAt(q, WASH.lineLen / 2, -WASH.lineBack);
      const gy = Math.min(h(p0.x, p0.z), h(p1.x, p1.z)) - 0.05;
      this.dummy.position.set(q.x, gy, q.z);
      this.dummy.updateMatrix();
      this.line.setMatrixAt(nw, this.dummy.matrix);
      this.line.setColorAt(nw++, this.col.setRGB(v, v, v));
      for (let k = 0; k < CLOTHES; k++) {
        if (rnd(q.x * 3 + k) < 0.15) continue;
        const lx = -WASH.lineLen / 2 + 0.45 + ((WASH.lineLen - 0.9) * k) / (CLOTHES - 1);
        const p = partAt(q, lx, -WASH.lineBack);
        this.dummy.position.set(p.x, gy + lineY(lx, WASH.lineLen) - 0.01, p.z);
        this.dummy.rotation.set(0, q.yaw, 0);
        const sz = 0.55 + 0.4 * rnd(q.z + k * 7);
        this.dummy.scale.set(sz, 0.7 + 0.8 * rnd(q.x + k * 5), 1);
        this.dummy.updateMatrix();
        this.cloth.setMatrixAt(ncl, this.dummy.matrix);
        const d = DYES[Math.floor(rnd(q.x + q.z + k * 13) * DYES.length)]!;
        this.cloth.setColorAt(ncl++, this.col.setRGB(d[0]!, d[1]!, d[2]!));
      }
    }
    let nfs = 0;
    for (const q of nearF) {
      const v = 0.9 + 0.2 * q.tint;
      for (const [mesh, part, turn] of [[this.boat, FISH.boat, 0.12], [this.nets, FISH.nets, -0.2], [this.fishRack, FISH.fish, 0.25]] as const) {
        const p = partAt(q, part.x, part.z);
        this.dummy.position.set(p.x, h(p.x, p.z) - 0.05, p.z);
        this.dummy.rotation.set(0, q.yaw + turn, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(nfs, this.dummy.matrix);
        mesh.setColorAt(nfs, this.col.setRGB(v, v, v));
      }
      nfs++;
    }
    this.boat.count = nfs;
    this.nets.count = nfs;
    this.fishRack.count = nfs;
    this.landing.count = nw;
    this.line.count = nw;
    this.cloth.count = ncl;
    this.shelter.count = ny;
    this.fence.count = ny;
    this.logHive.count = nl;
    this.pile.count = np;
    this.buck.count = nb;
    this.block.count = nc;
    this.fresh.count = nf;
    let nk = 0, nh = 0, ns = 0, nu = 0, nsm = 0;
    const gpos: number[] = [], gph: number[] = [];
    const vents = kilnGlowPoints();
    for (const q of near) {
      const y = h(q.x, q.z);
      const v = 0.9 + 0.2 * q.tint;
      this.dummy.rotation.set(0, q.yaw, 0);
      if (q.burning) {
        this.dummy.position.set(q.x, y - 0.05, q.z);
        const r = LAYOUT.kilnR * (0.9 + 0.2 * q.tint);
        this.dummy.scale.set(r, LAYOUT.kilnH * (0.9 + 0.2 * q.tint), r);
        this.dummy.updateMatrix();
        this.kiln.setMatrixAt(nk, this.dummy.matrix);
        this.kiln.setColorAt(nk++, this.col.setRGB(v, v, v));
        const kr = LAYOUT.kilnR * (0.9 + 0.2 * q.tint), kh = LAYOUT.kilnH * (0.9 + 0.2 * q.tint);
        const c = Math.cos(q.yaw), sn = Math.sin(q.yaw);
        vents.forEach(([vx, vy, vz], k) => {
          gpos.push(q.x + (vx * c + vz * sn) * kr, y - 0.05 + vy * kh, q.z + (-vx * sn + vz * c) * kr);
          gph.push(rnd(q.x + k * 3.7));
        });
        let sm = this.smokes[nsm];
        if (!sm) {
          sm = createSmokeFx(SMOKE_SCALE, SMOKE_ALPHA);
          this.smokes.push(sm);
          this.root.add(sm);
        }
        // the smoke's puffs start 1.05 (× its scale) above its origin: start them at the kiln's top
        sm.position.set(q.x, y + LAYOUT.kilnH * 0.9 - 1.05 * SMOKE_SCALE, q.z);
        sm.visible = true;
        nsm++;
      } else {
        this.dummy.position.set(q.x, y - 0.05, q.z);
        this.dummy.scale.setScalar(LAYOUT.kilnR * (0.9 + 0.2 * q.tint));
        this.dummy.updateMatrix();
        this.heap.setMatrixAt(nh, this.dummy.matrix);
        this.heap.setColorAt(nh++, this.col.setRGB(v, v, v));
      }
      const sp = partAt(q, LAYOUT.stack.x, LAYOUT.stack.z);
      this.dummy.position.set(sp.x, Math.min(h(sp.x, sp.z), h(sp.x + 1, sp.z), h(sp.x - 1, sp.z)) - 0.05, sp.z);
      this.dummy.rotation.set(0, q.yaw + Math.PI / 2, 0);
      this.dummy.scale.set(LAYOUT.stack.len * (0.8 + 0.4 * q.tint), 1, 1);
      this.dummy.updateMatrix();
      this.stack.setMatrixAt(ns, this.dummy.matrix);
      this.stack.setColorAt(ns++, this.col.setRGB(v, v, v));
      const hp = partAt(q, LAYOUT.hut.x, LAYOUT.hut.z);
      this.dummy.position.set(hp.x, h(hp.x, hp.z) - 0.05, hp.z);
      // the door faces the kiln
      this.dummy.rotation.set(0, Math.atan2(q.x - hp.x, q.z - hp.z), 0);
      this.dummy.scale.setScalar(0.95 + 0.15 * q.tint);
      this.dummy.updateMatrix();
      this.hut.setMatrixAt(nu, this.dummy.matrix);
      this.hut.setColorAt(nu++, this.col.setRGB(v, v, v));
    }
    for (let i = nsm; i < this.smokes.length; i++) this.smokes[i]!.visible = false;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gpos, 3));
    gg.setAttribute('aPhase', new THREE.Float32BufferAttribute(gph, 1));
    this.glow.geometry.dispose();
    this.glow.geometry = gg;
    this.glow.visible = gpos.length > 0;
    this.kiln.count = nk;
    this.heap.count = nh;
    this.stack.count = ns;
    this.hut.count = nu;
    for (const m of [this.kiln, this.heap, this.stack, this.hut, this.pile, this.buck, this.block, this.fresh, this.shelter, this.logHive, this.fence, this.landing, this.line, this.cloth, this.boat, this.nets, this.fishRack]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { hearths: near.length, smoke: nsm, cuttings: nearC.length, stumps: nf, yards: nearY.length, bees: nbz, washes: nw, clothes: ncl, shores: nfs, glow: gpos.length / 3 };
  }
}
