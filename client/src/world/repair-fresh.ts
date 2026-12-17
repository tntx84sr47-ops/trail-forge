/**
 * GFX-42c (ITEMS/GFX): a fresh repair shows, then weathers in (repair-fresh-model.ts). New boards on a just-mended bench
 * or wooden wall/door/gate/crate: pale fresh-cut wood that darkens to the old over FRESH_S seconds. 1 instanced draw
 * (per-instance colour), shadowless; matrices rebuilt only when the fresh set changes, colours stepped 4× a second while
 * anything is fresh. Hides under draw-call pressure like GFX-7 (≥ 145, back at ≤ 125). Off with ?freshwood=0.
 * QA: window.__tfRepairFresh.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';
import { BOARDS_MAX, FRESH_MAX, FreshTracker, freshBoards, freshRgb } from './repair-fresh-model.ts';

export function repairFreshOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('freshwood') !== '0';
}

export class RepairFresh {
  readonly group = new THREE.Group();
  readonly tracker = new FreshTracker();
  private boards: THREE.InstancedMesh;
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = repairFreshOn();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private col = new THREE.Color();
  /** Instance range per fresh piece (rebuilt with the set). */
  private ranges: { uid: string; from: number; n: number }[] = [];
  private setKey = '';
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: uid → weathering 0..1 of the pieces drawn now. */
  ages: Record<string, number> = {};

  constructor(parent: THREE.Object3D) {
    this.group.name = 'repair-fresh';
    this.boards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 }), FRESH_MAX * BOARDS_MAX);
    this.boards.name = 'repair-fresh-boards';
    this.boards.count = 0;
    this.boards.visible = false;
    this.boards.frustumCulled = false;
    this.boards.raycast = () => {};
    this.boards.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FRESH_MAX * BOARDS_MAX * 3), 3);
    this.group.add(this.boards);
    parent.add(this.group);
    (globalThis as { __tfRepairFresh?: RepairFresh }).__tfRepairFresh = this;
  }

  /** Once a frame after the buildings sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, calls: number, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    if (now - this.at < 0.25) return void (this.group.visible = (this.forced ?? this.budgetOk) && this.boards.count > 0);
    this.at = now;
    // The tracker runs even when hidden, so a repair made under draw pressure still shows once there is room.
    this.tracker.update(state.builds, now);
    const fresh = this.tracker.fresh(now);
    const byUid = new Map((state.builds ?? []).map((b) => [b.uid, b]));
    const key = fresh.map((f) => { const b = byUid.get(f.uid); return b ? `${f.uid}@${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)}${b.open ? 'o' : ''}` : ''; }).join('|');
    if (key !== this.setKey) {
      this.setKey = key;
      this.ranges = [];
      let n = 0;
      for (const f of fresh) {
        const b = byUid.get(f.uid);
        if (!b) continue;
        const from = n;
        const yaw = b.rot + (b.id === 'door' && b.open ? Math.PI / 2 : 0);
        const base = new THREE.Matrix4().compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(0, yaw, 0)), this.sc.set(1, 1, 1));
        for (const p of freshBoards(b).slice(0, BOARDS_MAX)) {
          this.m.compose(this.v.set(p.x, p.y, p.z), this.q.identity(), this.sc.set(p.sx, p.sy, p.sz));
          this.boards.setMatrixAt(n++, this.m.premultiply(base));
        }
        this.ranges.push({ uid: f.uid, from, n: n - from });
      }
      this.boards.count = n;
      this.boards.instanceMatrix.needsUpdate = true;
    }
    const age = new Map(fresh.map((f) => [f.uid, f.age]));
    this.ages = {};
    for (const r of this.ranges) {
      const a = age.get(r.uid) ?? 1;
      this.ages[r.uid] = a;
      const [cr, cg, cb] = freshRgb(a);
      this.col.setRGB(cr, cg, cb, THREE.SRGBColorSpace);
      for (let i = r.from; i < r.from + r.n; i++) this.boards.setColorAt(i, this.col);
    }
    if (this.boards.instanceColor) this.boards.instanceColor.needsUpdate = true;
    this.boards.visible = this.boards.count > 0;
    this.group.visible = (this.forced ?? this.budgetOk) && this.boards.count > 0;
  }

  /** Boards drawn now (e2e and tests). */
  count(): number {
    return this.group.visible && this.boards.visible ? this.boards.count : 0;
  }
}
