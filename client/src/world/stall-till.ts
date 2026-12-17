/**
 * GFX-41 (ITEMS/GFX): the stall's till shows its takings (stall-till-model.ts). Before each of the nearest open player
 * stalls (≤ 20 m, at most TILLS_MAX) a small iron-banded cash box stands on a stool (out of the grass): lid shut while the till is empty,
 * thrown open with a heap of coins when buyers have paid in (coinsFor: log of `shop.till`). 3 instanced draws (box with stool, lid,
 * coins), shadowless; rebuilt only when the stalls or their coin count change (checked 4× a second). Hides under
 * draw-call pressure like GFX-7 (≥ 145, back at ≤ 125). Off with ?till=0. QA readout: window.__tfStallTill.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { COIN, COINS_MAX, coinAt, coinsFor, TILL_BOX, TILLS_MAX, tillKey, tillsNear } from './stall-till-model.ts';

export const STALL_TILL_NEAR = 20;
/** The open lid leans back past upright (rad). */
const LID_OPEN = -1.95;

export function stallTillOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('till') !== '0';
}

const merge = (ps: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(ps.map((p) => p.toNonIndexed()));
  for (const p of ps) p.dispose();
  return g;
};
/** Open-top box: floor, four walls and two iron bands, origin at the floor centre. */
function boxGeometry(): THREE.BufferGeometry {
  const { w, h, d } = TILL_BOX;
  const t = 0.014;
  return merge([
    new THREE.BoxGeometry(w, t, d).translate(0, t / 2, 0),
    new THREE.BoxGeometry(w, h, t).translate(0, h / 2, d / 2 - t / 2),
    new THREE.BoxGeometry(w, h, t).translate(0, h / 2, -d / 2 + t / 2),
    new THREE.BoxGeometry(t, h, d).translate(w / 2 - t / 2, h / 2, 0),
    new THREE.BoxGeometry(t, h, d).translate(-w / 2 + t / 2, h / 2, 0),
    new THREE.BoxGeometry(0.02, h + 0.004, d + 0.006).translate(-w * 0.3, h / 2, 0),
    new THREE.BoxGeometry(0.02, h + 0.004, d + 0.006).translate(w * 0.3, h / 2, 0),
  ]);
}
/** The stool under it: a seat board and four legs, origin on the ground, seat top at TILL_BOX.lift. */
function stoolGeometry(): THREE.BufferGeometry {
  const L = TILL_BOX.lift;
  const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.BoxGeometry(0.032, L - 0.03, 0.032).translate(sx * 0.12, (L - 0.03) / 2, sz * 0.09)));
  return merge([new THREE.BoxGeometry(0.32, 0.03, 0.25).translate(0, L - 0.015, 0), ...legs]);
}
/** Lid: a board hinged at its back edge (origin on the hinge line), lying forward along +z when shut. */
const lidGeometry = () => new THREE.BoxGeometry(TILL_BOX.w + 0.01, 0.016, TILL_BOX.d + 0.01).translate(0, 0.008, (TILL_BOX.d + 0.01) / 2);
const coinGeometry = () => new THREE.CylinderGeometry(COIN.r, COIN.r, COIN.t, 10);

export class StallTill {
  readonly group = new THREE.Group();
  private box: THREE.InstancedMesh;
  private lid: THREE.InstancedMesh;
  private coins: THREE.InstancedMesh;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = stallTillOn();
  private m = new THREE.Matrix4();
  private m2 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: stall uid → coins drawn in its till (0 = lid shut). */
  tills: Record<string, number> = {};

  constructor(parent: THREE.Object3D) {
    this.group.name = 'stall-till';
    const wood = new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.85, metalness: 0.05 });
    // Gold that reads without an environment map: modest metalness, a warm self-glow.
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b84a, roughness: 0.4, metalness: 0.35, emissive: 0x6a4a10 });
    const mk = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.name = name;
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.raycast = () => {};
      this.group.add(m);
      return m;
    };
    this.box = mk(merge([boxGeometry().translate(0, TILL_BOX.lift, 0), stoolGeometry()]), wood, TILLS_MAX, 'stall-till-box');
    this.lid = mk(lidGeometry(), wood, TILLS_MAX, 'stall-till-lid');
    this.coins = mk(coinGeometry(), gold, TILLS_MAX * COINS_MAX, 'stall-till-coins');
    parent.add(this.group);
    (globalThis as { __tfStallTill?: StallTill }).__tfStallTill = this;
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
    const list = tillsNear(state.builds, focus, STALL_TILL_NEAR);
    const key = tillKey(list);
    if (key === this.key) return;
    this.key = key;
    this.tills = {};
    let nb = 0;
    let nc = 0;
    for (const { b, till } of list) {
      const n = coinsFor(till);
      this.tills[b.uid] = n;
      const s = Math.sin(b.rot);
      const c = Math.cos(b.rot);
      const x = b.x + TILL_BOX.x * c + TILL_BOX.z * s;
      const z = b.z - TILL_BOX.x * s + TILL_BOX.z * c;
      // The box base: the box's own facing is the stall's (its lid hinge at the back, towards the stall).
      const base = this.m.compose(this.v.set(x, heightAt(x, z), z), this.q.setFromEuler(this.e.set(0, b.rot, 0)), this.one).clone();
      this.box.setMatrixAt(nb, base);
      // Lid hinge on the back top edge; shut = flat, open = thrown back.
      const hinge = this.m2.compose(this.v.set(0, TILL_BOX.lift + TILL_BOX.h, -TILL_BOX.d / 2), this.q.setFromEuler(this.e.set(n > 0 ? LID_OPEN : 0, 0, 0)), this.one);
      this.lid.setMatrixAt(nb, this.m.multiplyMatrices(base, hinge));
      nb++;
      for (let i = 0; i < n && nc < TILLS_MAX * COINS_MAX; i++) {
        const p = coinAt(i, n);
        const local = this.m2.compose(this.v.set(p.x, TILL_BOX.lift + p.y, p.z), this.q.setFromEuler(this.e.set(p.tilt, i * 0.9, 0)), this.one);
        this.coins.setMatrixAt(nc++, this.m.multiplyMatrices(base, local));
      }
    }
    for (const [mesh, n] of [[this.box, nb], [this.lid, nb], [this.coins, nc]] as const) {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Drawn now (e2e and tests). */
  counts(): { boxes: number; coins: number } {
    const v = this.group.visible;
    return { boxes: v ? this.box.count : 0, coins: v ? this.coins.count : 0 };
  }
}
