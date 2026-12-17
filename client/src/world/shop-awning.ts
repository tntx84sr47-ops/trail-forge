/**
 * GFX-31 (ITEMS/GFX): an open stall looks like a shop (shop-awning-model.ts). Over every player stall open for business
 * within 30 m: a canvas awning on poles, bigger and finer with the G-5 tier (lean-to → striped shop with a sign board →
 * emporium with pennants), the stripes and pennants in the owner's colour. Closed stalls: nothing.
 * Cost: 4 instanced draws in total (wood, canvas, stripes, pennants); rebuilt only when the look changes (checked 4× a
 * second). Hides under draw-call pressure like GFX-7. Off with ?awning=0. QA readout: window.__tfShopAwning.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';
import { awningKey, awningPieces, openStalls, CANVAS, type AwnPiece, type OpenStall } from './shop-awning-model.ts';

const NEAR = 30;
const MAX_STALLS = 12;
const PER = { wood: MAX_STALLS * 5, canvas: MAX_STALLS, stripe: MAX_STALLS * 5, flag: MAX_STALLS * 7 } as const;

export function awningOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('awning') !== '0';
}

export class ShopAwning {
  readonly group = new THREE.Group();
  private wood: THREE.InstancedMesh;
  private canvas: THREE.InstancedMesh;
  private stripes: THREE.InstancedMesh;
  private flags: THREE.InstancedMesh;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = awningOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the open stalls drawn now (refreshed 4× a second). */
  stalls: OpenStall[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private qs = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D) {
    this.group.name = 'shop-awning';
    const box = new THREE.BoxGeometry(1, 1, 1);
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string, shadow: boolean) => {
      const mesh = new THREE.InstancedMesh(g, mat, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.name = name;
      this.group.add(mesh);
      return mesh;
    };
    this.wood = inst(box, new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9, metalness: 0 }), PER.wood, 'shop-awning-wood', true);
    // Canvas: both faces drawn, it is seen from under the awning too; it casts the shade over the goods.
    this.canvas = inst(box, new THREE.MeshStandardMaterial({ color: CANVAS, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), PER.canvas, 'shop-awning-canvas', true);
    this.stripes = inst(box, new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), PER.stripe, 'shop-awning-stripe', false);
    // A pennant: a flat three-sided cone hanging point down.
    this.flags = inst(new THREE.ConeGeometry(0.5, 1, 3).rotateX(Math.PI), new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), PER.flag, 'shop-awning-flag', false);
    parent.add(this.group);
    (globalThis as { __tfShopAwning?: ShopAwning }).__tfShopAwning = this;
  }

  /** Once a frame. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    this.stalls = openStalls(state, { x: focus.x, z: focus.z, r: NEAR }).slice(0, MAX_STALLS);
    const key = awningKey(this.stalls);
    if (key === this.key) return;
    this.key = key;
    const n = { wood: 0, canvas: 0, stripe: 0, flag: 0 };
    const put = (mesh: THREE.InstancedMesh, k: keyof typeof n, st: OpenStall, p: AwnPiece, color?: number) => {
      if (n[k] >= PER[k]) return;
      const cos = Math.cos(st.rot);
      const sin = Math.sin(st.rot);
      this.v.set(st.x + p.x * cos + p.z * sin, st.y + p.y, st.z - p.x * sin + p.z * cos);
      this.q.setFromEuler(this.e.set(0, st.rot, 0));
      if (p.rx) this.q.multiply(this.qs.setFromEuler(this.e.set(p.rx, 0, 0)));
      mesh.setMatrixAt(n[k], this.m.compose(this.v, this.q, this.s.set(p.w, p.h, p.d)));
      if (color !== undefined) mesh.setColorAt(n[k], this.c.setHex(color));
      n[k]++;
    };
    for (const st of this.stalls) {
      for (const p of awningPieces(st.tier)) {
        if (p.kind === 'post' || p.kind === 'board') put(this.wood, 'wood', st, p);
        else if (p.kind === 'canvas') put(this.canvas, 'canvas', st, p);
        else if (p.kind === 'stripe') put(this.stripes, 'stripe', st, p, st.color);
        else put(this.flags, 'flag', st, p, st.color);
      }
    }
    for (const [mesh, k] of [[this.wood, 'wood'], [this.canvas, 'canvas'], [this.stripes, 'stripe'], [this.flags, 'flag']] as const) {
      mesh.count = n[k];
      mesh.visible = n[k] > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Awnings drawn now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.canvas.count : 0;
  }
}
