/**
 * GFX-TARNS (LIVEOPS): mountain tarns in the hollows of the v2 high ground (tarns-model.ts places them, tarns-art.ts
 * draws them). Per tarn, built once per world: the water (GFX-PONDS' sky-mirroring water with a tarn's dark body and
 * grey gravel shallows), the gravel and scree shore and the granite boulders with the outlet's stony lip; shown within
 * TARN.reach[quality] of the camera. The standing trees and every other LIVEOPS site keep the tarns off them (none
 * stands in the water). T2: the boggy margin on the flat side (GFX-MARSH's sedge tussocks and cotton grass, instanced)
 * and a pair of ducks (GFX-PONDS' mallards) paddling slowly out on the bigger tarns. v2 only; ?tarns=0 off.
 * QA: window.__tfTarns { on, reach, tarns, shown }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { wallEnv } from './quarry-env.ts';
import { liveopsSites } from './liveops-sites.ts';
import { cellCrags, cellErratics, CRAGS } from './crags-model.ts';
import { cragEnv } from './crags-env.ts';
import { bogOf, TARN, tarnDucksOf, tarns, tarnsOn, type Tarn, type TarnEnv } from './tarns-model.ts';
import { cottonGeometry, tussockGeometry } from './marsh-art.ts';
import { partAt } from './woodcraft-model.ts';
import { tarnEnv } from './tarns-env.ts';
import { TARN_DEEP, TARN_REFL, TARN_SHALLOW, tarnShoreGeometry, tarnStonesGeometry } from './tarns-art.ts';
import { duckGeometry, pondWaterGeometry, pondWaterMaterial } from './ponds-art.ts';
import { fx } from './fx.ts';

const MOVE_M = 10;
const CAP_BOG = 600;
const CAP_DUCKS = 12;

interface Built { tarn: Tarn; water: THREE.Mesh; shore: THREE.Mesh; stones: THREE.Mesh; bog: ReturnType<typeof bogOf> }

export class Tarns {
  /** For specs (window.__tfTarns). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    tarns: [] as Tarn[],
    /** T2: the margin's plants per tarn (same order as tarns) */
    bog: [] as number[],
    shown: { tarns: 0, tussocks: 0, cotton: 0, ducks: 0 },
  };
  private readonly root = new THREE.Group();
  private readonly waterMat: THREE.ShaderMaterial;
  private readonly shoreMat: THREE.MeshStandardMaterial;
  private readonly solid: THREE.MeshStandardMaterial;
  private built: Built[] = [];
  private env: TarnEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private key = '';
  private list: Tarn[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private skyLinked = false;
  private readonly tussocks: THREE.InstancedMesh;
  private readonly cotton: THREE.InstancedMesh;
  private readonly ducks: THREE.InstancedMesh[];
  private readonly dummy = new THREE.Object3D();
  /** the ducks shown: their tarn, frame spot and phase, for the slow drift */
  private duckList: { mesh: number; i: number; t: Tarn; x: number; z: number; ph: number }[] = [];

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = tarnsOn(search);
    this.root.name = 'tf-tarns';
    this.solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
    this.waterMat = pondWaterMaterial(fx.time);
    (this.waterMat.uniforms.deep!.value as THREE.Color).copy(TARN_DEEP);
    (this.waterMat.uniforms.shallow!.value as THREE.Color).copy(TARN_SHALLOW);
    this.waterMat.uniforms.reflBase!.value = TARN_REFL;
    this.shoreMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    const plants = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    // what floats is pulled toward the eye further than the water (see pondWaterMaterial)
    const floating = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14 });
    const mk = (g: THREE.BufferGeometry, cap: number, name: string, mat: THREE.Material) => {
      const m = new THREE.InstancedMesh(g, mat, cap);
      m.name = name;
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      this.root.add(m);
      return m;
    };
    this.tussocks = mk(tussockGeometry(), CAP_BOG, 'tf-tarn-tussocks', plants);
    this.cotton = mk(cottonGeometry(), CAP_BOG, 'tf-tarn-cotton', plants);
    this.ducks = [mk(duckGeometry(true), CAP_DUCKS, 'tf-tarn-drakes', floating), mk(duckGeometry(false), CAP_DUCKS, 'tf-tarn-ducks', floating)];
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfTarns?: unknown }).__tfTarns = this.info;
  }

  update(game: Game, cam: THREE.Vector3): void {
    if (!this.info.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${st.villages.length}`;
    if (key !== this.key) {
      this.key = key;
      this.env = tarnEnv(st);
      this.list = null;
      this.rebuild(game);
    }
    if (!this.env) {
      this.root.visible = false;
      this.info.reach = 0;
      return;
    }
    this.syncTrees();
    this.linkSky();
    if (this.trees && !this.list) {
      this.list = this.place(game);
      this.info.tarns = this.list;
      this.rebuild(game);
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? TARN.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    this.drift();
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** Which tarns show, their margins' plants and their ducks. */
  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const seed = game.state.seed;
    let shown = 0, nt = 0, nc = 0;
    const nd = [0, 0];
    this.duckList = [];
    for (const b of this.built) {
      const t = b.tarn, on = Math.hypot(t.x - cam.x, t.z - cam.z) <= reach + t.r;
      b.water.visible = b.shore.visible = b.stones.visible = on;
      if (!on) continue;
      shown++;
      for (const p of b.bog) {
        const cot = p.kind === 'cotton', m = cot ? this.cotton : this.tussocks, i = cot ? nc : nt;
        if (i >= CAP_BOG) continue;
        this.dummy.position.set(p.x, Math.max(h(p.x, p.z), t.level - (cot ? 0.05 : 0.25)), p.z);
        this.dummy.rotation.set(0, p.yaw, 0);
        this.dummy.scale.setScalar(p.s);
        this.dummy.updateMatrix();
        m.setMatrixAt(i, this.dummy.matrix);
        if (cot) nc++;
        else nt++;
      }
      tarnDucksOf(t, seed).forEach((d, k) => {
        const f = k % 2, i = nd[f]!;
        if (i >= CAP_DUCKS) return;
        this.duckList.push({ mesh: f, i, t, x: d.x, z: d.z, ph: d.yaw });
        nd[f] = i + 1;
      });
    }
    this.tussocks.count = nt;
    this.cotton.count = nc;
    this.ducks.forEach((m, i) => { m.count = nd[i]!; });
    for (const m of [this.tussocks, this.cotton]) m.instanceMatrix.needsUpdate = true;
    this.drift();
    this.info.shown = { tarns: shown, tussocks: nt, cotton: nc, ducks: nd[0]! + nd[1]! };
  }

  /** The ducks paddle slowly round their spot, side by side. */
  private drift(): void {
    if (!this.duckList.length) return;
    const time = fx.time.value;
    for (const d of this.duckList) {
      const a = d.ph + time * 0.04, r = 1.4;
      const w = partAt(d.t, d.x + Math.sin(a) * r, d.z + Math.cos(a) * r);
      this.dummy.position.set(w.x, d.t.level + 0.01 * Math.sin(time * 1.2 + d.ph), w.z);
      this.dummy.rotation.set(0, d.t.yaw + a + Math.PI / 2, 0);
      this.dummy.scale.setScalar(0.9);
      this.dummy.updateMatrix();
      this.ducks[d.mesh]!.setMatrixAt(d.i, this.dummy.matrix);
    }
    for (const m of this.ducks) m.instanceMatrix.needsUpdate = true;
  }

  /** The tarns clear of the standing trees, every other LIVEOPS site and the crags. */
  private place(game: Game): Tarn[] {
    const st = game.state, env = this.env!, trees = this.trees!;
    const w = woodEnv(st);
    const sites = w ? liveopsSites(w, st.seed, trees, wallEnv(st)?.fields ?? []).all : [];
    const ce = cragEnv(st);
    return tarns(env, st.seed).filter((t) => {
      const R = Math.max(...t.radii) + TARN.shore;
      if (trees.near(t.x, t.z, R).length) return false;
      if (sites.some((s) => Math.hypot(s.x - t.x, s.z - t.z) < s.r + R)) return false;
      if (ce) {
        const C = CRAGS.cell;
        for (let cx = Math.floor((t.x - R) / C) - 1; cx <= Math.floor((t.x + R) / C) + 1; cx++) for (let cz = Math.floor((t.z - R) / C) - 1; cz <= Math.floor((t.z + R) / C) + 1; cz++) {
          for (const o of [...cellCrags(ce, st.seed, cx, cz), ...cellErratics(ce, st.seed, cx, cz)]) if (Math.hypot(o.x - t.x, o.z - t.z) < o.r + R) return false;
        }
      }
      return true;
    });
  }

  /** The standing trees (the forest's tree colliders): none in a tarn. */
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

  /** Share the sky dome's colour and sun uniforms (as the ponds do), so the tarns mirror the live sky. */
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

  /** The per-tarn meshes (water, shore, stones), once per world. */
  private rebuild(game: Game): void {
    for (const b of this.built) {
      for (const m of [b.water, b.shore, b.stones]) {
        m.geometry.dispose();
        this.root.remove(m);
      }
    }
    const h = (x: number, z: number) => game.heightAt(x, z);
    this.built = (this.list ?? []).map((t) => {
      const water = new THREE.Mesh(pondWaterGeometry(t), this.waterMat);
      water.name = 'tf-tarn-water';
      water.renderOrder = 2;
      const shore = new THREE.Mesh(tarnShoreGeometry(t, h), this.shoreMat);
      shore.name = 'tf-tarn-shore';
      shore.renderOrder = 1;
      shore.receiveShadow = true;
      const stones = new THREE.Mesh(tarnStonesGeometry(t, h), this.solid);
      stones.name = 'tf-tarn-stones';
      stones.castShadow = true;
      stones.receiveShadow = true;
      for (const m of [water, shore, stones]) {
        m.visible = false;
        m.raycast = () => undefined;
        this.root.add(m);
      }
      return { tarn: t, water, shore, stones, bog: this.env ? bogOf(this.env, t, game.state.seed) : [] };
    });
    this.info.bog = this.built.map((b) => b.bog.length);
    this.last.reach = -1;
  }
}
