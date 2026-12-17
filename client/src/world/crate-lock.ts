/**
 * GFX-40 (ITEMS/GFX): a crate shows who can open it (crate-lock-model.ts). On the front of each of the nearest player
 * crates (≤ 20 m, at most LOCKS_MAX): an iron hasp, and through it a padlock (personal) or a wooden peg (family); a
 * public crate's hasp hangs open, swung aside. 3 instanced draws (hasp, padlock, peg), small and shadowless; rebuilt only
 * when the crates or their access change (checked 4× a second). Hides under draw-call pressure like GFX-7 (≥ 145, back at
 * ≤ 125). Off with ?cratelock=0. QA readout: window.__tfCrateLock.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { HASP, LOCK, LOCKS_MAX, lockedNear, lockKey, OPEN_SWING, type LockLook } from './crate-lock-model.ts';

export const CRATE_LOCK_NEAR = 20;

export function crateLockOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('cratelock') !== '0';
}

const merge = (ps: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(ps.map((p) => p.toNonIndexed()));
  for (const p of ps) p.dispose();
  return g;
};
/** Hasp: a hinged iron strap with a slot, pivot at its top (it hangs down from the lid band). */
const haspGeometry = () => merge([new THREE.BoxGeometry(0.06, HASP.h, 0.012).translate(0, -HASP.h / 2, 0), new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8).rotateZ(Math.PI / 2)]);
/** Padlock: a body and a shackle loop above it, origin at the body centre. */
const padlockGeometry = () => merge([new THREE.BoxGeometry(0.085, 0.075, 0.032), new THREE.TorusGeometry(0.026, 0.007, 6, 12, Math.PI).translate(0, 0.037, 0)]);
/** Peg: a short whittled wooden pin across the staple. */
const pegGeometry = () => new THREE.CylinderGeometry(0.012, 0.016, 0.15, 7).rotateZ(Math.PI / 2);

export class CrateLock {
  readonly group = new THREE.Group();
  private hasp: THREE.InstancedMesh;
  private lock: THREE.InstancedMesh;
  private peg: THREE.InstancedMesh;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = crateLockOn();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: crate uid → its look, drawn now. */
  looks: Record<string, LockLook> = {};

  constructor(parent: THREE.Object3D) {
    this.group.name = 'crate-lock';
    const iron = new THREE.MeshStandardMaterial({ color: 0x4a4846, roughness: 0.55, metalness: 0.75 });
    const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a2e, roughness: 0.45, metalness: 0.8 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.9, metalness: 0 });
    const mk = (g: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
      const m = new THREE.InstancedMesh(g, mat, LOCKS_MAX);
      m.name = name;
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.raycast = () => {};
      this.group.add(m);
      return m;
    };
    this.hasp = mk(haspGeometry(), iron, 'crate-lock-hasp');
    this.lock = mk(padlockGeometry(), brass, 'crate-lock-padlock');
    this.peg = mk(pegGeometry(), wood, 'crate-lock-peg');
    parent.add(this.group);
    (globalThis as { __tfCrateLock?: CrateLock }).__tfCrateLock = this;
  }

  /** Once a frame after the buildings sync. `calls` = draw calls of the previous frame. */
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
    const list = lockedNear(state.builds, focus, CRATE_LOCK_NEAR);
    const key = lockKey(list);
    if (key === this.key) return;
    this.key = key;
    this.looks = Object.fromEntries(list.map(({ b, look }) => [b.uid, look]));
    let nh = 0;
    let nl = 0;
    let np = 0;
    const put = (mesh: THREE.InstancedMesh, i: number, b: GameState['builds'][number], lx: number, ly: number, lz: number, rz: number) => {
      const s = Math.sin(b.rot);
      const c = Math.cos(b.rot);
      this.v.set(b.x + lx * c + lz * s, b.y + ly, b.z - lx * s + lz * c);
      this.q.setFromEuler(this.e.set(0, b.rot, rz, 'YXZ'));
      mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
    };
    for (const { b, look } of list) {
      put(this.hasp, nh++, b, 0, HASP.y + HASP.h * 0.5, HASP.z, look === 'open' ? OPEN_SWING : 0);
      if (look === 'padlock') put(this.lock, nl++, b, 0, LOCK.y, LOCK.z, 0);
      else if (look === 'peg') put(this.peg, np++, b, 0, LOCK.y + 0.04, HASP.z + 0.02, 0.12);
    }
    for (const [mesh, n] of [[this.hasp, nh], [this.lock, nl], [this.peg, np]] as const) {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Drawn now, by part (e2e and tests). */
  counts(): { hasp: number; padlock: number; peg: number } {
    const v = this.group.visible;
    return { hasp: v ? this.hasp.count : 0, padlock: v ? this.lock.count : 0, peg: v ? this.peg.count : 0 };
  }
}
