/**
 * GFX-SHIELINGS (LIVEOPS; placement in shielings-model.ts on GFX-WOODCRAFT's ground rules, art in shielings-art.ts):
 * the high summer pastures of the v2 Moontrail worlds. S1: one shieling per village up the hill a long walk out — a
 * dry-stone hut with a turf roof, its door looking down the slope, a stack of peats by the door, a little round stone
 * pen beside (GFX-QUARRY's wall pieces); most are lived in for the summer and their smoke hole smokes (the campfire's
 * smoke, one draw each). Built once per world (and when the standing trees change), clear of the woodcraft and quarry
 * sites and the fire scars; drawn within SHIELING.reach[quality]: 3 instanced draws. S2: one or two peat cuttings
 * round each shieling — a straight bank of dark peat cut back into the flat moss, the wet floor in front with peats
 * spread to dry, rickles of peats stacked on the ground behind (2 draws). S3: a line of small waymark cairns from each
 * village up to its shieling (1 draw, within CAIRN.reach). None on Low or battery saver; ?shielings=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { folds, quarries } from './quarry-model.ts';
import { wallPieceGeometry } from './quarry-art.ts';
import { CAIRN, PEAT, SHIELING, cairns, peatBanks, penPieces, rickles, shielings, shielingsOn, type Cairn, type PeatBank, type Shieling } from './shielings-model.ts';
import { BANK_L, cairnGeometry, peatBankGeometry, peatStackGeometry, rickleGeometry, shielingHutGeometry } from './shielings-art.ts';
import { createSmokeFx } from './campfire-fx.ts';

const CAP = 12;
const PEN_CAP = 12 * 12;
const BANK_CAP = 32;
const RICKLE_CAP = 256;
const CAIRN_CAP = 160;
const MOVE_M = 10;
const SMOKE_SCALE = 1.2;
const SMOKE_ALPHA = 1.6;
/** Share of the shielings lived in this summer (their smoke hole smokes). */
const LIVED = 0.7;

export class Shielings {
  /** For specs (window.__tfShielings). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    shielings: [] as Shieling[],
    /** S2: the peat cuttings round the shielings. */
    banks: [] as PeatBank[],
    /** S3: the waymark cairns from the villages up to their shielings. */
    cairns: [] as Cairn[],
    shown: { huts: 0, peat: 0, pens: 0, smoke: 0, banks: 0, rickles: 0, cairns: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly hut: THREE.InstancedMesh;
  private readonly peat: THREE.InstancedMesh;
  private readonly pen: THREE.InstancedMesh;
  private readonly smokes: THREE.Points[] = [];
  private readonly bank: THREE.InstancedMesh;
  private readonly rickle: THREE.InstancedMesh;
  private readonly cairn: THREE.InstancedMesh;
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Shieling[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = shielingsOn(search);
    this.root.name = 'tf-shielings';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
    this.hut = new THREE.InstancedMesh(shielingHutGeometry(), solid, CAP);
    this.peat = new THREE.InstancedMesh(peatStackGeometry(), solid, CAP);
    this.pen = new THREE.InstancedMesh(wallPieceGeometry(), solid, PEN_CAP);
    this.bank = new THREE.InstancedMesh(peatBankGeometry(), solid, BANK_CAP);
    this.rickle = new THREE.InstancedMesh(rickleGeometry(), solid, RICKLE_CAP);
    this.cairn = new THREE.InstancedMesh(cairnGeometry(), solid, CAIRN_CAP);
    this.hut.name = 'tf-shieling-hut';
    for (const m of [this.hut, this.peat, this.pen, this.bank, this.rickle, this.cairn]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfShielings?: unknown }).__tfShielings = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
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
      // keep clear of the fire scars, the woodcraft sites, the quarries and folds (placed with the same rules and trees)
      const scars = burns(this.env, this.seed, this.trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
      const hs = hearths(this.env, this.seed, this.trees, scars);
      const cs = cuttings(this.env, this.seed, this.trees, [...hs, ...scars]);
      const ys = beeYards(this.env, this.seed, this.trees, [...hs, ...cs, ...scars]);
      const sites = [...hs, ...cs, ...ys].map((s) => ({ x: s.x, z: s.z, r: 10 }));
      const qs = quarries(this.env, this.seed, this.trees, [...scars, ...sites]);
      const fs = folds(this.env, this.seed, this.trees, [...scars, ...sites, ...qs.map((q) => ({ x: q.x, z: q.z, r: 22 }))]);
      this.list = shielings(this.env, this.seed, this.trees, [...scars, ...sites, ...qs.map((q) => ({ x: q.x, z: q.z, r: 22 })), ...fs.map((f) => ({ x: f.x, z: f.z, r: 10 }))]);
      this.info.shielings = this.list;
      this.info.banks = peatBanks(this.env, this.seed, this.list, this.trees);
      this.info.cairns = cairns(this.env, this.list, this.trees);
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? Math.max(SHIELING.reach[st.quality] ?? 0, CAIRN.reach[st.quality] ?? 0) : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, SHIELING.reach[st.quality] ?? 0);
    this.refillMoor(game, cam, SHIELING.reach[st.quality] ?? 0, CAIRN.reach[st.quality] ?? 0);
  }

  /** S2 the peat cuttings and their rickles, S3 the waymark cairns. */
  private refillMoor(game: Game, cam: THREE.Vector3, reach: number, cairnReach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const inR = (p: { x: number; z: number }, r: number) => Math.hypot(p.x - cam.x, p.z - cam.z) <= r;
    const banks = this.info.banks.filter((b) => inR(b, reach)).slice(0, BANK_CAP);
    let nr = 0;
    banks.forEach((b, i) => {
      // the cut floor sits on the lowest ground along the bank
      let y = Infinity;
      for (const [lx, lz] of [[-b.len / 2, 0], [0, 0], [b.len / 2, 0], [-b.len / 2, -PEAT.floor], [b.len / 2, -PEAT.floor], [0, -PEAT.floor]] as const) {
        const p = partAt(b, lx, lz);
        y = Math.min(y, h(p.x, p.z));
      }
      this.dummy.position.set(b.x, y - 0.03, b.z);
      this.dummy.rotation.set(0, b.yaw, 0);
      this.dummy.scale.set(b.len / BANK_L, 1, 1);
      this.dummy.updateMatrix();
      this.bank.setMatrixAt(i, this.dummy.matrix);
      const v = 0.9 + 0.2 * b.tint;
      this.bank.setColorAt(i, this.col.setRGB(v, v, v));
      for (const r of rickles(b)) {
        if (nr >= RICKLE_CAP) break;
        this.dummy.position.set(r.x, Math.min(h(r.x, r.z), h(r.x + 0.3, r.z), h(r.x - 0.3, r.z)) - 0.03, r.z);
        this.dummy.rotation.set(0, r.yaw, 0);
        this.dummy.scale.set(r.s, r.s, r.s);
        this.dummy.updateMatrix();
        this.rickle.setMatrixAt(nr, this.dummy.matrix);
        this.rickle.setColorAt(nr, this.col.setRGB(1, 1, 1));
        nr++;
      }
    });
    const cs = this.info.cairns.filter((c) => inR(c, cairnReach)).slice(0, CAIRN_CAP);
    cs.forEach((c, i) => {
      this.dummy.position.set(c.x, Math.min(h(c.x, c.z), h(c.x + 0.4, c.z), h(c.x - 0.4, c.z), h(c.x, c.z + 0.4), h(c.x, c.z - 0.4)) - 0.05, c.z);
      this.dummy.rotation.set(0, c.yaw, 0);
      this.dummy.scale.set(c.s, c.s, c.s);
      this.dummy.updateMatrix();
      this.cairn.setMatrixAt(i, this.dummy.matrix);
      const v = 0.85 + 0.3 * ((c.s * 7.1) % 1);
      this.cairn.setColorAt(i, this.col.setRGB(v, v, v));
    });
    this.dummy.scale.set(1, 1, 1);
    this.bank.count = banks.length;
    this.rickle.count = nr;
    this.cairn.count = cs.length;
    for (const m of [this.bank, this.rickle, this.cairn]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    Object.assign(this.info.shown, { banks: banks.length, rickles: nr, cairns: cs.length });
  }

  /** The standing trees (the forest's tree colliders): none on a shieling's site. */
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
    const near = (this.list ?? []).filter((s) => Math.hypot(s.x - cam.x, s.z - cam.z) <= reach).slice(0, CAP);
    const { w, d } = SHIELING.hut;
    let nsm = 0, np = 0;
    near.forEach((s, i) => {
      // the hut stands on the lowest of its corners (its walls run a little into the ground)
      let y = Infinity;
      for (const [lx, lz] of [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as const) {
        const p = partAt(s, lx, lz);
        y = Math.min(y, h(p.x, p.z));
      }
      this.dummy.position.set(s.x, y, s.z);
      this.dummy.rotation.set(0, s.yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.hut.setMatrixAt(i, this.dummy.matrix);
      const v = 0.9 + 0.2 * s.tint;
      this.hut.setColorAt(i, this.col.setRGB(v, v, v));
      const pt = partAt(s, SHIELING.peat.x, SHIELING.peat.z);
      this.dummy.position.set(pt.x, Math.min(h(pt.x, pt.z), h(pt.x + 0.7, pt.z), h(pt.x - 0.7, pt.z)) - 0.04, pt.z);
      this.dummy.rotation.set(0, s.yaw + 0.1, 0);
      this.dummy.updateMatrix();
      this.peat.setMatrixAt(i, this.dummy.matrix);
      this.peat.setColorAt(i, this.col.setRGB(1, 1, 1));
      // the pen: GFX-QUARRY's wall pieces round its ring, a little lower than a field wall
      for (const p of penPieces(s)) {
        if (np >= PEN_CAP) break;
        const sx = p.s;
        const yy = Math.min(h(p.x, p.z), h(p.x + Math.sin(p.yaw) * sx, p.z + Math.cos(p.yaw) * sx), h(p.x - Math.sin(p.yaw) * sx, p.z - Math.cos(p.yaw) * sx));
        this.dummy.position.set(p.x, yy - 0.1, p.z);
        this.dummy.rotation.set(0, p.yaw - Math.PI / 2, 0);
        this.dummy.scale.set(sx, 0.85, 1);
        this.dummy.updateMatrix();
        this.pen.setMatrixAt(np, this.dummy.matrix);
        const c = 0.85 + 0.25 * (((p.x * 1.7 + p.z) % 1) + 1) % 1;
        this.pen.setColorAt(np, this.col.setRGB(c, c, c));
        np++;
      }
      this.dummy.scale.set(1, 1, 1);
      // lived in: smoke from the hole in the ridge
      if (s.tint < LIVED) {
        let sm = this.smokes[nsm];
        if (!sm) {
          sm = createSmokeFx(SMOKE_SCALE, SMOKE_ALPHA);
          this.smokes.push(sm);
          this.root.add(sm);
        }
        const hole = partAt(s, w * 0.28, 0);
        sm.position.set(hole.x, y + SHIELING.hut.ridge + 0.4 - 1.05 * SMOKE_SCALE, hole.z);
        sm.visible = true;
        nsm++;
      }
    });
    for (let i = nsm; i < this.smokes.length; i++) this.smokes[i]!.visible = false;
    this.hut.count = near.length;
    this.peat.count = near.length;
    this.pen.count = np;
    for (const m of [this.hut, this.peat, this.pen]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    Object.assign(this.info.shown, { huts: near.length, peat: near.length, pens: np, smoke: nsm });
  }
}
