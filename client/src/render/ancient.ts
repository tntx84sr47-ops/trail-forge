/**
 * GFX-ANCIENT (LIVEOPS; placement in ancient-model.ts on GFX-WOODCRAFT's ground rules, art in ancient-art.ts): the old
 * stones of the v2 Moontrail worlds, older than the villages. A1: stone circles (9–14 weathered, lichened stones, some
 * leaning, one or two fallen, a taller entrance stone) and lone standing stones (one or a pair) on the open high ground
 * far from the villages. A2: round barrows (a grassy mound with a broken kerb of stones round its foot) and dolmens (a
 * capstone on three uprights). All stones in 3 instanced draws (three shapes), the mounds and capstones in 2 more,
 * within ANCIENT.reach. Built once per world (and when the standing trees change), clear of the woodcraft and quarry
 * sites, the folds, the shielings, the beacons and the fire scars. None on Low or battery saver; ?ancient=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { folds, quarries } from './quarry-model.ts';
import { shielings } from './shielings-model.ts';
import { beacons } from './beacons-model.ts';
import { ANCIENT, ancientOn, CAPSTONE, monuments, moundH, type Monument, type Stone } from './ancient-model.ts';
import { capstoneGeometry, moundGeometry, standingStoneGeometry } from './ancient-art.ts';

const CAP_STONES = 220;
const CAP_SITES = 8;
const MOVE_M = 12;
const VARIANTS = 3;

export class Ancient {
  /** For specs (window.__tfAncient). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    monuments: [] as Monument[],
    shown: { monuments: 0, stones: 0, mounds: 0, capstones: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly stones: THREE.InstancedMesh[] = [];
  private readonly mound: THREE.InstancedMesh;
  private readonly cap: THREE.InstancedMesh;
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Monument[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = ancientOn(search);
    this.root.name = 'tf-ancient';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.98, metalness: 0, side: THREE.DoubleSide });
    const soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    for (let v = 0; v < VARIANTS; v++) {
      const m = new THREE.InstancedMesh(standingStoneGeometry(v), solid, CAP_STONES);
      m.name = `tf-ancient-stones-${v}`;
      this.stones.push(m);
    }
    this.mound = new THREE.InstancedMesh(moundGeometry(), soft, CAP_SITES);
    this.cap = new THREE.InstancedMesh(capstoneGeometry(), solid, CAP_SITES);
    this.mound.name = 'tf-ancient-mounds';
    this.cap.name = 'tf-ancient-capstones';
    for (const m of [...this.stones, this.mound, this.cap]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = m !== this.mound;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfAncient?: unknown }).__tfAncient = this.info;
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
      const bs = beacons(this.env, this.seed, this.trees, [...scars, ...sites, ...qs, ...fs, ...ss]).map((b) => ({ x: b.x, z: b.z, r: 12 }));
      this.list = monuments(this.env, this.seed, this.trees, [...scars, ...sites, ...qs, ...fs, ...ss, ...bs]);
      this.info.monuments = this.list;
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? ANCIENT.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): none on a monument. */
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

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const low = (x: number, z: number, r: number) => Math.min(h(x, z), h(x + r, z), h(x - r, z), h(x, z + r), h(x, z - r));
    const near = (this.list ?? []).filter((m) => Math.hypot(m.x - cam.x, m.z - cam.z) <= reach + m.r).slice(0, CAP_SITES);
    const n = [0, 0, 0];
    let nm = 0, nc = 0;
    const putStone = (s: Stone, k: number) => {
      const v = k % VARIANTS, i = n[v]!;
      if (i >= CAP_STONES) return;
      const g = low(s.x, s.z, Math.max(s.w, s.t) * 0.5);
      this.q.setFromAxisAngle(this.axis.set(0, 1, 0), s.yaw);
      if (s.fallen) {
        // lying on its face, toward the stone's own +z, half sunk in the turf
        this.q2.setFromAxisAngle(this.axis.set(1, 0, 0), Math.PI / 2 - 0.06);
        this.q.multiply(this.q2);
        this.v.set(s.x, g + s.t * 0.22, s.z);
      } else {
        this.q2.setFromAxisAngle(this.axis.set(Math.cos(s.leanYaw), 0, -Math.sin(s.leanYaw)), s.lean);
        this.q.premultiply(this.q2);
        this.v.set(s.x, g, s.z);
      }
      this.s.set(s.w, s.h, s.t);
      this.m4.compose(this.v, this.q, this.s);
      const m = this.stones[v]!;
      m.setMatrixAt(i, this.m4);
      const t = 0.82 + 0.3 * s.tint;
      m.setColorAt(i, this.col.setRGB(t, t, t * 0.97));
      n[v] = i + 1;
    };
    let k = 0;
    for (const mo of near) {
      for (const s of mo.stones) putStone(s, k++);
      if (mo.kind === 'barrow') {
        this.q.setFromAxisAngle(this.axis.set(0, 1, 0), mo.yaw);
        this.m4.compose(this.v.set(mo.x, low(mo.x, mo.z, mo.r * 0.7) - 0.05, mo.z), this.q, this.s.set(mo.r, moundH(mo.r), mo.r));
        this.mound.setMatrixAt(nm, this.m4);
        this.mound.setColorAt(nm++, this.col.setRGB(1, 1, 1));
      } else if (mo.kind === 'dolmen') {
        // the capstone over the uprights' middle, tilted down toward the closed back
        const cx = mo.x - 0.55 * Math.sin(mo.yaw), cz = mo.z - 0.55 * Math.cos(mo.yaw);
        const g = Math.min(...mo.stones.map((s) => low(s.x, s.z, 0.4)));
        this.q.setFromAxisAngle(this.axis.set(0, 1, 0), mo.yaw);
        this.q.multiply(this.q2.setFromAxisAngle(this.axis.set(1, 0, 0), -CAPSTONE.tilt));
        this.m4.compose(this.v.set(cx, g + CAPSTONE.y, cz), this.q, this.s.set(CAPSTONE.w, CAPSTONE.t, CAPSTONE.d));
        this.cap.setMatrixAt(nc, this.m4);
        this.cap.setColorAt(nc++, this.col.setRGB(1, 1, 1));
      }
    }
    this.stones.forEach((m, v) => { m.count = n[v]!; });
    this.mound.count = nm;
    this.cap.count = nc;
    for (const m of [...this.stones, this.mound, this.cap]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = { monuments: near.length, stones: n[0]! + n[1]! + n[2]!, mounds: nm, capstones: nc };
  }
}
