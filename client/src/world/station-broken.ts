/**
 * GFX-42b (ITEMS/GFX): a broken workbench says so (station-broken-model.ts). On each of the nearest broken benches
 * (sdur 0, crafting blocked; ≤ 20 m, at most BROKEN_MAX) a red repair tag hangs from the top's front edge, a split-off
 * board leans against the front legs and splinters lie before it. 2 instanced draws (tag, wood), shadowless; rebuilt only
 * when the set of broken benches changes (checked 4× a second), so a hand repair clears it within a quarter second.
 * Hides under draw-call pressure like GFX-7 (≥ 145, back at ≤ 125). Off with ?brokenbench=0. QA: window.__tfStationBroken.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';
import { tagGeometry } from './home-rack.ts';
import { BROKEN_MAX, brokenKey, brokenLook, brokenNear, SPLINTERS } from './station-broken-model.ts';

export const STATION_BROKEN_NEAR = 20;
const TAG_SCALE = 1.8;

export function stationBrokenOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('brokenbench') !== '0';
}

export class StationBroken {
  readonly group = new THREE.Group();
  private tags: THREE.InstancedMesh;
  private wood: THREE.InstancedMesh;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = stationBrokenOn();
  private m = new THREE.Matrix4();
  private m2 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: uids of the broken benches drawn now. */
  benches: string[] = [];

  constructor(parent: THREE.Object3D) {
    this.group.name = 'station-broken';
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
    // The same red cloth as the home rack's repair tags (GFX-37); the split wood a shade lighter than the bench.
    this.tags = mk(tagGeometry(), new THREE.MeshStandardMaterial({ color: 0xc0281e, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }), BROKEN_MAX, 'station-broken-tags');
    this.wood = mk(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x7c5030, roughness: 0.9, metalness: 0 }), BROKEN_MAX * SPLINTERS, 'station-broken-wood');
    parent.add(this.group);
    (globalThis as { __tfStationBroken?: StationBroken }).__tfStationBroken = this;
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
    const list = brokenNear(state.builds, focus, STATION_BROKEN_NEAR);
    const key = brokenKey(list);
    if (key === this.key) return;
    this.key = key;
    this.benches = [];
    let nt = 0;
    let nw = 0;
    for (const b of list) {
      const look = brokenLook(b);
      if (!look) continue;
      this.benches.push(b.uid);
      const base = this.m.compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(0, b.rot, 0)), this.one).clone();
      // The rack's tag at 1.8× (read across the camp), hanging off the slab's front edge.
      const tag = new THREE.Matrix4().compose(this.v.set(look.tag.x, look.tag.y, look.tag.z), this.q.identity(), this.sc.setScalar(TAG_SCALE));
      this.tags.setMatrixAt(nt++, this.m2.multiplyMatrices(base, tag));
      for (const p of look.wood) {
        const local = new THREE.Matrix4().compose(this.v.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(p.rx, p.ry, p.rz, 'YXZ')), this.sc.set(p.sx, p.sy, p.sz));
        this.wood.setMatrixAt(nw++, this.m2.multiplyMatrices(base, local));
      }
    }
    for (const [mesh, n] of [[this.tags, nt], [this.wood, nw]] as const) {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Drawn now (e2e and tests). */
  counts(): { tags: number; wood: number } {
    const v = this.group.visible;
    return { tags: v && this.tags.visible ? this.tags.count : 0, wood: v && this.wood.visible ? this.wood.count : 0 };
  }
}
