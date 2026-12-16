/**
 * GFX-30 (ITEMS/GFX): what the hub buys (hub-wanted-model.ts). In front of each GFX-26 table (it reads HubStall's
 * placement) an empty wicker basket per good wanted by the resting buy orders at that hub, one sample of the good laid
 * in it (GFX-7 shapes and colours), the most wanted first, at most 4.
 * Cost: 5 instanced draws in total (baskets, 4 sample shapes), no shadows on the samples; rebuilt only when the look
 * changes (checked 4× a second). Hides under draw-call pressure like GFX-7. Off with ?hubwanted=0.
 * QA readout: window.__tfHubWanted.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { lookOf, type GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import type { HubStall } from './hub-stall.ts';
import { basketAt, wantedAt, wantedKey, BASKETS_MAX } from './hub-wanted-model.ts';

const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];
const MAX = BASKETS_MAX * 2;
/** Basket: radius at the rim / at the base, height (m). */
export const BASKET = { r: 0.19, rb: 0.14, h: 0.2 } as const;

export function hubWantedOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hubwanted') !== '0';
}

/** An open wicker basket: a flared open wall, a woven base and a thick rim, origin on the ground under its centre. */
function basketGeometry(): THREE.BufferGeometry {
  const { r, rb, h } = BASKET;
  const parts = [
    new THREE.CylinderGeometry(r, rb, h, 12, 3, true).translate(0, h / 2, 0),
    new THREE.CylinderGeometry(rb, rb, 0.02, 12).translate(0, 0.01, 0),
    new THREE.TorusGeometry(r, 0.018, 5, 14).rotateX(Math.PI / 2).translate(0, h, 0),
  ];
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class HubWanted {
  readonly group = new THREE.Group();
  private baskets: THREE.InstancedMesh;
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private readonly stall: HubStall;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = hubWantedOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: per hub, the goods wanted (refreshed 4× a second). */
  wanted: Record<string, { id: string; qty: number }[]> = {};
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D, stall: HubStall) {
    this.stall = stall;
    this.group.name = 'hub-wanted';
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
      const mesh = new THREE.InstancedMesh(g, mat, MAX);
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
    // Wicker: straw-brown, both sides drawn so the empty inside reads as a hollow.
    this.baskets = inst(basketGeometry(), new THREE.MeshStandardMaterial({ color: 0xa98652, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), 'hub-wanted-basket');
    this.baskets.castShadow = true;
    for (const s of SHAPES) {
      this.meshes.set(s, inst(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), 'hub-wanted-' + s));
    }
    parent.add(this.group);
    (globalThis as { __tfHubWanted?: HubWanted }).__tfHubWanted = this;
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
    this.wanted = {};
    for (const s of stalls) this.wanted[s.v] = wantedAt(state, s.v);
    const key = stalls.map((s) => `${wantedKey(s.v, this.wanted[s.v])}@${s.tx.toFixed(1)},${s.tz.toFixed(1)}`).join(';');
    if (key === this.key) return;
    this.key = key;
    let k = 0;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const s of stalls) {
      const ry = s.a + Math.PI / 2;
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const ws = this.wanted[s.v];
      ws.forEach((w, i) => {
        const look = lookOf(w.id);
        if (k >= MAX || !look) return;
        const p = basketAt(i, ws.length);
        const x = s.tx + p.x * cos + p.z * sin;
        const z = s.tz - p.x * sin + p.z * cos;
        const y = heightAt(x, z);
        const turn = ry + i * 0.9; // the weave seam is not lined up
        this.q.setFromEuler(this.e.set(0, turn, 0));
        this.baskets.setMatrixAt(k, this.m.compose(this.v.set(x, y, z), this.q, this.one));
        // The sample lies in the basket, its top just above the rim so it reads from the path.
        const [shape, color] = look;
        const mesh = this.meshes.get(shape)!;
        const j = n.get(shape)!;
        this.q.setFromEuler(this.e.set(shape === 'block' ? 0.25 : 0, ry + 0.4 + i * 0.5, shape === 'log' ? 0.18 : 0));
        mesh.setMatrixAt(j, this.m.compose(this.v.set(x, y + BASKET.h * 0.78, z), this.q, this.one));
        mesh.setColorAt(j, this.c.setHex(color));
        n.set(shape, j + 1);
        k++;
      });
    }
    this.baskets.count = k;
    this.baskets.visible = k > 0;
    this.baskets.instanceMatrix.needsUpdate = true;
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Baskets drawn now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.baskets.count : 0;
  }
}
