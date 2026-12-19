/**
 * GFX-65 (ITEMS/GFX): draws node-cut-model.ts. Two InstancedMeshes: the notch (a curved fresh-wood patch laid on the trunk
 * where the axe bites, vertex-coloured as an undercut: pale floor, sloped face, dark crease, bark lips) and the rock
 * facets (small pale fresh-broken plates on the mined side). Where they sit is found once per work step by casting a ray
 * at the node's own drawn mesh (the GLB tree / rock the player sees), so the notch hugs that trunk at that scale; then
 * every frame they only follow the node's highlight bob. ≤ 2 draws, 0 when nothing near is being worked. ?nodecut=0 off.
 * QA readout: window.__tfNodeCut.
 */
import * as THREE from 'three';
import {
  CHOP_Y, CUT_NEAR, CutSides, notchHeight, FACET_COLORS, FACET_MAX, NOTCH_COLORS, NOTCH_MAX, STEPS, cutStep, nodeCutOn, notchShape, rockFacets,
  rng, type CutNode,
} from './node-cut-model.ts';

/** The per-node view groups of ResourceView (filled by its marked ITEMS hook): what the player sees for each node. */
export const nodeViews = new Map<string, THREE.Object3D>();

const ARC = 1.6; // the notch geometry's own arc (rad); instance x-scale widens / narrows it a little
const LIFT = 0.012; // off the bark / rock face, against z-fighting

function mix(a: number, b: number, t: number): THREE.Color {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}

/** A patch of a unit cylinder (radius 1, axis +y through (0,0,−1)), centred on (0,0,0) facing +z, y −0.5 … 0.5. */
function notchGeometry(): THREE.BufferGeometry {
  const NU = 10, NV = 8;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const crease = -0.12;
  for (let j = 0; j <= NV; j++)
    for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1; // −1 … 1 across
      const v = j / NV - 0.5; // −0.5 … 0.5 up
      const th = u * (ARC / 2);
      pos.push(Math.sin(th), v, Math.cos(th) - 1);
      // undercut notch: a flat, bright floor below the crease; above it the sloped face, in its own shadow near the crease
      // and catching the light toward the upper lip; a dark crease where the two cuts meet; bark lips round it
      let c = v < crease ? mix(NOTCH_COLORS.face, NOTCH_COLORS.floor, Math.min(1, (v + 0.5) / (crease + 0.5) * 1.3)) : mix(NOTCH_COLORS.shade, NOTCH_COLORS.face, (v - crease) / (0.5 - crease));
      const dc = Math.abs(v - crease);
      if (dc < 0.09) c = c.lerp(new THREE.Color(NOTCH_COLORS.crease), (1 - dc / 0.09) * 0.9);
      const edge = Math.max(Math.abs(u) - 0.74, 0) / 0.26 + Math.max(Math.abs(v) - 0.4, 0) / 0.1;
      if (edge > 0) c = c.lerp(new THREE.Color(NOTCH_COLORS.lip), Math.min(1, edge) * 0.9);
      col.push(c.r, c.g, c.b);
    }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A small irregular, slightly domed hexagonal plate facing +z (radius ~0.5). */
function facetGeometry(): THREE.BufferGeometry {
  const r = rng(65);
  const pos: number[] = [0, 0, 0.06];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const k = 0.38 + r() * 0.16;
    pos.push(Math.cos(a) * k, Math.sin(a) * k, 0);
  }
  const idx: number[] = [];
  for (let i = 0; i < 6; i++) idx.push(0, 1 + i, 1 + ((i + 1) % 6));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A point and the outward direction there (QA: where to look at a cut from). */
type Aim = { x: number; y: number; z: number; nx: number; ny: number; nz: number };
const aim = (p: THREE.Vector3, n: THREE.Vector3): Aim => ({ x: p.x, y: p.y, z: p.z, nx: n.x, ny: n.y, nz: n.z });

type Placed = { view: THREE.Object3D; baseY: number; m: THREE.Matrix4; color: THREE.Color };
type NodeEntry = { key: string; notch: Placed | null; facets: Placed[] };
type Stats = { trees: number; rocks: number; notches: number; facets: number; relayouts: number; misses: number; key: string; why: string };

export class NodeCut {
  private readonly on = nodeCutOn();
  private readonly sides = new CutSides();
  private readonly entries = new Map<string, NodeEntry>();
  private notch: THREE.InstancedMesh | null = null;
  private facet: THREE.InstancedMesh | null = null;
  private readonly ray = new THREE.Raycaster();
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly t = new THREE.Matrix4();
  private readonly box = new THREE.Box3();
  private dirty = false;
  /** QA: the node views (nodeViews). */
  readonly views = nodeViews;
  readonly stats: Stats = { trees: 0, rocks: 0, notches: 0, facets: 0, relayouts: 0, misses: 0, key: '', why: '' };

  constructor(scene: THREE.Scene) {
    if (!this.on) return;
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string) => {
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.count = 0;
      mesh.frustumCulled = false; // spans the near nodes; count 0 when nothing is worked
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.name = name;
      mesh.raycast = () => {};
      scene.add(mesh);
      return mesh;
    };
    this.notch = make(notchGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), NOTCH_MAX, 'node-cut:notch');
    this.facet = make(facetGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, flatShading: true }), FACET_MAX, 'node-cut:facet');
    (globalThis as { __tfNodeCut?: NodeCut }).__tfNodeCut = this;
  }

  /** The drawn mesh of a node view (the GLB tree / rock), or null. */
  private meshOf(view: THREE.Object3D): THREE.Mesh | null {
    let found: THREE.Mesh | null = null;
    view.traverse((o) => {
      if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
    });
    return found;
  }

  /** True when face `fi` of `mesh` is bark / wood / stone, not foliage (the GLB trees merge trunk and crown, told by vertex colour). */
  private solid(mesh: THREE.Mesh, fi: number | undefined): boolean {
    const col = (mesh.geometry as THREE.BufferGeometry).attributes.color as THREE.BufferAttribute | undefined;
    const idx = (mesh.geometry as THREE.BufferGeometry).index;
    if (!col || fi === undefined) return true;
    const v = idx ? idx.getX(fi * 3) : fi * 3;
    return !(col.getY(v) > col.getX(v) * 1.15);
  }

  /**
   * Casts from outside toward the axis at world height `y`, angle `a`: the first solid hit (trunk / rock, through any
   * needles), its outward horizontal normal and face normal, and whether foliage stood in front of it.
   */
  private hit(mesh: THREE.Mesh, cx: number, cz: number, y: number, a: number): { p: THREE.Vector3; n: THREE.Vector3; face: THREE.Vector3; veiled: boolean } | null {
    const sx = Math.sin(a), sz = Math.cos(a);
    this.o.set(cx + sx * 4, y, cz + sz * 4);
    this.d.set(-sx, 0, -sz);
    this.ray.set(this.o, this.d);
    this.ray.far = 4.2;
    const hits = this.ray.intersectObject(mesh, false);
    const i = hits.findIndex((h) => this.solid(mesh, h.faceIndex));
    const h = hits[i];
    if (!h) return null;
    const face = h.face ? h.face.normal.clone().transformDirection(mesh.matrixWorld) : new THREE.Vector3(sx, 0, sz);
    if (face.dot(this.d) > 0) face.negate();
    return { p: h.point.clone(), n: new THREE.Vector3(h.point.x - cx, 0, h.point.z - cz).normalize(), face, veiled: i > 0 };
  }

  private readonly axes = new Map<string, { x: number; z: number } | null>();

  /**
   * The trunk's axis at world height `y`: the mean of the bark-coloured vertices of the drawn geometry within ±0.15 m
   * (local) of that height, taken to world space (cached per geometry and height step). Null when none are there.
   */
  private axisAt(mesh: THREE.Mesh, _cx: number, _cz: number, y: number): { x: number; z: number } | null {
    const geo = mesh.geometry as THREE.BufferGeometry;
    const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    const local = new THREE.Vector3(mesh.matrixWorld.elements[12], y, mesh.matrixWorld.elements[14]).applyMatrix4(inv);
    const ly = Math.round(local.y * 20) / 20;
    const key = `${geo.uuid}|${ly}`;
    let ax = this.axes.get(key);
    if (ax === undefined) {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const col = geo.attributes.color as THREE.BufferAttribute | undefined;
      let x = 0, z = 0, k = 0;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - ly) > 0.15) continue;
        if (col && col.getY(i) > col.getX(i) * 1.15) continue; // foliage
        x += pos.getX(i);
        z += pos.getZ(i);
        k++;
      }
      ax = k >= 3 ? { x: x / k, z: z / k } : null;
      this.axes.set(key, ax);
    }
    if (!ax) return null;
    const w = new THREE.Vector3(ax.x, ly, ax.z).applyMatrix4(mesh.matrixWorld);
    return { x: w.x, z: w.z };
  }

  /** QA: for a node, whether its trunk is open (no foliage in front) at chop height (or `atY` above its foot) from side `a`, and its size. */
  probe(id: string, a: number, atY?: number): { open: boolean; r: number; top: number; radius: number; ax: number; az: number; at: Aim | null } | null {
    const view = nodeViews.get(id);
    const mesh = view && this.meshOf(view);
    if (!view || !mesh) return null;
    view.updateMatrixWorld(true);
    this.box.setFromObject(mesh);
    const y = atY !== undefined ? view.position.y + atY : view.userData.kind === 'stone' ? view.position.y + (this.box.max.y - view.position.y) * 0.45 : view.position.y + CHOP_Y; // a rock: mid-height
    const h = this.hit(mesh, view.position.x, view.position.z, y, a);
    const radius = Math.max(this.box.max.x - this.box.min.x, this.box.max.z - this.box.min.z) / 2;
    const axis = view.userData.kind === 'stone' ? null : this.axisAt(mesh, view.position.x, view.position.z, y);
    const ax = axis?.x ?? view.position.x, az = axis?.z ?? view.position.z;
    const at = axis ? this.hit(mesh, ax, az, y, a) : h; // where the cut would sit, and which way it faces
    return { open: !!h && !h.veiled, r: h ? Math.hypot(h.p.x - ax, h.p.z - az) : 0, top: this.box.max.y - view.position.y, radius, ax, az, at: at ? aim(at.p, view.userData.kind === 'stone' ? at.face : at.n) : null };
  }

  private miss(why: string): null {
    this.stats.why = why;
    this.stats.misses++;
    return null;
  }

  private placeNotch(n: CutNode & { y: number }, view: THREE.Object3D, share: number): Placed | null {
    const mesh = this.meshOf(view);
    if (!mesh) return this.miss(`mesh ${n.id}`);
    view.updateMatrixWorld(true);
    const side = this.sides.of(n);
    const y = view.position.y + CHOP_Y;
    const axis = this.axisAt(mesh, n.x, n.z, y); // the GLB trunk is not on the node's origin: find where it really stands
    if (!axis) return this.miss(`axis ${n.id}`);
    const h = this.hit(mesh, axis.x, axis.z, y, side);
    if (!h) return this.miss(`ray ${n.id} ${axis.x.toFixed(2)},${axis.z.toFixed(2)} node ${n.x.toFixed(2)},${n.z.toFixed(2)}`);
    const r = Math.hypot(h.p.x - axis.x, h.p.z - axis.z);
    if (!(r > 0.03 && r < 1.2)) return this.miss(`r ${n.id} ${r.toFixed(3)}`); // missed the trunk (a branch, the crown) or a far fallback mesh
    const shape = notchShape(share);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), h.n);
    const pos = h.p.clone().addScaledVector(h.n, LIFT);
    const w = shape.arc / ARC;
    const h2 = notchHeight(shape.h, r, share); // in proportion to the trunk: a thin birch gets a small notch, not a tall blaze
    const m = new THREE.Matrix4().compose(pos, q, new THREE.Vector3((r + LIFT) * w, h2, r + LIFT));
    const shade = 1 - 0.22 * shape.depth; // a deeper cut sits more in its own shadow
    return { view, baseY: view.position.y, m, color: new THREE.Color(shade, shade, shade) };
  }

  private placeFacets(n: CutNode & { y: number }, view: THREE.Object3D, share: number): Placed[] {
    const mesh = this.meshOf(view);
    if (!mesh) return [];
    view.updateMatrixWorld(true);
    this.box.setFromObject(mesh);
    const y0 = view.position.y, y1 = Math.max(y0 + 0.2, this.box.max.y);
    const scale = view.scale.x || 1;
    const out: Placed[] = [];
    const z = new THREE.Vector3(0, 0, 1);
    for (const f of rockFacets(n.id, share, this.sides.of(n))) {
      const h = this.hit(mesh, n.x, n.z, y0 + (y1 - y0) * f.y, f.a);
      if (!h) {
        this.stats.misses++;
        continue;
      }
      const q = new THREE.Quaternion().setFromUnitVectors(z, h.face);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(z, f.spin));
      const s = f.s * Math.max(0.6, scale);
      const m = new THREE.Matrix4().compose(h.p.clone().addScaledVector(h.face, 0.006), q, new THREE.Vector3(s, s * (0.7 + f.tone * 0.3), s));
      out.push({ view, baseY: view.position.y, m, color: new THREE.Color(FACET_COLORS[Math.floor(f.tone * FACET_COLORS.length) % FACET_COLORS.length]!) });
    }
    return out;
  }

  /** Every 0.25 s from WorkTrace.sync: which near trees / rocks are being worked, re-placed only when their step changes. */
  sync(nodes: readonly (CutNode & { y?: number })[] | undefined, player: { x: number; z: number }): void {
    if (!this.on || !this.notch || !this.facet) return;
    const list = nodes ?? [];
    this.sides.step(list, player);
    const seen = new Set<string>();
    let changed = false;
    for (const n of list) {
      if (n.kind !== 'tree' && n.kind !== 'stone') continue;
      const step = cutStep(n);
      if (!step || Math.hypot(n.x - player.x, n.z - player.z) > CUT_NEAR) continue;
      const view = nodeViews.get(n.id);
      if (!view) continue;
      seen.add(n.id);
      const scale = view.scale.x || 1;
      const key = `${step}|${this.sides.of(n).toFixed(2)}|${scale.toFixed(2)}|${view.uuid}`;
      const old = this.entries.get(n.id);
      if (old && old.key === key) continue;
      const share = step / STEPS;
      const node = { ...n, y: n.y ?? view.position.y };
      this.entries.set(n.id, n.kind === 'tree' ? { key, notch: this.placeNotch(node, view, share), facets: [] } : { key, notch: null, facets: this.placeFacets(node, view, share) });
      changed = true;
    }
    for (const id of [...this.entries.keys()]) if (!seen.has(id)) {
      this.entries.delete(id);
      changed = true;
    }
    if (changed) {
      this.stats.relayouts++;
      this.dirty = true;
    }
    this.frame();
  }

  /** Writes the instances (on a relayout, or when a worked node's highlight bob moved it). */
  frame(): void {
    if (!this.on || !this.notch || !this.facet) return;
    let moved = this.dirty;
    if (!moved) for (const e of this.entries.values()) {
      const p = e.notch ?? e.facets[0];
      if (p && Math.abs(p.view.position.y - p.baseY - (p.view.userData.cutDy ?? 0)) > 1e-4) moved = true;
    }
    if (!moved) return;
    this.dirty = false;
    let ni = 0, fi = 0, trees = 0, rocks = 0;
    const keys: string[] = [];
    const put = (mesh: THREE.InstancedMesh, i: number, p: Placed) => {
      const dy = p.view.position.y - p.baseY;
      p.view.userData.cutDy = dy;
      this.t.copy(p.m);
      this.t.elements[13] += dy;
      mesh.setMatrixAt(i, this.t);
      mesh.setColorAt(i, p.color);
    };
    for (const [id, e] of this.entries) {
      keys.push(`${id}:${e.key.split('|')[0]}`);
      if (e.notch && ni < NOTCH_MAX) {
        put(this.notch, ni++, e.notch);
        trees++;
      }
      if (e.facets.length) rocks++;
      for (const f of e.facets) if (fi < FACET_MAX) put(this.facet, fi++, f);
    }
    this.notch.count = ni;
    this.facet.count = fi;
    for (const mesh of [this.notch, this.facet]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    Object.assign(this.stats, { trees, rocks, notches: ni, facets: fi, key: keys.join(',') });
  }

  /** QA: the cut drawn on node `id` (notch centre, or the mean of its rock facets) and its outward direction; null when none. */
  aimOf(id: string): Aim | null {
    const e = this.entries.get(id);
    const ps = e ? (e.notch ? [e.notch] : e.facets) : [];
    if (!ps.length) return null;
    const c = new THREE.Vector3(), nn = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (const p of ps) {
      p.m.decompose(tmp, q, sc);
      c.add(tmp);
      nn.add(new THREE.Vector3(0, 0, 1).applyQuaternion(q));
    }
    return aim(c.multiplyScalar(1 / ps.length), nn.normalize());
  }

  /** QA: the side a node is worked from (rad), or null when none is remembered. */
  sideOf(id: string): number | null {
    return this.sides.side.get(id) ?? null;
  }
}

