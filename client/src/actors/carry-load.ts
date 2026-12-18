/**
 * GFX-9 (ITEMS/GFX): the load on the back (carry-load-model.ts). ONE merged mesh with vertex colours, rebuilt only when the
 * bundle changes, child of the hero's `gear-bag` socket (torso space, so it leans and turns with the body). No shadow
 * casting (budget). Off with ?load=0.
 * GFX-61: the hero's outfit weather (GFX-48) on the load: wet in rain (darker, glossier), dry by a fire (material tint).
 * GFX-62: snow is laid into the vertex colours on the upward faces only (load-snow-model.ts), melting with the outfit's.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { geometry } from '../world/store-goods.ts';
import { loadKey, loadLayout, type LoadPiece } from './carry-load-model.ts';
import { packKey, packLayout } from './trade-pack-model.ts';
import type { GoodsShape } from '../world/store-goods-model.ts';
import { applyCondition } from './held-look.ts';
import { heroWeather } from './gear-weather-model.ts';
import { carriedKey, carriedLook, loadSnow } from './carried-weather.ts';
import { snowColours, snowStep } from './load-snow-model.ts';

type Row = { id: string; qty: number; g?: number; dur?: number; uid?: string };

export function loadOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('load') !== '0';
}

export class CarryLoad {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }));
  private key = '';
  private host: THREE.Object3D | null = null;
  private root: THREE.Object3D | null = null;
  private on = loadOn();
  /** e2e A/B: false = hidden, null = normal. */
  forced: false | null = null;
  pieces = 0;
  /** The trade key drawn as a pack now, or null (e2e). */
  pack: string | null = null;

  constructor() {
    this.mesh.name = 'carry-load';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.raycast = () => {};
    this.mesh.frustumCulled = false;
    (globalThis as { __tfCarry?: CarryLoad }).__tfCarry = this;
  }

  /** Once a frame: the hero's root, the active player's bag rows, and whether a backpack is worn. */
  /** GFX-10: `pack` = the trade key of a carried trade pack (it replaces the bundle), or undefined. */
  update(root: THREE.Object3D | undefined, inv: ReadonlyArray<Row>, bagWorn: boolean, pack?: string): void {
    if (!this.on || !root) return;
    if (root !== this.root) {
      this.root = root;
      this.host = root.getObjectByName('gear-bag') ?? null;
      this.key = '';
    }
    // The gear system clears the bag socket when the worn bag changes: put the bundle back.
    if (this.host && this.mesh.parent !== this.host) this.host.add(this.mesh);
    this.mesh.visible = this.forced ?? true;
    this.weather();
    const key = pack ? packKey(pack, bagWorn) : loadKey(inv, bagWorn);
    if (key === this.key) return;
    this.key = key;
    this.pack = pack ?? null;
    this.rebuild(pack ? packLayout(pack, bagWorn) : loadLayout(inv, bagWorn));
  }

  /** GFX-61 (e2e): the applied weather key of the load ('' = dry / off). */
  weatherKey = '';

  /** GFX-61: re-tint the one material when the hero's outfit weather steps (no rebuild). */
  private weather(): void {
    const w = heroWeather.w;
    const k = carriedKey(w, 'back');
    const look = carriedLook(w, 'back');
    // GFX-62: snow on the upward faces (a new geometry after a rebuild starts clean: snowLoad re-lays it)
    this.snowed = snowLoad(this.mesh.geometry, loadSnow(w));
    if (k === this.weatherKey && this.mesh.userData.heldBase) return;
    this.weatherKey = k;
    weatherTint(this.mesh, look);
  }

  /** GFX-62 (e2e): vertices of the load with snow on them now. */
  snowed = 0;

  private rebuild(pieces: ReturnType<typeof loadLayout>): void {
    this.mesh.geometry.dispose();
    this.pieces = pieces.length;
    this.mesh.geometry = mergePieces(pieces);
  }
}

/** GFX-61/62: the material part of the weather (wet only; snow goes into the vertex colours, rime has no metal here). */
export function weatherTint(mesh: THREE.Mesh, look: ReturnType<typeof carriedLook>): void {
  applyCondition(mesh, { metal: [1, 1, 1], rust: 0, rough: 0, grime: 0, fade: 0, glow: 0, glowI: 0, ...(look ? { wet: look.wet } : {}) });
}

/**
 * GFX-62: lays `snow` (0..1) on the upward faces of a merged vertex-coloured load geometry. The original colours are kept
 * in userData on first use; re-coloured only when the quantised step changes. Returns the snowed vertex count.
 */
export function snowLoad(geo: THREE.BufferGeometry, snow: number): number {
  const col = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!col || !nor) return 0;
  const step = snowStep(snow);
  if (geo.userData.snowStep === step) return (geo.userData.snowed as number | undefined) ?? 0;
  const base = (geo.userData.baseColor as Float32Array | undefined) ?? (geo.userData.baseColor = Float32Array.from(col.array as Float32Array));
  const n = snowColours(base, nor.array as Float32Array, step / 4, col.array as Float32Array);
  col.needsUpdate = true;
  geo.userData.snowStep = step;
  geo.userData.snowed = n;
  return n;
}

const BASE = new Map<GoodsShape, THREE.BufferGeometry>();

/** Pieces (socket space) → one non-indexed geometry with vertex colours (GFX-9/10/11). Empty list → empty geometry. */
export function mergePieces(pieces: ReadonlyArray<LoadPiece>): THREE.BufferGeometry {
  if (!pieces.length) return new THREE.BufferGeometry();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const c = new THREE.Color();
  const parts = pieces.map((p) => {
    let g0 = BASE.get(p.shape);
    if (!g0) BASE.set(p.shape, (g0 = geometry(p.shape).toNonIndexed()));
    const g = g0.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.ry, p.rz)), p.sv ? new THREE.Vector3(...p.sv) : new THREE.Vector3(p.s, p.s, p.s)));
    c.setHex(p.color);
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const out = mergeGeometries(parts) ?? new THREE.BufferGeometry();
  for (const g of parts) g.dispose();
  return out;
}
