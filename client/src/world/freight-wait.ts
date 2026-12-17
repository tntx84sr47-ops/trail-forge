/**
 * GFX-32 (ITEMS/GFX): freight waits for a hauler (freight-wait-model.ts). By the hearth of every village within 60 m that
 * has open freight jobs waiting there, a row of roped bundles: each job's goods (GFX-7 shapes) on a low pallet, a signpost
 * with an arrow board pointing the road to the destination village, and a cloth flag in the poster's colour on top.
 * The row stands off a corner of the hearth (not the corner the GFX-26 table took), on the flattest free dry one.
 * Cost: 7 instanced draws (pallets, signposts, flags, 4 goods shapes); rebuilt only when the look changes (checked 4× a
 * second). Hides under draw-call pressure like GFX-7. Off with ?freight3d=0. QA readout: window.__tfFreightWait.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { goodsLayout, type GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import { CORNERS } from './hub-stall-model.ts';
import type { HubStall } from './hub-stall.ts';
import { bundleX, freightKey, freightSpots, BUNDLES_MAX, FREIGHT_OUT, type FreightSpot } from './freight-wait-model.ts';

const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];
const NEAR = 60;
const MAX_SPOTS = 3;
const MAX = MAX_SPOTS * BUNDLES_MAX;
const PER_SHAPE = MAX * 8;
const PALLET = { w: 0.78, h: 0.16, d: 0.6 } as const;
/** Signpost height (m) and where the arrow board sits on it. */
const POST_H = 1.45;
const ARROW_Y = 1.12;

export function freightWaitOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('freight3d') !== '0';
}

/** A low pallet: three runners under a deck of boards, origin on the ground under its centre. */
function palletGeometry(): THREE.BufferGeometry {
  const { w, h, d } = PALLET;
  const parts = [new THREE.BoxGeometry(w, h * 0.4, d).translate(0, h * 0.8, 0)];
  for (const z of [-d * 0.4, 0, d * 0.4]) parts.push(new THREE.BoxGeometry(w, h * 0.6, 0.08).translate(0, h * 0.3, z));
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

/** A signpost with an arrow board pointing +x (the instance turns it toward the destination). */
function signpostGeometry(): THREE.BufferGeometry {
  const parts = [
    new THREE.CylinderGeometry(0.035, 0.045, POST_H, 6).translate(0, POST_H / 2, 0),
    new THREE.BoxGeometry(0.42, 0.11, 0.03).translate(0.2, ARROW_Y, 0),
    new THREE.ConeGeometry(0.1, 0.16, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.3).translate(0.49, ARROW_Y, 0),
  ];
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class FreightWait {
  readonly group = new THREE.Group();
  private pallets: THREE.InstancedMesh;
  private posts: THREE.InstancedMesh;
  private flags: THREE.InstancedMesh;
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private readonly stall: HubStall;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = freightWaitOn();
  private corners = new Map<string, number>();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the villages with freight waiting (refreshed 4× a second), with where their row stands. */
  spots: (FreightSpot & { rx: number; rz: number; a: number })[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D, stall: HubStall) {
    this.stall = stall;
    this.group.name = 'freight-wait';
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
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a46, roughness: 0.9, metalness: 0 });
    this.pallets = inst(palletGeometry(), wood, MAX, 'freight-wait-pallet', true);
    this.posts = inst(signpostGeometry(), wood, MAX, 'freight-wait-post', true);
    this.flags = inst(new THREE.BoxGeometry(0.36, 0.24, 0.012).translate(0.18, 0, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, side: THREE.DoubleSide }), MAX, 'freight-wait-flag', false);
    for (const s of SHAPES) {
      this.meshes.set(s, inst(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), PER_SHAPE, 'freight-wait-' + s, false));
    }
    parent.add(this.group);
    (globalThis as { __tfFreightWait?: FreightWait }).__tfFreightWait = this;
  }

  /** Once a frame, after HubStall.sync. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt: (x: number, z: number) => number, waterLevel = -Infinity, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    if (calls >= 145) {
      this.budgetOk = false;
      this.budgetAt = now + 3;
    } else if (calls <= 125 && now >= this.budgetAt) this.budgetOk = true;
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.25) return;
    this.at = now;
    const spots = freightSpots(state, { x: focus.x, z: focus.z, r: NEAR }).slice(0, MAX_SPOTS);
    this.spots = spots.map((s) => {
      const a = s.rot + this.corner(state, s, heightAt, waterLevel);
      return { ...s, rx: s.x + FREIGHT_OUT * Math.cos(a), rz: s.z - FREIGHT_OUT * Math.sin(a), a };
    });
    const key = freightKey(spots) + '@' + this.spots.map((s) => `${s.rx.toFixed(1)},${s.rz.toFixed(1)}`).join(';');
    if (key === this.key) return;
    this.key = key;
    let k = 0;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const s of this.spots) {
      // The row runs across the corner, like the GFX-26 table.
      const ry = s.a + Math.PI / 2;
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      s.jobs.forEach((j, i) => {
        if (k >= MAX) return;
        const lx = bundleX(i, s.jobs.length);
        const x = s.rx + lx * cos;
        const z = s.rz - lx * sin;
        const y = heightAt(x, z);
        const turn = ry + (i % 2 ? 0.1 : -0.07); // set down by hand
        this.q.setFromEuler(this.e.set(0, turn, 0));
        this.pallets.setMatrixAt(k, this.m.compose(this.v.set(x, y, z), this.q, this.one));
        const ct = Math.cos(turn);
        const st = Math.sin(turn);
        for (const p of goodsLayout([{ id: j.item, qty: j.qty }], 0.27)) {
          const mesh = this.meshes.get(p.shape)!;
          const c = n.get(p.shape)!;
          if (c >= PER_SHAPE) continue;
          this.v.set(x + p.x * ct + p.z * st, y + PALLET.h + p.y, z - p.x * st + p.z * ct);
          this.q.setFromEuler(this.e.set(0, turn + p.ry, 0));
          mesh.setMatrixAt(c, this.m.compose(this.v, this.q, this.one));
          mesh.setColorAt(c, this.c.setHex(p.color));
          n.set(p.shape, c + 1);
        }
        // The signpost at the pallet's back-left corner (toward the hearth), the arrow turned to the destination.
        const px = x + (-PALLET.w / 2) * ct + (-PALLET.d / 2) * st;
        const pz = z - (-PALLET.w / 2) * st + (-PALLET.d / 2) * ct;
        const py = heightAt(px, pz);
        this.q.setFromEuler(this.e.set(0, Math.atan2(-j.dz, j.dx), 0));
        this.posts.setMatrixAt(k, this.m.compose(this.v.set(px, py, pz), this.q, this.one));
        this.flags.setMatrixAt(k, this.m.compose(this.v.set(px, py + POST_H - 0.1, pz), this.q.setFromEuler(this.e.set(0, turn + 0.6, 0)), this.one));
        this.flags.setColorAt(k, this.c.setHex(j.color));
        k++;
      });
    }
    for (const mesh of [this.pallets, this.posts, this.flags]) {
      mesh.count = k;
      mesh.visible = k > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.flags.instanceColor) this.flags.instanceColor.needsUpdate = true;
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** The corner whose ground is flattest and free of other buildings and of the GFX-26 table (kept once chosen). */
  private corner(state: GameState, s: FreightSpot, heightAt: (x: number, z: number) => number, waterLevel: number): number {
    const table = this.stall.stalls.find((t) => t.id === s.id && t.v === s.v);
    const k = `${s.id}@${s.x.toFixed(1)},${s.z.toFixed(1)},${s.rot.toFixed(2)}:${table ? table.a.toFixed(2) : '-'}`;
    let t = this.corners.get(k);
    if (t !== undefined) return t;
    let best = Infinity;
    t = CORNERS[0];
    for (const c of CORNERS) {
      const a = s.rot + c;
      if (table && Math.abs(Math.atan2(Math.sin(a - table.a), Math.cos(a - table.a))) < 0.3) continue;
      const x = s.x + FREIGHT_OUT * Math.cos(a);
      const z = s.z - FREIGHT_OUT * Math.sin(a);
      const hs = [heightAt(x - 1.4, z), heightAt(x + 1.4, z), heightAt(x, z - 1.4), heightAt(x, z + 1.4), heightAt(x, z)];
      let cost = Math.max(...hs) - Math.min(...hs);
      if (state.builds.some((o) => o.uid !== s.id && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.8) + 1.4)) cost += 1000;
      if (Math.min(...hs) < waterLevel + 0.35) cost += 2000; // never in the water or on the wet shore line (water is flat, so it would win)
      if (cost < best - 0.02) {
        best = cost;
        t = c;
      }
    }
    this.corners.set(k, t);
    return t;
  }

  /** Bundles drawn now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.pallets.count : 0;
  }
}
