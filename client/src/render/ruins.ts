/**
 * GFX-RUINS (LIVEOPS; placement in ruins-model.ts on GFX-WOODCRAFT's ground rules, art in ruins-art.ts): the deserted
 * places of the v2 Moontrail worlds. R1 deserted steadings: a roofless cottage with broken gables and tumbled walls,
 * a fallen roof-beam, nettles and an elder grown up inside, its kale-yard wall beside. R2 ruined towers: the stump of
 * a round keep with a jagged top, a doorway, ivy up one side and its fallen stones heaped round the foot. 4 instanced
 * draws (two variants of each) within RUIN.reach. Built once per world (and when the standing trees change), clear of
 * the woodcraft and quarry sites, the folds, the shielings, the beacons, the old stones and the fire scars. None on
 * Low or battery saver; ?ruins=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { folds, quarries } from './quarry-model.ts';
import { shielings } from './shielings-model.ts';
import { beacons } from './beacons-model.ts';
import { monuments } from './ancient-model.ts';
import { footprint, RUIN, ruins, ruinsOn, type Ruin } from './ruins-model.ts';
import { steadingGeometry, towerGeometry } from './ruins-art.ts';

const CAP = 6;
const MOVE_M = 12;

export class Ruins {
  /** For specs (window.__tfRuins). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    ruins: [] as Ruin[],
    shown: { steadings: 0, towers: 0 },
  };
  private readonly root = new THREE.Group();
  /** [steading v0, steading v1, tower v0, tower v1] */
  private readonly meshes: THREE.InstancedMesh[] = [];
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Ruin[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = ruinsOn(search);
    this.root.name = 'tf-ruins';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
    const geos = [steadingGeometry(0), steadingGeometry(1), towerGeometry(0), towerGeometry(1)];
    geos.forEach((g, i) => {
      const m = new THREE.InstancedMesh(g, solid, CAP);
      m.name = `tf-ruins-${i < 2 ? 'steading' : 'tower'}-${i % 2}`;
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.meshes.push(m);
      this.root.add(m);
    });
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfRuins?: unknown }).__tfRuins = this.info;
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
      const ms = monuments(this.env, this.seed, this.trees, [...scars, ...sites, ...qs, ...fs, ...ss, ...bs]).map((m) => ({ x: m.x, z: m.z, r: m.r + 6 }));
      this.list = ruins(this.env, this.seed, this.trees, [...scars, ...sites, ...qs, ...fs, ...ss, ...bs, ...ms]);
      this.info.ruins = this.list;
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? RUIN.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): none on a ruin. */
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
    const near = (this.list ?? []).filter((r) => Math.hypot(r.x - cam.x, r.z - cam.z) <= reach);
    const n = [0, 0, 0, 0];
    for (const r of near) {
      const mi = (r.kind === 'tower' ? 2 : 0) + r.variant, i = n[mi]!;
      if (i >= CAP) continue;
      // the walls stand on the lowest ground under the building (sunk into the slope on its high side)
      const pts = r.kind === 'tower' ? footprint('tower').slice(0, 6).map(([a, b]) => [a * 0.6, b * 0.6]) : footprint('steading').slice(0, 5);
      let y = Infinity;
      for (const [lx, lz] of pts) {
        const p = partAt(r, lx!, lz!);
        y = Math.min(y, h(p.x, p.z));
      }
      this.dummy.position.set(r.x, y - 0.05, r.z);
      this.dummy.rotation.set(0, r.yaw, 0);
      this.dummy.updateMatrix();
      const m = this.meshes[mi]!;
      m.setMatrixAt(i, this.dummy.matrix);
      const t = 0.88 + 0.24 * r.tint;
      m.setColorAt(i, this.col.setRGB(t, t, t));
      n[mi] = i + 1;
    }
    this.meshes.forEach((m, i) => {
      m.count = n[i]!;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    this.info.shown = { steadings: n[0]! + n[1]!, towers: n[2]! + n[3]! };
  }
}
