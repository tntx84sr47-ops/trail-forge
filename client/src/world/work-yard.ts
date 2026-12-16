/**
 * GFX-25 (ITEMS/GFX): the workshop yard shows the job (work-yard-model.ts). Beside the village workshop / forge, the
 * inputs still held by running jobs and the finished output waiting for its owner lie in two piles. Villages within
 * 40 m of the player only. Cost: 4 instanced draws in total, no shadows, rebuilt only when a pile's look changes
 * (checked 4× a second). Hides under draw-call pressure like GFX-7 (≥ 145 calls, back at ≤ 125). Off with ?workyard=0.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';
import { yardTurn, YARD_SIDE, type GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import { pileLayout, sideTurn, workYards, yardKey, YARD_OUT, type YardAnchor } from './work-yard-model.ts';

export const YARD_NEAR = 40;
const PER_SHAPE = 128;
const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];

export function workYardOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('workyard') !== '0';
}

type Placed = { anchor: YardAnchor; turns: number[] };

export class WorkYard {
  readonly group = new THREE.Group();
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = workYardOn();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the anchors drawn now. */
  anchors: YardAnchor[] = [];
  /** QA / e2e: where each site's piles stand (world x/z of the pile pair's centre). */
  spots: { site: string; x: number; z: number }[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private sv = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D) {
    this.group.name = 'work-yard';
    for (const s of SHAPES) {
      const mesh = new THREE.InstancedMesh(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), PER_SHAPE);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      mesh.name = 'work-yard-' + s;
      this.meshes.set(s, mesh);
      this.group.add(mesh);
    }
    parent.add(this.group);
    (globalThis as { __tfWorkYard?: WorkYard }).__tfWorkYard = this;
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
    const anchors = workYards(state, { x: focus.x, z: focus.z, r: YARD_NEAR });
    const key = yardKey(anchors);
    if (key === this.key) return;
    this.key = key;
    this.anchors = anchors;
    this.spots = [];
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const { anchor, turns } of this.place(state, anchors, heightAt)) {
      anchor.piles.forEach((pile, i) => {
        const turn = turns[i];
        if (turn === undefined) return;
        const a = anchor.rot + turn;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        this.spots.push({ site: pile.site, x: anchor.x + YARD_OUT * cos, z: anchor.z - YARD_OUT * sin });
        for (const p of pileLayout(pile)) {
          const mesh = this.meshes.get(p.shape)!;
          const k = n.get(p.shape)!;
          if (k >= PER_SHAPE) continue;
          const x = anchor.x + p.x * cos + p.z * sin;
          const z = anchor.z - p.x * sin + p.z * cos;
          this.v.set(x, heightAt(x, z) + p.y, z);
          this.q.setFromEuler(this.e.set(0, a + p.ry, 0));
          mesh.setMatrixAt(k, this.m.compose(this.v, this.q, this.sv.setScalar(p.s ?? 1)));
          mesh.setColorAt(k, this.c.setHex(p.color));
          n.set(p.shape, k + 1);
        }
      });
    }
    for (const [s, mesh] of this.meshes) {
      mesh.count = n.get(s)!;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Each site of a building takes one of its four sides, skipping a side another village building stands on, and at a
   * warehouse / hearth the side its GFX-8 yard pile uses (the same yardTurn as store-goods.ts).
   */
  private place(state: GameState, anchors: YardAnchor[], heightAt: (x: number, z: number) => number): Placed[] {
    const all: { id: string; x: number; z: number }[] = [];
    for (const v of state.villages ?? []) for (const b of v.buildings) all.push(b);
    return anchors.map((anchor) => {
      const free: number[] = [];
      const taken: number[] = [];
      const yard = YARD_SIDE[anchor.type];
      let busy = -1;
      if (yard) {
        const occupied = (x: number, z: number) => state.builds.some((o) => o.uid !== anchor.id && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.8) + 1.4);
        busy = Math.round(yardTurn(anchor.x, anchor.z, anchor.rot, yard, heightAt, occupied) / (Math.PI / 2)) & 3;
      }
      for (let k = 0; k < 4; k++) {
        if (k === busy) continue;
        const a = anchor.rot + sideTurn(k);
        const x = anchor.x + YARD_OUT * Math.cos(a);
        const z = anchor.z - YARD_OUT * Math.sin(a);
        (all.some((o) => o.id !== anchor.id && Math.hypot(o.x - x, o.z - z) < 4) ? taken : free).push(sideTurn(k));
      }
      return { anchor, turns: [...free, ...taken].slice(0, anchor.piles.length) };
    });
  }

  /** Pieces drawn now, by shape (e2e and tests). */
  counts(): Record<GoodsShape, number> {
    const o = {} as Record<GoodsShape, number>;
    for (const [s, mesh] of this.meshes) o[s] = this.group.visible ? mesh.count : 0;
    return o;
  }
}
