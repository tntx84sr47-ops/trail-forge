/**
 * GFX-QUARRY (LIVEOPS; placement in quarry-model.ts on GFX-WOODCRAFT's ground rules, art in quarry-art.ts): the stone
 * work in the v2 Moontrail hills. Q1: a quarry worked into a steep slope a short walk out of a village (two by the
 * Ridge village): the stepped face of fresh-cut stone and its weathered top, the dusty floor in front, a spoil heap,
 * squared blocks stacked ready, a hauling sledge with a block on it and shear legs with a block in the sling. Built
 * once per world (and when the standing trees change), clear of the woodcraft sites and the fire scars; drawn within
 * QUARRY.reach[quality]: 6 draws. None on Low or battery saver; ?quarry=0 off.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, partAt, type WoodEnv } from './woodcraft-model.ts';
import { woodEnv } from './woodcraft-env.ts';
import { QUARRY, quarries, quarryOn, type Quarry } from './quarry-model.ts';
import { blockStackGeometry, floorGeometry, rockFaceGeometry, rockMaterial, shearLegsGeometry, sledgeGeometry, spoilGeometry } from './quarry-art.ts';

const CAP = 16;
const MOVE_M = 10;

export class QuarryLayer {
  /** For specs (window.__tfQuarry). */
  readonly info = {
    on: true, reach: 0, hidden: false, trees: 0, quarries: [] as Quarry[],
    shown: { quarries: 0, faceTris: 0, spoil: 0, stacks: 0, sledges: 0, legs: 0 },
    /** The nearest quarry to (x, z), for specs. */
    near: (x: number, z: number): Quarry | null => {
      let best: Quarry | null = null, bd = Infinity;
      for (const q of this.list ?? []) {
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    },
  };
  private readonly root = new THREE.Group();
  private readonly rock: THREE.Mesh;
  private readonly floor: THREE.Mesh;
  private readonly spoil: THREE.InstancedMesh;
  private readonly stack: THREE.InstancedMesh;
  private readonly sledge: THREE.InstancedMesh;
  private readonly legs: THREE.InstancedMesh;
  private env: WoodEnv | null = null;
  private trees: TreeIndex | null = null;
  private treeSrc: { mesh: THREE.Object3D | null; count: number } = { mesh: null, count: -1 };
  private readonly scene: THREE.Scene;
  private seed = 0;
  private key = '';
  private list: Quarry[] | null = null;
  private last = { x: Infinity, z: Infinity, reach: -1 };
  private shownKey = '';
  private readonly dummy = new THREE.Object3D();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, search: string) {
    this.scene = scene;
    this.info.on = quarryOn(search);
    this.root.name = 'tf-quarry';
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
    this.rock = new THREE.Mesh(new THREE.BufferGeometry(), rockMaterial());
    this.rock.name = 'tf-quarry-rock';
    this.rock.castShadow = true;
    this.rock.receiveShadow = true;
    this.rock.frustumCulled = false;
    this.rock.raycast = () => undefined;
    this.root.add(this.rock);
    const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.floor = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
    this.floor.renderOrder = -1;
    this.floor.receiveShadow = true;
    this.floor.frustumCulled = false;
    this.floor.raycast = () => undefined;
    this.root.add(this.floor);
    this.spoil = new THREE.InstancedMesh(spoilGeometry(), solid, CAP);
    this.stack = new THREE.InstancedMesh(blockStackGeometry(), solid, CAP);
    this.sledge = new THREE.InstancedMesh(sledgeGeometry(), solid, CAP);
    this.legs = new THREE.InstancedMesh(shearLegsGeometry(), solid, CAP);
    for (const m of [this.spoil, this.stack, this.sledge, this.legs]) {
      m.count = 0;
      m.frustumCulled = false;
      m.raycast = () => undefined;
      m.receiveShadow = true;
      m.castShadow = true;
      this.root.add(m);
    }
    if (!this.info.on) return;
    scene.add(this.root);
    (window as unknown as { __tfQuarry?: unknown }).__tfQuarry = this.info;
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
      // keep clear of the fire scars and the woodcraft sites (placed with the same rules and trees)
      const scars = burns(this.env, this.seed, this.trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
      const hs = hearths(this.env, this.seed, this.trees, scars);
      const cs = cuttings(this.env, this.seed, this.trees, [...hs, ...scars]);
      const ys = beeYards(this.env, this.seed, this.trees, [...hs, ...cs, ...scars]);
      const sites = [...hs, ...cs, ...ys].map((s) => ({ x: s.x, z: s.z, r: 10 }));
      this.list = quarries(this.env, this.seed, this.trees, [...scars, ...sites]);
      this.info.quarries = this.list;
    }
    const reach = this.list && !st.batterySaver && !this.info.hidden ? QUARRY.reach[st.quality] ?? 0 : 0;
    this.info.reach = reach;
    this.root.visible = reach > 0;
    if (!reach) return;
    if (reach === this.last.reach && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < MOVE_M) return;
    this.last = { x: cam.x, z: cam.z, reach };
    this.refill(game, cam, reach);
  }

  /** The standing trees (the forest's tree colliders): none on a quarry's floor or face. */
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

  private place(mesh: THREE.InstancedMesh, i: number, q: Quarry, lx: number, lz: number, turn: number, h: (x: number, z: number) => number, sink = 0.05): void {
    const p = partAt(q, lx, lz);
    this.dummy.position.set(p.x, Math.min(h(p.x, p.z), h(p.x + 0.8, p.z), h(p.x - 0.8, p.z), h(p.x, p.z + 0.8), h(p.x, p.z - 0.8)) - sink, p.z);
    this.dummy.rotation.set(0, q.yaw + turn, 0);
    this.dummy.scale.setScalar(1);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
    const v = 0.9 + 0.2 * q.tint;
    mesh.setColorAt(i, this.col.setRGB(v, v, v));
  }

  private refill(game: Game, cam: THREE.Vector3, reach: number): void {
    const h = (x: number, z: number) => game.heightAt(x, z);
    const near = (this.list ?? []).filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) <= reach).slice(0, CAP);
    const sk = near.map((q) => `${q.x.toFixed(1)},${q.z.toFixed(1)}`).join('|');
    if (sk === this.shownKey) return;
    this.shownKey = sk;
    this.rock.geometry.dispose();
    this.rock.geometry = rockFaceGeometry(near, h);
    this.floor.geometry.dispose();
    this.floor.geometry = floorGeometry(near, h);
    near.forEach((q, i) => {
      this.place(this.spoil, i, q, QUARRY.spoil.x, QUARRY.spoil.z, 0.4 + q.tint, h, 0.1);
      this.place(this.stack, i, q, QUARRY.blocks.x, QUARRY.blocks.z, 0.2 - 0.4 * q.tint, h);
      // the sledge points off down the floor, its rope ahead (away from the face)
      this.place(this.sledge, i, q, QUARRY.sledge.x, QUARRY.sledge.z, Math.PI + 0.3 * (q.tint - 0.5), h, 0.03);
      this.place(this.legs, i, q, QUARRY.legs.x, QUARRY.legs.z, q.tint * 2, h, 0);
    });
    for (const m of [this.spoil, this.stack, this.sledge, this.legs]) {
      m.count = near.length;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.info.shown = {
      quarries: near.length,
      faceTris: (this.rock.geometry.getAttribute('position')?.count ?? 0) / 3,
      spoil: near.length, stacks: near.length, sledges: near.length, legs: near.length,
    };
  }
}
