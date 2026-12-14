/**
 * GFX-7 (ITEMS/GFX): crates show their goods. Every near crate (≤ 24 m from the player, built) gets a small heap on
 * its top that matches what it holds (store-goods-model.ts). Cost: 4 instanced draws in total, whatever the number of
 * crates, ≤ 60 triangles a piece, no shadows. It hides itself under draw-call pressure (≥ 145 calls, back at ≤ 125,
 * like the village decor). Off with ?goods=0.
 */
import * as THREE from 'three';
import type { GameState, PlacedBuild } from '@shared/index.ts';
import { contentsOf, isContainer } from '@shared/container.ts';
import { villageBuildingOf } from '@shared/npc-storage.ts';
import { goodsLayout, layoutKey, yardLayout, yardSlots, yardTurn, YARD_SIDE, type GoodsShape, type Piece } from './store-goods-model.ts';

export const GOODS_NEAR = 24;
const PER_SHAPE = 96;
const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];

export function goodsOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('goods') !== '0';
}

/** One piece shape (shared with GFX-9 carry-load). */
export function geometry(s: GoodsShape): THREE.BufferGeometry {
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
  private sv = new THREE.Vector3();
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
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt?: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    this.group.visible = this.forced ?? this.budgetOk;
    if (!this.group.visible) return;
    // GFX-8: village warehouses / markets are native crates (y = 0, drawn as the village barn): their goods lie in a yard
    // pile beside the building on the ground. The village's own stock lies by its finished warehouse, or by the hearth
    // until one is finished. Read-only: never create a store here.
    const near: { b: PlacedBuild; pieces: Piece[]; key: string; base: number; turn: number }[] = [];
    for (const b of state.builds) {
      const vt = b.native ? b.villageBuildingType : undefined;
      const hearth = vt === 'hearth';
      if ((!isContainer(b) && !hearth) || (b.stage && b.stage !== 'done')) continue;
      if (Math.hypot(b.x - focus.x, b.z - focus.z) > GOODS_NEAR) continue;
      const side = vt ? YARD_SIDE[vt] : undefined;
      if (b.native && side === undefined) continue;
      let slots: ReadonlyArray<{ id: string; qty: number; g?: number; dur?: number; uid?: string }> = hearth ? [] : contentsOf(b);
      if (vt === 'warehouse' || hearth) {
        // The village's own stock: at its first finished warehouse, or by the hearth while none is finished.
        const vb = villageBuildingOf(state, b);
        const v = vb && state.villages?.find((x) => x.buildings.includes(vb));
        const done = v?.buildings.find((x) => x.type === 'warehouse' && (!x.stage || x.stage === 'done'));
        if (v && (hearth ? !done : done === vb)) slots = [...yardSlots(v.stock as unknown as Record<string, number>), ...slots];
      }
      if (!slots.length) continue;
      const key = layoutKey(slots);
      if (side !== undefined) {
        const turn = heightAt ? this.turnOf(b, side, heightAt, state.builds) : 0;
        near.push({ b, pieces: yardLayout(slots, side), key, base: heightAt ? heightAt(b.x, b.z) : b.y, turn });
      } else near.push({ b, pieces: goodsLayout(slots), key, base: b.y + 0.9, turn: 0 });
    }
    const key = near.map(({ b, key: k, base }) => `${b.uid}@${b.x.toFixed(2)},${base.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)}=${k}`).join('|');
    if (key === this.key) return;
    this.key = key;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const { b, pieces, base, turn } of near) {
      const cos = Math.cos(b.rot + turn);
      const sin = Math.sin(b.rot + turn);
      for (const p of pieces) {
        const mesh = this.meshes.get(p.shape)!;
        const i = n.get(p.shape)!;
        if (i >= PER_SHAPE) continue;
        const x = b.x + p.x * cos + p.z * sin;
        const z = b.z - p.x * sin + p.z * cos;
        // A yard pile follows the slope under each piece; a crate top is flat.
        const y = (heightAt && b.native ? heightAt(x, z) : base) + p.y;
        this.v.set(x, y, z);
        this.q.setFromEuler(this.e.set(0, b.rot + turn + p.ry, 0));
        mesh.setMatrixAt(i, this.m.compose(this.v, this.q, p.s ? this.sv.setScalar(p.s) : this.one));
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

  /** Yard side per village building, kept once chosen (the ground does not move; 20 height samples per building). */
  private turns = new Map<string, number>();
  private turnOf(b: PlacedBuild, side: number, heightAt: (x: number, z: number) => number, all: ReadonlyArray<PlacedBuild>): number {
    const k = `${b.uid}@${b.x.toFixed(1)},${b.z.toFixed(1)},${b.rot.toFixed(2)}`;
    let t = this.turns.get(k);
    if (t === undefined) {
      // Another building within its footprint (+ the pile's 1.4 m half) of the pile centre: village pieces ~2.6 m, player pieces ~0.8 m.
      const occupied = (x: number, z: number) => all.some((o) => o !== b && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.8) + 1.4);
      this.turns.set(k, (t = yardTurn(b.x, b.z, b.rot, side, heightAt, occupied)));
    }
    return t;
  }

  /** Pieces drawn now, by shape (e2e and tests). */
  counts(): Record<GoodsShape, number> {
    const o = {} as Record<GoodsShape, number>;
    for (const [s, mesh] of this.meshes) o[s] = this.group.visible ? mesh.count : 0;
    return o;
  }
}
