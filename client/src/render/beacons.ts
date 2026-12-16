/**
 * GFX-BEACONS (LIVEOPS; placement in beacons-model.ts on GFX-WOODCRAFT's ground rules, art in beacons-art.ts): the hill
 * beacons of the v2 Moontrail villages. B1: one beacon per village on the high ground above it — a round dry-stone
 * platform with steps toward home, a tall pole with an iron fire basket, the firewood stacked under a turf cover, the
 * watchman's little turf-roofed hut (GFX-SHIELINGS' hut, smaller): 3 instanced draws within BEACON.reach. B2: at
 * night some are lit (a different set each night): the campfire's flame, embers and smoke in the basket within
 * reach, and from far across the valley a warm glow point (1 additive draw within BEACON.glowReach). Built once per
 * world (and when the standing trees change), clear of the woodcraft and quarry sites, the folds, the shielings and
 * the fire scars. None on Low or battery saver; ?beacons=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { folds, quarries } from './quarry-model.ts';
import { shielings } from './shielings-model.ts';
import { shielingHutGeometry } from './shielings-art.ts';
import { BEACON, beaconLit, beacons, beaconsOn, type Beacon } from './beacons-model.ts';
import { BASKET_Y, beaconPlatformGeometry, woodpileGeometry } from './beacons-art.ts';
import { createFireFx } from './campfire-fx.ts';
import { fx } from './fx.ts';

const CAP = 8;
const MOVE_M = 10;
const SHELTER_SCALE = 0.7;
const FIRE_SCALE = 1.3;

/** A far glow: bigger than the kilns' (a beacon is meant to be seen), at least a few pixels at any distance. */
const BEACON_GLOW_VERT = /* glsl */ `
attribute float aPhase;
uniform float uTime, uPx, uDay;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float night = 1.0 - smoothstep(0.15, 0.5, uDay);
  float flicker = 0.75 + 0.25 * sin(uTime * 7.0 + aPhase * 6.2832) * sin(uTime * 3.1 + aPhase * 2.0);
  vA = night * flicker;
  gl_PointSize = clamp(uPx * 2.4 / max(1.0, -mv.z), 14.0, 90.0) * (0.85 + 0.3 * flicker);
}`;
const BEACON_GLOW_FRAG = /* glsl */ `
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = 1.0 - smoothstep(0.0, 0.35, d);
  float a = ((1.0 - smoothstep(0.0, 1.0, d)) * 0.55 + core * 0.6) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(1.0, 0.38, 0.06), vec3(1.0, 0.78, 0.35), core), min(1.0, a));
  #include <colorspace_fragment>
}`;

export class Beacons {
  /** For specs (window.__tfBeacons). `night`: forced night index for specs (null: from the clock). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    beacons: [] as Beacon[],
    night: null as number | null,
    /** For specs: no flame in the basket (the glow alone). */
    noFlame: false,
    shown: { beacons: 0, fires: 0, glow: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly platform: THREE.InstancedMesh;
  private readonly wood: THREE.InstancedMesh;
  private readonly shelter: THREE.InstancedMesh;
  private readonly fires: THREE.Group[] = [];
  private readonly glow: THREE.Points;
  private readonly px = { value: 400 };
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Beacon[] | null = null;
  private nights = 0;
  private prevTod = -1;
  private last = { x: Infinity, z: Infinity, reach: -1, night: -1, dark: false };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = beaconsOn(search);
    this.root.name = 'tf-beacons';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
    this.platform = new THREE.InstancedMesh(beaconPlatformGeometry(), solid, CAP);
    this.wood = new THREE.InstancedMesh(woodpileGeometry(), solid, CAP);
    this.shelter = new THREE.InstancedMesh(shielingHutGeometry(), solid, CAP);
    this.platform.name = 'tf-beacon-platform';
    for (const m of [this.platform, this.wood, this.shelter]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.root.add(m);
    }
    this.glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      uniforms: { uTime: fx.time, uPx: this.px, uDay: fx.day },
      vertexShader: BEACON_GLOW_VERT,
      fragmentShader: BEACON_GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      // normal blending, not additive: over the bright night sky an added orange turns white
      blending: THREE.NormalBlending,
    }));
    this.glow.name = 'tf-beacon-glow';
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 2;
    this.glow.raycast = () => undefined;
    const gsize = new THREE.Vector2(), gpx = this.px;
    this.glow.onBeforeRender = (renderer, _s, camera) => {
      renderer.getDrawingBufferSize(gsize);
      gpx.value = gsize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
    };
    this.root.add(this.glow);
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfBeacons?: unknown }).__tfBeacons = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    if (this.prevTod < 0) this.prevTod = st.timeOfDay;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}`;
    if (key !== this.key) {
      this.key = key;
      this.env = woodEnv(st);
      this.seed = st.seed;
      this.list = null;
      this.last.reach = -1;
    }
    this.syncTrees();
    if (this.env && this.trees && !this.list) {
      const scars = burns(this.env, this.seed, this.trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
      const hs = hearths(this.env, this.seed, this.trees, scars);
      const cs = cuttings(this.env, this.seed, this.trees, [...hs, ...scars]);
      const ys = beeYards(this.env, this.seed, this.trees, [...hs, ...cs, ...scars]);
      const sites = [...hs, ...cs, ...ys].map((s) => ({ x: s.x, z: s.z, r: 10 }));
      const qs = quarries(this.env, this.seed, this.trees, [...scars, ...sites]).map((q) => ({ x: q.x, z: q.z, r: 22 }));
      const fs = folds(this.env, this.seed, this.trees, [...scars, ...sites, ...qs]).map((f) => ({ x: f.x, z: f.z, r: 10 }));
      const ss = shielings(this.env, this.seed, this.trees, [...scars, ...sites, ...qs, ...fs]).map((s) => ({ x: s.x, z: s.z, r: 14 }));
      this.list = beacons(this.env, this.seed, this.trees, [...scars, ...sites, ...qs, ...fs, ...ss]);
      this.info.beacons = this.list;
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? BEACON.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    // nights counted on this device: a new night begins each time the clock passes noon (so an evening and the dawn
    // after it are one night); the state keeps no day count
    if (this.prevTod < 0.5 && st.timeOfDay >= 0.5) this.nights++;
    this.prevTod = st.timeOfDay;
    const night = this.info.night ?? this.nights;
    const dark = fx.day.value < 0.5;
    if (reach === this.last.reach && night === this.last.night && dark === this.last.dark && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach, night, dark };
    this.refill(game, cam, reach, BEACON.glowReach[st.quality] ?? 0, night, dark);
  }

  /** The standing trees (the forest's tree colliders): none round a beacon. */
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

  private refill(game: Game, cam: THREE.Vector3, reach: number, glowReach: number, night: number, dark: boolean): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const all = this.list ?? [];
    const near = all.filter((b) => Math.hypot(b.x - cam.x, b.z - cam.z) <= reach).slice(0, CAP);
    const put = (m: THREE.InstancedMesh, i: number, x: number, z: number, yaw: number, s: number, sink: number) => {
      this.dummy.position.set(x, Math.min(h(x, z), h(x + 1, z), h(x - 1, z), h(x, z + 1), h(x, z - 1)) - sink, z);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      m.setMatrixAt(i, this.dummy.matrix);
      m.setColorAt(i, this.col.setRGB(1, 1, 1));
    };
    const foot = (b: Beacon) => {
      let y = Infinity;
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2;
        y = Math.min(y, h(b.x + Math.sin(t) * BEACON.platform.r, b.z + Math.cos(t) * BEACON.platform.r));
      }
      return Math.min(y, h(b.x, b.z));
    };
    near.forEach((b, i) => {
      this.dummy.position.set(b.x, foot(b), b.z);
      this.dummy.rotation.set(0, b.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.platform.setMatrixAt(i, this.dummy.matrix);
      this.platform.setColorAt(i, this.col.setRGB(1, 1, 1));
      const w = partAt(b, BEACON.wood.x, BEACON.wood.z), s = partAt(b, BEACON.shelter.x, BEACON.shelter.z);
      put(this.wood, i, w.x, w.z, b.yaw + Math.PI / 2, 1, 0.05);
      // the shelter's door looks toward the platform (its +z)
      put(this.shelter, i, s.x, s.z, Math.atan2(b.x - s.x, b.z - s.z), SHELTER_SCALE, 0.05);
    });
    this.dummy.scale.set(1, 1, 1);
    for (const m of [this.platform, this.wood, this.shelter]) {
      m.count = near.length;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    // B2: tonight's lit beacons: the fire in the basket near, the glow far
    let nf = 0;
    const gpos: number[] = [], gph: number[] = [];
    for (const b of all) {
      if (!beaconLit(b, night)) continue;
      const d = Math.hypot(b.x - cam.x, b.z - cam.z);
      const top = foot(b) + BASKET_Y + 0.08;
      if (d <= glowReach) {
        gpos.push(b.x, top + 0.75, b.z);
        gph.push(b.tint);
      }
      if (dark && d <= reach && nf < CAP && !this.info.noFlame) {
        let f = this.fires[nf];
        if (!f) {
          f = createFireFx(FIRE_SCALE);
          this.fires.push(f);
          this.root.add(f);
        }
        f.position.set(b.x, top, b.z);
        f.visible = true;
        nf++;
      }
    }
    for (let i = nf; i < this.fires.length; i++) this.fires[i]!.visible = false;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gpos, 3));
    gg.setAttribute('aPhase', new THREE.Float32BufferAttribute(gph, 1));
    this.glow.geometry.dispose();
    this.glow.geometry = gg;
    this.glow.visible = gpos.length > 0;
    this.info.shown = { beacons: near.length, fires: nf, glow: gpos.length / 3 };
  }
}
