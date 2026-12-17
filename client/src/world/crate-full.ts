/**
 * GFX-39 (ITEMS/GFX): a full crate shows it (crate-full-model.ts). Around each of the nearest full player crates (≤ 20 m,
 * at most SPILL_CRATES) its goods lean against the front and lie spilled on the ground, in the GFX-7 shapes and colours.
 * 4 instanced draws (one per shape, store-goods geometry), none while no crate is full; rebuilt only when the set of full
 * crates or their top stacks change (checked 4× a second). Hides under draw-call pressure like GFX-7 (≥ 145, back at
 * ≤ 125). Off with ?cratefull=0. QA readout: window.__tfCrateFull.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';
import { contentsOf } from '@shared/container.ts';
import { geometry } from './store-goods.ts';
import type { GoodsShape } from './store-goods-model.ts';
import { isFull, SPILL_CRATES, SPILL_PIECES, spillKey, spillLayout } from './crate-full-model.ts';

export const CRATE_FULL_NEAR = 20;
const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];
const PER_SHAPE = SPILL_CRATES * SPILL_PIECES;

export function crateFullOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('cratefull') !== '0';
}

export class CrateFull {
  readonly group = new THREE.Group();
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = crateFullOn();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the full crates spilled now. */
  crates: string[] = [];

  constructor(parent: THREE.Object3D) {
    this.group.name = 'crate-full';
    for (const s of SHAPES) {
      const mesh = new THREE.InstancedMesh(geometry(s), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 }), PER_SHAPE);
      mesh.name = `crate-full-${s}`;
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      this.meshes.set(s, mesh);
      this.group.add(mesh);
    }
    parent.add(this.group);
    (globalThis as { __tfCrateFull?: CrateFull }).__tfCrateFull = this;
  }

  /** Once a frame after the buildings sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt: (x: number, z: number) => number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    const full = state.builds
      .filter((b) => !b.native && (!b.stage || b.stage === 'done') && Math.hypot(b.x - focus.x, b.z - focus.z) < CRATE_FULL_NEAR && isFull(b))
      .sort((a, b) => Math.hypot(a.x - focus.x, a.z - focus.z) - Math.hypot(b.x - focus.x, b.z - focus.z) || a.uid.localeCompare(b.uid))
      .slice(0, SPILL_CRATES);
    const rows = full.map((b) => contentsOf(b));
    const key = full.map((b, i) => spillKey(b, rows[i]!)).join('|');
    this.crates = full.map((b) => b.uid);
    if (key === this.key) return;
    this.key = key;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    full.forEach((b, k) => {
      const cos = Math.cos(b.rot);
      const sin = Math.sin(b.rot);
      for (const p of spillLayout(b.uid, rows[k]!)) {
        const mesh = this.meshes.get(p.shape)!;
        const i = n.get(p.shape)!;
        if (i >= PER_SHAPE) continue;
        const x = b.x + p.x * cos + p.z * sin;
        const z = b.z - p.x * sin + p.z * cos;
        this.v.set(x, heightAt(x, z) + p.y, z);
        this.q.setFromEuler(this.e.set(0, b.rot + p.ry, p.rz, 'YXZ'));
        mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
        mesh.setColorAt(i, this.c.setHex(p.color));
        n.set(p.shape, i + 1);
      }
    });
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Spilled pieces drawn now (e2e and tests). */
  count(): number {
    if (!this.group.visible) return 0;
    let n = 0;
    for (const m of this.meshes.values()) n += m.visible ? m.count : 0;
    return n;
  }
}
