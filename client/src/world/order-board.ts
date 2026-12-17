/**
 * GFX-33 (ITEMS/GFX): work orders on the village notice board (order-board-model.ts). By the hall (or hearth) of every
 * village within 60 m that has open E10 work orders: a roofed plank notice board on two posts, a parchment sheet pinned per
 * order with a wax seal in the poster's colour and a green strip along its foot that fills as units are delivered, and a
 * sample of the wanted good on the ledge under it. It stands off a corner of the building: the flattest dry one, free of
 * buildings and not the corner the GFX-26 table or the GFX-32 freight row took.
 * Cost: 8 instanced draws (boards, sheets, seals, strips, 4 sample shapes); rebuilt only when the look changes (checked
 * 4× a second). Hides under draw-call pressure like GFX-7. Off with ?orderboard=0. QA readout: window.__tfOrderBoard.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { lookOf, type GoodsShape } from './store-goods-model.ts';
import { geometry } from './store-goods.ts';
import { CORNERS } from './hub-stall-model.ts';
import type { HubStall } from './hub-stall.ts';
import type { FreightWait } from './freight-wait.ts';
import { boardKey, boardSpots, sheetAt, BOARD, BOARD_OUT, SHEETS_MAX, type BoardSpot } from './order-board-model.ts';

const SHAPES: GoodsShape[] = ['log', 'block', 'sack', 'stone'];
const NEAR = 60;
const MAX_BOARDS = 3;
const MAX = MAX_BOARDS * SHEETS_MAX;
const SHEET = { w: 0.44, h: 0.34 } as const;
const LEDGE_D = 0.2;

export function orderBoardOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('orderboard') !== '0';
}

/** Two posts, the plank board, a little pent roof and a ledge in front; origin on the ground, board face toward +z. */
function boardGeometry(): THREE.BufferGeometry {
  const { w, h, low } = BOARD;
  const top = low + h + 0.3;
  const parts = [
    new THREE.BoxGeometry(0.09, top, 0.09).translate(-w / 2 - 0.02, top / 2, -0.02),
    new THREE.BoxGeometry(0.09, top, 0.09).translate(w / 2 + 0.02, top / 2, -0.02),
    new THREE.BoxGeometry(w, h, 0.05).translate(0, low + h / 2, 0),
    new THREE.BoxGeometry(w + 0.34, 0.04, 0.42).rotateX(0.32).translate(0, top - 0.02, 0.08),
    new THREE.BoxGeometry(w, 0.04, LEDGE_D).translate(0, low - 0.04, LEDGE_D / 2),
  ];
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  for (const p of parts) p.dispose();
  return g;
}

export class OrderBoard {
  readonly group = new THREE.Group();
  private boards: THREE.InstancedMesh;
  private sheets: THREE.InstancedMesh;
  private seals: THREE.InstancedMesh;
  private strips: THREE.InstancedMesh;
  private meshes = new Map<GoodsShape, THREE.InstancedMesh>();
  private readonly stall: HubStall;
  private readonly freight: FreightWait;
  private key = '';
  private at = -1;
  private budgetOk = true;
  private budgetAt = 0;
  private on = orderBoardOn();
  private corners = new Map<string, number>();
  /** e2e A/B: false = hidden, true = shown regardless of the budget, null = normal (as GFX-7). */
  forced: boolean | null = null;
  /** QA / e2e: the boards drawn now (refreshed 4× a second), with where they stand. */
  spots: (BoardSpot & { bx: number; bz: number; a: number })[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private qs = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(parent: THREE.Object3D, stall: HubStall, freight: FreightWait) {
    this.stall = stall;
    this.freight = freight;
    this.group.name = 'order-board';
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
    this.boards = inst(boardGeometry(), new THREE.MeshStandardMaterial({ color: 0x7d5c3c, roughness: 0.9, metalness: 0 }), MAX_BOARDS, 'order-board-board', true);
    this.sheets = inst(new THREE.BoxGeometry(SHEET.w, SHEET.h, 0.006), new THREE.MeshStandardMaterial({ color: 0xeadcb8, roughness: 0.95, metalness: 0 }), MAX, 'order-board-sheet', false);
    this.seals = inst(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 }), MAX, 'order-board-seal', false);
    this.strips = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4f9a3c, roughness: 0.8, metalness: 0 }), MAX, 'order-board-strip', false);
    for (const s of SHAPES) {
      this.meshes.set(s, inst(geometry(s), new THREE.MeshStandardMaterial({ roughness: s === 'block' ? 0.6 : 0.85, metalness: 0 }), MAX, 'order-board-' + s, false));
    }
    parent.add(this.group);
    (globalThis as { __tfOrderBoard?: OrderBoard }).__tfOrderBoard = this;
  }

  /** Once a frame, after HubStall.sync and FreightWait.sync. `calls` = draw calls of the previous frame. */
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
    const spots = boardSpots(state, { x: focus.x, z: focus.z, r: NEAR }).slice(0, MAX_BOARDS);
    this.spots = spots.map((s) => {
      const a = s.rot + this.corner(state, s, heightAt, waterLevel);
      return { ...s, bx: s.x + BOARD_OUT * Math.cos(a), bz: s.z - BOARD_OUT * Math.sin(a), a };
    });
    const key = boardKey(spots) + '@' + this.spots.map((s) => `${s.bx.toFixed(1)},${s.bz.toFixed(1)}`).join(';');
    if (key === this.key) return;
    this.key = key;
    let nb = 0;
    let ns = 0;
    let nt = 0;
    const n = new Map<GoodsShape, number>(SHAPES.map((s) => [s, 0]));
    for (const b of this.spots) {
      const ry = b.a + Math.PI / 2; // the board faces out of the corner (+z local = away from the building)
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const y0 = heightAt(b.bx, b.bz);
      const at = (lx: number, y: number, lz: number) => this.v.set(b.bx + lx * cos + lz * sin, y0 + y, b.bz - lx * sin + lz * cos);
      this.q.setFromEuler(this.e.set(0, ry, 0));
      this.boards.setMatrixAt(nb++, this.m.compose(at(0, 0, 0), this.q, this.one));
      const rows = b.sheets.length > 3 ? 2 : 1;
      b.sheets.forEach((sh, k) => {
        const p = sheetAt(k, b.sheets.length);
        const cy = rows === 1 ? BOARD.low + BOARD.h * 0.55 : BOARD.low + BOARD.h * (p.row === 0 ? 0.74 : 0.28);
        const tilt = ((k * 7) % 5 - 2) * 0.03; // pinned by hand, not square
        this.qs.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(this.e.set(0, 0, tilt)));
        this.sheets.setMatrixAt(ns, this.m.compose(at(p.x, cy, 0.03), this.qs, this.one));
        this.seals.setMatrixAt(ns, this.m.compose(at(p.x, cy + SHEET.h / 2 - 0.05, 0.04), this.q, this.one));
        this.seals.setColorAt(ns, this.c.setHex(sh.color));
        ns++;
        if (sh.share > 0) {
          const w = (SHEET.w - 0.06) * sh.share;
          this.strips.setMatrixAt(nt++, this.m.compose(at(p.x - (SHEET.w - 0.06) / 2 + w / 2, cy - SHEET.h / 2 + 0.05, 0.036), this.q, this.s.set(w, 0.035, 0.004)));
        }
        const look = lookOf(sh.item);
        if (look) {
          const [shape, color] = look;
          const mesh = this.meshes.get(shape)!;
          const j = n.get(shape)!;
          this.qs.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(this.e.set(0, 0.3 + k * 0.4, 0)));
          mesh.setMatrixAt(j, this.m.compose(at(p.x + p.row * 0.14, BOARD.low - 0.02 + 0.05, LEDGE_D / 2 + p.row * 0.02), this.qs, this.s.set(0.75, 0.75, 0.75)));
          mesh.setColorAt(j, this.c.setHex(color));
          n.set(shape, j + 1);
        }
      });
    }
    const fin = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    fin(this.boards, nb);
    fin(this.sheets, ns);
    fin(this.seals, ns);
    fin(this.strips, nt);
    for (const [s, mesh] of this.meshes) fin(mesh, n.get(s)!);
  }

  /** The flattest dry corner free of buildings, the GFX-26 table and the GFX-32 freight row (kept once chosen). */
  private corner(state: GameState, s: BoardSpot, heightAt: (x: number, z: number) => number, waterLevel: number): number {
    const taken = [
      ...this.stall.stalls.filter((t) => t.id === s.id && t.v === s.v).map((t) => t.a),
      ...this.freight.spots.filter((t) => t.id === s.id && t.v === s.v).map((t) => t.a),
    ];
    const k = `${s.id}@${s.x.toFixed(1)},${s.z.toFixed(1)},${s.rot.toFixed(2)}:${taken.map((a) => a.toFixed(2)).join(',')}`;
    let t = this.corners.get(k);
    if (t !== undefined) return t;
    let best = Infinity;
    t = CORNERS[0];
    for (const c of CORNERS) {
      const a = s.rot + c;
      if (taken.some((x) => Math.abs(Math.atan2(Math.sin(a - x), Math.cos(a - x))) < 0.3)) continue;
      const x = s.x + BOARD_OUT * Math.cos(a);
      const z = s.z - BOARD_OUT * Math.sin(a);
      const hs = [heightAt(x - 1.2, z), heightAt(x + 1.2, z), heightAt(x, z - 1.2), heightAt(x, z + 1.2), heightAt(x, z)];
      let cost = Math.max(...hs) - Math.min(...hs);
      if (state.builds.some((o) => o.uid !== s.id && Math.hypot(o.x - x, o.z - z) < (o.native ? 2.6 : 0.8) + 1.2)) cost += 1000;
      if (Math.min(...hs) < waterLevel + 0.35) cost += 2000;
      if (cost < best - 0.02) {
        best = cost;
        t = c;
      }
    }
    this.corners.set(k, t);
    return t;
  }

  /** Sheets pinned now (e2e and tests). */
  count(): number {
    return this.group.visible ? this.sheets.count : 0;
  }
}
