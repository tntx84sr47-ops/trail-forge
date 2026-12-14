/**
 * GFX-7 (ITEMS/GFX): crates show their goods. Every near crate (≤ 24 m from the player, built) gets a small heap on
 * its top that matches what it holds (store-goods-model.ts). Cost: 4 instanced draws in total, whatever the number of
 * crates, ≤ 60 triangles a piece, no shadows. It hides itself under draw-call pressure (≥ 145 calls, back at ≤ 125,
 * like the village decor). Off with ?goods=0.
 */
import * as THREE from 'three';
import type { GameState, PlacedBuild } from '@shared/index.ts';
import { contentsOf, isContainer } from '@shared/container.ts';
import { nativeStoreOf } from '@shared/npc-storage.ts';
import { goodsLayout, layoutKey, type GoodsShape } from './store-goods-model.ts';

export const GOODS_NEAR = 24;
const PER_SHAPE = 96;
const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];

export function goodsOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('goods') !== '0';
}

function geometry(s: GoodsShape): THREE.BufferGeometry {
  if (s === 'log') return new THREE.CylinderGeometry(0.072, 0.078, 0.34, 7).rotateZ(Math.PI / 2);
  if (s === 'block') return new THREE.BoxGeometry(0.22, 0.09, 0.13);
  if (s === 'sack') return new THREE.SphereGeometry(0.11, 8, 6).scale(1, 0.72, 0.9);
  return new THREE.IcosahedronGeometry(0.08, 1).scale(1, 0.72, 0.95);
}

export class StoreGoods {
  readonly group = new THREE.Group();
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private key = '';
  private budgetOk = true;
  private budgetAt = 0;
  private on = goodsOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal. */
  forced: boolean | null = null;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D) {
    this.group.name = 'store-goods';
    for (const s of SHAPES) {
      const mesh = new THREE.InstancedMesh(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), PER_SHAPE);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.name = 'store-goods-' + s;
      this.meshes.set(s, mesh);
      this.group.add(mesh);
    }
    parent.add(this.group);
    (globalThis as { __tfGoods?: StoreGoods }).__tfGoods = this;
  }

  /** Once a frame after the buildings sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    this.group.visible = this.forced ?? this.budgetOk;
    if (!this.group.visible) return;
    const near: { b: PlacedBuild; slots: ReturnType<typeof contentsOf> }[] = [];
    for (const b of state.builds) {
      if (!isContainer(b) || (b.stage && b.stage !== 'done')) continue;
      if (Math.hypot(b.x - focus.x, b.z - focus.z) > GOODS_NEAR) continue;
      const slots = b.native ? (nativeStoreOf(state, b)?.slots ?? contentsOf(b)) : contentsOf(b);
      if (slots.length) near.push({ b, slots });
    }
    const key = near.map(({ b, slots }) => `${b.uid}@${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)}=${layoutKey(slots)}`).join('|');
    if (key === this.key) return;
    this.key = key;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const { b, slots } of near) {
      const cos = Math.cos(b.rot);
      const sin = Math.sin(b.rot);
      const top = b.y + 0.9;
      for (const p of goodsLayout(slots)) {
        const mesh = this.meshes.get(p.shape)!;
        const i = n.get(p.shape)!;
        if (i >= PER_SHAPE) continue;
        this.v.set(b.x + p.x * cos + p.z * sin, top + p.y, b.z - p.x * sin + p.z * cos);
        this.q.setFromEuler(this.e.set(0, b.rot + p.ry, 0));
        mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
        mesh.setColorAt(i, this.c.setHex(p.color));
        n.set(p.shape, i + 1);
      }
    }
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Pieces drawn now, by shape (e2e and tests). */
  counts(): Record<GoodsShape, number> {
    const o = {} as Record<GoodsShape, number>;
    for (const [s, mesh] of this.meshes) o[s] = this.group.visible ? mesh.count : 0;
    return o;
  }
}
