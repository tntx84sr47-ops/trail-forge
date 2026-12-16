/**
 * GFX-26 (ITEMS/GFX): the exchange hub shows what is for sale (hub-stall-model.ts). A trestle table off a corner of the
 * hub's market building (or hall / warehouse / hearth) with the goods of the resting sell orders on it. Hubs within
 * 50 m of the player only. Cost: 5 instanced draws in total (tables + 4 goods shapes), no shadows on the goods; rebuilt
 * only when a stall's look changes (checked 4× a second). Hides under draw-call pressure like GFX-7 (≥ 145 calls, back
 * at ≤ 125). Off with ?hubstall=0.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import type { GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import { CORNERS, hubStalls, stallKey, stallPieces, STALL_OUT, TABLE, type Stall } from './hub-stall-model.ts';

export const STALL_NEAR = 50;
const PER_SHAPE = 64;
const MAX_TABLES = 4;
const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];

export function hubStallOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hubstall') !== '0';
}

/** A plank top on two trestles (A-legs) with a stretcher, origin on the ground under the centre. */
function tableGeometry(): THREE.BufferGeometry {
  const { w, d, h, top } = TABLE;
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(w, top, d).translate(0, h - top / 2, 0)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.BoxGeometry(0.06, h - top, 0.06);
      leg.rotateX(sz * 0.2);
      parts.push(leg.translate(sx * (w / 2 - 0.22), (h - top) / 2, sz * (d / 2 - 0.16)));
    }
  }
  parts.push(new THREE.BoxGeometry(w - 0.44, 0.05, 0.05).translate(0, h * 0.35, 0));
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class HubStall {
  readonly group = new THREE.Group();
  private tables: THREE.InstancedMesh;
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = hubStallOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the stalls drawn now, their goods (refreshed 4× a second) and where their tables stand (world x / z). */
  stalls: (Stall & { tx: number; tz: number; a: number })[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D) {
    this.group.name = 'hub-stall';
    this.tables = new THREE.InstancedMesh(tableGeometry(), new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.9, metalness: 0 }), MAX_TABLES);
    this.tables.name = 'hub-stall-tables';
    this.tables.count = 0;
    this.tables.castShadow = true;
    this.tables.receiveShadow = true;
    this.tables.frustumCulled = false;
    this.tables.raycast = () => {};
    this.group.add(this.tables);
    for (const s of SHAPES) {
      const mesh = new THREE.InstancedMesh(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), PER_SHAPE);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.name = 'hub-stall-' + s;
      this.meshes.set(s, mesh);
      this.group.add(mesh);
    }
    parent.add(this.group);
    (globalThis as { __tfHubStall?: HubStall }).__tfHubStall = this;
  }

  /** Once a frame. `calls` = draw calls of the previous frame. */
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
    const stalls = hubStalls(state, { x: focus.x, z: focus.z, r: STALL_NEAR }).slice(0, MAX_TABLES);
    this.stalls = stalls.map((s) => {
      const a = s.rot + this.corner(state, s, heightAt);
      return { ...s, tx: s.x + STALL_OUT * Math.cos(a), tz: s.z - STALL_OUT * Math.sin(a), a };
    });
    const key = stallKey(stalls);
    if (key === this.key) return;
    this.key = key;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    this.stalls.forEach((s, i) => {
      const { tx, tz } = s;
      // The table runs across the corner (its long side faces the building's corner), on the ground under its centre.
      const ry = s.a + Math.PI / 2;
      const ty = heightAt(tx, tz);
      this.v.set(tx, ty, tz);
      this.q.setFromEuler(this.e.set(0, ry, 0));
      this.tables.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      for (const p of stallPieces(s.goods)) {
        const mesh = this.meshes.get(p.shape)!;
        const k = n.get(p.shape)!;
        if (k >= PER_SHAPE) continue;
        this.v.set(tx + p.x * cos + p.z * sin, ty + TABLE.h + p.y, tz - p.x * sin + p.z * cos);
        this.q.setFromEuler(this.e.set(0, ry + p.ry, 0));
        mesh.setMatrixAt(k, this.m.compose(this.v, this.q, this.one));
        mesh.setColorAt(k, this.c.setHex(p.color));
        n.set(p.shape, k + 1);
      }
    });
    this.tables.count = stalls.length;
    this.tables.visible = stalls.length > 0;
    this.tables.instanceMatrix.needsUpdate = true;
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** The corner whose ground is highest and no other building stands on (kept once chosen: the ground does not move). */
  private corners = new Map<string, number>();
  private corner(state: GameState, s: Stall, heightAt: (x: number, z: number) => number): number {
    const k = `${s.id}@${s.x.toFixed(1)},${s.z.toFixed(1)},${s.rot.toFixed(2)}`;
    let t = this.corners.get(k);
    if (t !== undefined) return t;
    let bestH = -Infinity;
    t = CORNERS[0];
    for (const c of CORNERS) {
      const a = s.rot + c;
      const x = s.x + STALL_OUT * Math.cos(a);
      const z = s.z - STALL_OUT * Math.sin(a);
      let h = Math.min(heightAt(x - 0.8, z), heightAt(x + 0.8, z), heightAt(x, z - 0.8), heightAt(x, z + 0.8));
      if (state.builds.some((o) => o.uid !== s.id && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.8) + 1)) h -= 1000;
      if (h > bestH + 0.05) {
        bestH = h;
        t = c;
      }
    }
    this.corners.set(k, t);
    return t;
  }

  /** Goods pieces drawn now, by shape, and the tables (e2e and tests). */
  counts(): Record<GoodsShape | 'table', number> {
    const o = { table: this.group.visible ? this.tables.count : 0 } as Record<GoodsShape | 'table', number>;
    for (const [s, mesh] of this.meshes) o[s] = this.group.visible ? mesh.count : 0;
    return o;
  }
}
