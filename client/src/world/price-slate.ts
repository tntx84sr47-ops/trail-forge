/**
 * GFX-34 (ITEMS/GFX): the market price slate (price-slate-model.ts). By every village market (else its warehouse / hall / hearth) within 60 m an A-frame chalk
 * slate: per trade good a sample of it on a peg and a chalk mark — red arrow up (dear here), green arrow down (cheap here),
 * white dash (usual price). It stands off the market's flattest dry free corner, not the one the GFX-26 table / GFX-32 /
 * GFX-33 layers took. Cost: at most 6 instanced draws + 1 shadow (GFX-43c: the frame and its slate panels are one
 * vertex-coloured mesh, the arrows and dashes one mesh of chalk marks; 4 sample shapes); rebuilt only when a direction
 * changes (checked twice a second). Hides under draw-call pressure like GFX-7. Off with ?slate=0.
 * QA readout: window.__tfPriceSlate.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { lookOf, type GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import type { HubStall } from './hub-stall.ts';
import type { FreightWait } from './freight-wait.ts';
import type { OrderBoard } from './order-board.ts';
import { pickCorner } from './village-corner.ts';
import { faceZ, rowY, slateKey, slateSpots, SLATE, SLATE_OUT, type SlateSpot } from './price-slate-model.ts';
import { decorAllow } from './decor-budget.ts';

const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];
const NEAR = 60;
const MAX_SLATES = 3;
const MAX_ROWS = MAX_SLATES * 7;
const UP = 0xd4503c;
const DOWN = 0x5cb04a;
const CHALK = 0xe8e6df;
const WOOD = 0x7a5636;
const SLATE_DARK = 0x2f3433;
/** The dash: the arrow's triangle made thin and laid on its side, a ~0.09 m chalk stroke tapering at one end (the old bar was 0.08 × 0.016). */
const DASH_SCALE = new THREE.Vector3(0.4, 1.15, 1);

export function slateOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('slate') !== '0';
}

/** The A-frame: two dark slate panels in wooden frames leaning together, a hinge bar on top; origin on the ground. One
 * geometry, the wood and the slate told apart by vertex colour (GFX-43c: one draw instead of two). */
function frameGeometry(): THREE.BufferGeometry {
  const { w, h, foot, top } = SLATE;
  const tilt = Math.atan2(foot - top, h);
  const wood: THREE.BufferGeometry[] = [];
  const slate: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const mk = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0).rotateX(-side * tilt).translate(0, 0, side * foot); // each panel's top leans in toward the hinge
    // Rails at the edges and a board in between (the board slightly behind the rails' face).
    wood.push(mk(new THREE.BoxGeometry(0.05, h, 0.04), h / 2).translate(-w / 2, 0, 0));
    wood.push(mk(new THREE.BoxGeometry(0.05, h, 0.04), h / 2).translate(w / 2, 0, 0));
    wood.push(mk(new THREE.BoxGeometry(w, 0.05, 0.04), h - 0.025));
    wood.push(mk(new THREE.BoxGeometry(w, 0.05, 0.04), 0.12));
    slate.push(mk(new THREE.BoxGeometry(w - 0.04, h - 0.2, 0.02), (h + 0.07) / 2));
  }
  wood.push(new THREE.CylinderGeometry(0.02, 0.02, w + 0.06, 6).rotateZ(Math.PI / 2).translate(0, h + 0.01, 0));
  const tint = (ps: THREE.BufferGeometry[], hex: number) => {
    const c = new THREE.Color(hex); // linear, as vertex colours are read
    return ps.map((p) => {
      const g = p.toNonIndexed();
      p.dispose();
      const n = g.getAttribute('position').count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    });
  };
  const parts = [...tint(wood, WOOD), ...tint(slate, SLATE_DARK)];
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}
/** A chalk arrow: a flat triangle pointing +y (turned over for "down"); squashed flat it is the "usual price" dash. */
const markGeometry = () => new THREE.ConeGeometry(0.045, 0.08, 3).scale(1, 1, 0.12);

export class PriceSlate {
  readonly group = new THREE.Group();
  private frames: THREE.InstancedMesh;
  private marks: THREE.InstancedMesh;
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private readonly others: { stall: HubStall; freight: FreightWait; board: OrderBoard };
  private key = '';
  private at = -1;
  private budgetOk = true;
  private on = slateOn();
  private corners = new Map<string, number>();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the slates drawn now (refreshed twice a second), with where they stand. */
  spots: (SlateSpot & { sx: number; sz: number; a: number })[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D, stall: HubStall, freight: FreightWait, board: OrderBoard) {
    this.others = { stall, freight, board };
    this.group.name = 'price-slate';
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
    this.frames = inst(frameGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.93, metalness: 0 }), MAX_SLATES, 'price-slate-frame', true);
    this.marks = inst(markGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_ROWS, 'price-slate-mark', false);
    for (const s of SHAPES) {
      this.meshes.set(s, inst(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), MAX_ROWS, 'price-slate-' + s, false));
    }
    parent.add(this.group);
    (globalThis as { __tfPriceSlate?: PriceSlate }).__tfPriceSlate = this;
  }

  /** Once a frame, after the other village layers. `calls` = draw calls of the previous frame. */
  sync(state: GameState, focus: { x: number; z: number }, calls: number, heightAt: (x: number, z: number) => number, waterLevel = -Infinity, now = performance.now() / 1000): void {
    if (!this.on) return void (this.group.visible = false);
    this.budgetOk = decorAllow('price-slate', calls, now); // GFX-43a one shared budget: shed one at a time, least useful first
    const show = this.forced ?? this.budgetOk;
    this.group.visible = show;
    if (!show || now - this.at < 0.5) return;
    this.at = now;
    const spots = slateSpots(state, { x: focus.x, z: focus.z, r: NEAR }).slice(0, MAX_SLATES);
    this.spots = spots.map((s) => {
      const a = s.rot + this.corner(state, s, heightAt, waterLevel);
      return { ...s, sx: s.x + SLATE_OUT * Math.cos(a), sz: s.z - SLATE_OUT * Math.sin(a), a };
    });
    const key = slateKey(spots) + '@' + this.spots.map((s) => `${s.sx.toFixed(1)},${s.sz.toFixed(1)}`).join(';');
    if (key === this.key) return;
    this.key = key;
    let nf = 0;
    let nm = 0;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const sp of this.spots) {
      const ry = sp.a + Math.PI / 2; // the front panel faces out of the corner (+z local)
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const y0 = heightAt(sp.sx, sp.sz);
      const at = (lx: number, y: number, lz: number) => this.v.set(sp.sx + lx * cos + lz * sin, y0 + y, sp.sz - lx * sin + lz * cos);
      this.q.setFromEuler(this.e.set(0, ry, 0));
      this.frames.setMatrixAt(nf++, this.m.compose(at(0, 0, 0), this.q, this.one));
      const tilt = Math.atan2(SLATE.foot - SLATE.top, SLATE.h);
      sp.rows.forEach((r, k) => {
        const y = rowY(k, sp.rows.length);
        const z = faceZ(y) + 0.03;
        const look = lookOf(r.item);
        if (look) {
          const [shape, color] = look;
          const mesh = this.meshes.get(shape)!;
          const j = n.get(shape)!;
          this.q2.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(this.e.set(-tilt, 0.25, 0)));
          mesh.setMatrixAt(j, this.m.compose(at(-0.16, y, z + 0.03), this.q2, this.s.set(0.5, 0.5, 0.5)));
          mesh.setColorAt(j, this.c.setHex(color));
          n.set(shape, j + 1);
        }
        // The chalk mark on the slate, flat on its leaning face.
        this.q2.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(this.e.set(-tilt, 0, r.dir < 0 ? Math.PI : r.dir === 0 ? Math.PI / 2 : 0)));
        this.marks.setMatrixAt(nm, this.m.compose(at(0.17, y, z), this.q2, r.dir === 0 ? DASH_SCALE : this.one));
        this.marks.setColorAt(nm++, this.c.setHex(r.dir > 0 ? UP : r.dir < 0 ? DOWN : CHALK));
      });
    }
    const fin = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    fin(this.frames, nf);
    fin(this.marks, nm);
    for (const [s, mesh] of this.meshes) fin(mesh, n.get(s)!);
  }

  private corner(state: GameState, s: SlateSpot, heightAt: (x: number, z: number) => number, waterLevel: number): number {
    const same = (t: { id: string; v: string }) => t.id === s.id && t.v === s.v;
    const taken = [
      ...this.others.stall.stalls.filter(same).map((t) => t.a),
      ...this.others.freight.spots.filter(same).map((t) => t.a),
      ...this.others.board.spots.filter(same).map((t) => t.a),
    ];
    const k = `${s.id}@${s.x.toFixed(1)},${s.z.toFixed(1)},${s.rot.toFixed(2)}:${taken.map((a) => a.toFixed(2)).join(',')}`;
    let t = this.corners.get(k);
    if (t === undefined) this.corners.set(k, (t = pickCorner(state, s, SLATE_OUT, taken, heightAt, waterLevel, 0.9)));
    return t;
  }

  /** Rows chalked now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.marks.count : 0;
  }
}
