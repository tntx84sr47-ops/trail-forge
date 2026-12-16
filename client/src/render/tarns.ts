/**
 * GFX-TARNS (LIVEOPS): mountain tarns in the hollows of the v2 high ground (tarns-model.ts places them, tarns-art.ts
 * draws them). Per tarn, built once per world: the water (GFX-PONDS' sky-mirroring water with a tarn's dark body and
 * grey gravel shallows), the gravel and scree shore and the granite boulders with the outlet's stony lip; shown within
 * TARN.reach[quality] of the camera. The standing trees and every other LIVEOPS site keep the tarns off them (none
 * stands in the water). v2 only; ?tarns=0 off. QA: window.__tfTarns { on, reach, tarns, shown }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { wallEnv } from './quarry-env.ts';
import { liveopsSites } from './liveops-sites.ts';
import { cellCrags, cellErratics, CRAGS } from './crags-model.ts';
import { cragEnv } from './crags-env.ts';
import { TARN, tarns, tarnsOn, type Tarn, type TarnEnv } from './tarns-model.ts';
import { tarnEnv } from './tarns-env.ts';
import { TARN_DEEP, TARN_REFL, TARN_SHALLOW, tarnShoreGeometry, tarnStonesGeometry } from './tarns-art.ts';
import { pondWaterGeometry, pondWaterMaterial } from './ponds-art.ts';
import { fx } from './fx.ts';

const MOVE_M = 10;

interface Built { tarn: Tarn; water: THREE.Mesh; shore: THREE.Mesh; stones: THREE.Mesh }

export class Tarns {
  /** For specs (window.__tfTarns). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0,
    tarns: [] as Tarn[],
    shown: { tarns: 0 },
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
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    let shown = 0;
    for (const b of this.built) {
      const on = Math.hypot(b.tarn.x - cam.x, b.tarn.z - cam.z) <= reach + b.tarn.r;
      b.water.visible = b.shore.visible = b.stones.visible = on;
      if (on) shown++;
    }
    this.info.shown = { tarns: shown };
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
      return { tarn: t, water, shore, stones };
    });
    this.last.reach = -1;
  }
}
