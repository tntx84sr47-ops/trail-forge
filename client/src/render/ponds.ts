/**
 * GFX-PONDS (LIVEOPS; placement in ponds-model.ts, art in ponds-art.ts): the still water of the v2 Moontrail worlds.
 * P1 village ponds in the natural hollows a short walk from each village: the live sky mirrored on still dark water,
 * a muddy margin, reedmace and rush clumps round the shore with a trodden gap toward the village, lily pads (some in
 * flower), a few mallards idling and turning slowly. P2 stock ponds on the high pastures by the shielings: dug into
 * the slope, an earth dam on the downhill side, stones at the drinking place, a few rushes. Per near pond 3 draws
 * (water, bank, stones) + 5 instanced draws in all (reeds, rushes, pads ×2, ducks ×2); built once per world (and when
 * the standing trees change), clear of every other LIVEOPS site (liveops-sites.ts), the fields and hay meadows.
 * None on Low or battery saver; ?ponds=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { v1WoodEnv } from './v1-wood-env.ts';
import { wallEnv } from './quarry-env.ts';
import { liveopsSites } from './liveops-sites.ts';
import { ducksOf, padsOf, POND, ponds, pondsOn, reedsOf, type Pond } from './ponds-model.ts';
import { duckGeometry, lilyPadGeometry, pondBankGeometry, pondStonesGeometry, pondWaterGeometry, pondWaterMaterial, reedClumpGeometry, rushClumpGeometry } from './ponds-art.ts';
import { fx } from './fx.ts';

const CAP_REEDS = 240;
const CAP_PADS = 40;
const CAP_DUCKS = 12;
const MOVE_M = 8;

interface Built { pond: Pond; water: THREE.Mesh; bank: THREE.Mesh; stones: THREE.Mesh }

export class Ponds {
  /** For specs (window.__tfPonds). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    ponds: [] as Pond[],
    shown: { ponds: 0, reeds: 0, pads: 0, ducks: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly reeds: THREE.InstancedMesh;
  private readonly rushes: THREE.InstancedMesh;
  private readonly pads: THREE.InstancedMesh[];
  private readonly ducks: THREE.InstancedMesh[];
  private readonly waterMat: THREE.ShaderMaterial;
  private readonly bankMat: THREE.MeshStandardMaterial;
  private readonly solid: THREE.MeshStandardMaterial;
  private built: Built[] = [];
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Pond[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private skyLinked = false;
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();
  /** the ducks shown: their pond, frame spot and phase, for the slow drift in update() */
  private duckList: { mesh: number; i: number; p: Pond; x: number; z: number; yaw: number; ph: number }[] = [];

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = pondsOn(search);
    this.root.name = 'tf-ponds';
    this.solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    this.waterMat = pondWaterMaterial(fx.time);
    this.bankMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    // what floats on the water is pulled toward the eye further than the water (see pondWaterMaterial)
    const floating = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14 });
    const mk = (g: THREE.BufferGeometry, cap: number, name: string, mat: THREE.Material = this.solid) => {
      const m = new THREE.InstancedMesh(g, mat, cap);
      m.name = name;
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      this.root.add(m);
      return m;
    };
    this.reeds = mk(reedClumpGeometry(), CAP_REEDS, 'tf-pond-reeds');
    this.rushes = mk(rushClumpGeometry(), CAP_REEDS, 'tf-pond-rushes');
    this.pads = [mk(lilyPadGeometry(false), CAP_PADS, 'tf-pond-pads', floating), mk(lilyPadGeometry(true), CAP_PADS, 'tf-pond-lilies', floating)];
    this.ducks = [mk(duckGeometry(true), CAP_DUCKS, 'tf-pond-drakes', floating), mk(duckGeometry(false), CAP_DUCKS, 'tf-pond-ducks', floating)];
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfPonds?: unknown }).__tfPonds = this.info;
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
    this.linkSky();
    if (this.env && this.trees && !this.list) {
      const fields = wallEnv(st)?.fields ?? [];
      const s = liveopsSites(this.env, this.seed, this.trees, fields);
      this.list = ponds(this.env, this.seed, this.trees, s.all, fields, s.meadows, s.shielings);
      this.info.ponds = this.list;
      this.rebuild(game);
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? POND.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    this.drift();
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): none on a pond. */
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

  /** Share the sky dome's colour and sun uniforms (as the puddles do), so the ponds mirror the live sky. */
  private linkSky(): void {
    if (this.skyLinked) return;
    this.scene.traverse((o) => {
      const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms;
      if (!this.skyLinked && u?.topColor && u.midColor && u.sunDir && u.sunColor) {
        this.waterMat.uniforms.skyTop = u.topColor;
        this.waterMat.uniforms.skyMid = u.midColor;
        this.waterMat.uniforms.sunDir = u.sunDir;
        this.waterMat.uniforms.sunColor = u.sunColor;
        this.skyLinked = true;
      }
    });
  }

  /** The per-pond meshes (water, bank, stones), once per world. */
  private rebuild(game: Game): void {
    for (const b of this.built) {
      for (const m of [b.water, b.bank, b.stones]) {
        m.geometry.dispose();
        this.root.remove(m);
      }
    }
    const h = (x: number, z: number) => game.heightAt(x, z);
    this.built = (this.list ?? []).map((p) => {
      const water = new THREE.Mesh(pondWaterGeometry(p), this.waterMat);
      water.name = 'tf-pond-water';
      water.renderOrder = 2;
      const bank = new THREE.Mesh(pondBankGeometry(p, h), this.bankMat);
      bank.name = 'tf-pond-bank';
      bank.renderOrder = 1;
      bank.receiveShadow = true;
      const stones = new THREE.Mesh(pondStonesGeometry(p, h), this.solid);
      stones.name = 'tf-pond-stones';
      stones.castShadow = true;
      for (const m of [water, bank, stones]) {
        m.visible = false;
        m.raycast = () => undefined;
        this.root.add(m);
      }
      return { pond: p, water, bank, stones };
    });
    this.last.reach = -1;
  }

  /** The ducks paddle slowly round their spots. */
  private drift(): void {
    if (!this.duckList.length) return;
    const t = fx.time.value;
    for (const d of this.duckList) {
      const a = d.ph + t * 0.05, r = 0.9;
      const lx = d.x + Math.sin(a) * r, lz = d.z + Math.cos(a) * r;
      const w = partAt(d.p, lx, lz);
      this.dummy.position.set(w.x, d.p.level + 0.01 * Math.sin(t * 1.3 + d.ph), w.z);
      // heading along the little circle (+z forward), turned by the pond's frame
      this.dummy.rotation.set(0, d.p.yaw + a + Math.PI / 2, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.ducks[d.mesh]!.setMatrixAt(d.i, this.dummy.matrix);
    }
    for (const m of this.ducks) m.instanceMatrix.needsUpdate = true;
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    let shown = 0, nr = 0, nu = 0;
    const np = [0, 0], nd = [0, 0];
    this.duckList = [];
    for (const b of this.built) {
      const p = b.pond, on = Math.hypot(p.x - cam.x, p.z - cam.z) <= reach + p.r;
      b.water.visible = b.bank.visible = b.stones.visible = on;
      if (!on) continue;
      shown++;
      for (const r of reedsOf(p, this.seed)) {
        const w = partAt(p, r.x, r.z);
        const m = r.kind ? this.rushes : this.reeds;
        const i = r.kind ? nu : nr;
        if (i >= CAP_REEDS) continue;
        this.dummy.position.set(w.x, Math.max(h(w.x, w.z), p.level - 0.2), w.z);
        this.dummy.rotation.set(0, (r.x * 7.3 + r.z * 3.1) % 6.28, 0);
        const s = r.h * (r.kind ? 0.8 : 1);
        const fr = (((r.x * 13.7) % 1) + 1) % 1;
        this.dummy.scale.set(s * (0.9 + 0.3 * fr), s, s);
        this.dummy.updateMatrix();
        m.setMatrixAt(i, this.dummy.matrix);
        m.setColorAt(i, this.col.setRGB(1, 1, 1));
        if (r.kind) nu++;
        else nr++;
      }
      padsOf(p, this.seed).forEach((q, k) => {
        const f = k % 4 === 0 ? 1 : 0, i = np[f]!;
        if (i >= CAP_PADS) return;
        const w = partAt(p, q.x, q.z);
        this.dummy.position.set(w.x, p.level + 0.035, w.z);
        this.dummy.rotation.set(0, k * 2.4, 0);
        this.dummy.scale.set(q.r, q.r, q.r);
        this.dummy.updateMatrix();
        this.pads[f]!.setMatrixAt(i, this.dummy.matrix);
        this.pads[f]!.setColorAt(i, this.col.setRGB(1, 1, 1));
        np[f] = i + 1;
      });
      ducksOf(p, this.seed).forEach((d, k) => {
        const f = k % 2, i = nd[f]!;
        if (i >= CAP_DUCKS) return;
        this.ducks[f]!.setColorAt(i, this.col.setRGB(1, 1, 1));
        this.duckList.push({ mesh: f, i, p, x: d.x, z: d.z, yaw: d.yaw, ph: d.yaw });
        nd[f] = i + 1;
      });
    }
    this.reeds.count = nr;
    this.rushes.count = nu;
    this.pads.forEach((m, i) => { m.count = np[i]!; });
    this.ducks.forEach((m, i) => { m.count = nd[i]!; });
    for (const m of [this.reeds, this.rushes, ...this.pads, ...this.ducks]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.drift();
    this.info.shown = { ponds: shown, reeds: nr + nu, pads: np[0]! + np[1]!, ducks: nd[0]! + nd[1]! };
  }
}
