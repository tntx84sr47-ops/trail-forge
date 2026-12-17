/**
 * GFX-28 (ITEMS/GFX): your goods wait at the hub (hub-crates-model.ts). Beside each GFX-26 table (it reads HubStall's
 * placement), past the end opposite the GFX-27 rack, a crate per member with something waiting at that hub: a cloth tag
 * in the member's colour on its front and their goods heaped on its top (GFX-7 shapes; gear wrapped in canvas).
 * Cost: 6 instanced draws in total (crates, tags, 4 goods shapes), no shadows on the goods; rebuilt only when the look
 * changes (checked 4× a second). Hides under draw-call pressure like GFX-7. Off with ?hubcrates=0.
 * QA readout: window.__tfHubCrates.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { goodsLayout, type GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import { TABLE } from './hub-stall-model.ts';
import type { HubStall } from './hub-stall.ts';
import { crateX, cratesKey, waitingAt, CRATES_MAX, type Waiting } from './hub-crates-model.ts';

const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];
const PER_SHAPE = 96;
const MAX_CRATES = CRATES_MAX * 2;
const CRATE = { w: 0.62, h: 0.42, d: 0.5 } as const;

export function hubCratesOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hubcrates') !== '0';
}

/** A plank crate with two bands, origin on the ground under its centre. */
function crateGeometry(): THREE.BufferGeometry {
  const { w, h, d } = CRATE;
  const parts = [
    new THREE.BoxGeometry(w * 0.94, h * 0.94, d * 0.94).translate(0, h / 2, 0),
    new THREE.BoxGeometry(w, h * 0.14, d).translate(0, h * 0.2, 0),
    new THREE.BoxGeometry(w, h * 0.14, d).translate(0, h * 0.8, 0),
  ];
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class HubCrates {
  readonly group = new THREE.Group();
  private crates: THREE.InstancedMesh;
  private tags: THREE.InstancedMesh;
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private readonly stall: HubStall;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = hubCratesOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: per hub, who has what waiting (refreshed 4× a second). */
  waiting: Record<string, Waiting[]> = {};
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D, stall: HubStall) {
    this.stall = stall;
    this.group.name = 'hub-crates';
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string) => {
      const mesh = new THREE.InstancedMesh(g, mat, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.name = name;
      this.group.add(mesh);
      return mesh;
    };
    this.crates = inst(crateGeometry(), new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.9, metalness: 0 }), MAX_CRATES, 'hub-crates-box');
    this.crates.castShadow = true;
    // A cloth tag tied to the crate's front: hangs from the top band.
    this.tags = inst(new THREE.BoxGeometry(0.12, 0.2, 0.015), new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), MAX_CRATES, 'hub-crates-tag');
    for (const s of SHAPES) {
      this.meshes.set(s, inst(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), PER_SHAPE, 'hub-crates-' + s));
    }
    parent.add(this.group);
    (globalThis as { __tfHubCrates?: HubCrates }).__tfHubCrates = this;
  }

  /** Once a frame, after HubStall.sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, calls: number, heightAt: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    const stalls = this.stall.stalls;
    this.waiting = {};
    for (const s of stalls) this.waiting[s.v] = waitingAt(state, s.v);
    const key = stalls.map((s) => `${cratesKey(s.v, this.waiting[s.v])}@${s.tx.toFixed(1)},${s.tz.toFixed(1)}`).join(';');
    if (key === this.key) return;
    this.key = key;
    let k = 0;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const s of stalls) {
      const ry = s.a + Math.PI / 2;
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      this.waiting[s.v].forEach((w, i) => {
        if (k >= MAX_CRATES) return;
        const lx = crateX(i, TABLE.w);
        const x = s.tx + lx * cos;
        const z = s.tz - lx * sin;
        const y = heightAt(x, z);
        const turn = ry + (i % 2 ? 0.12 : -0.08); // set down by hand, not on a grid
        this.q.setFromEuler(this.e.set(0, turn, 0));
        this.crates.setMatrixAt(k, this.m.compose(this.v.set(x, y, z), this.q, this.one));
        // The tag on the side facing out of the corner (crate-local +z), hanging below the top band.
        const tz = CRATE.d / 2 + 0.01;
        this.tags.setMatrixAt(k, this.m.compose(this.v.set(x + tz * Math.sin(turn), y + CRATE.h * 0.62, z + tz * Math.cos(turn)), this.q, this.one));
        this.tags.setColorAt(k, this.c.setHex(w.color));
        const ct = Math.cos(turn);
        const st = Math.sin(turn);
        for (const p of goodsLayout(w.goods, 0.27)) {
          const mesh = this.meshes.get(p.shape)!;
          const j = n.get(p.shape)!;
          if (j >= PER_SHAPE) continue;
          this.v.set(x + p.x * ct + p.z * st, y + CRATE.h + p.y, z - p.x * st + p.z * ct);
          this.q.setFromEuler(this.e.set(0, turn + p.ry, 0));
          mesh.setMatrixAt(j, this.m.compose(this.v, this.q, this.one));
          mesh.setColorAt(j, this.c.setHex(p.color));
          n.set(p.shape, j + 1);
        }
        k++;
      });
    }
    for (const mesh of [this.crates, this.tags]) {
      mesh.count = k;
      mesh.visible = k > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.tags.instanceColor) this.tags.instanceColor.needsUpdate = true;
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Crates drawn now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.crates.count : 0;
  }
}
