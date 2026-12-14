/**
 * WQ3 B1 — rowing boats drawn: a plank-brown hull with a pointed bow (an extruded outline), a lighter floor, a thwart
 * and two oars that dip in turn while somebody rows (shared/world/boats.ts). One shared geometry set; a group per boat,
 * added / removed as boats appear; the boat sits on the water surface it was given (BoatState.y).
 * WQ3 B2: the village ferry is the same boat drawn 1.8× larger, and its two piers (BoatState.piers) are plank decks on
 * posts from the dry shore out to the mooring point, built once.
 * W23 (draw-call budget): a boat's hull, floor and thwart are baked into one mesh (oars stay separate: they move), and
 * all piers are baked into one mesh — a ferry and its two piers went from 9 draw calls to 4.
 * W23b (elegant-bell's W25 draft): every oar of every boat is one InstancedMesh — n boats + piers = n + 2 calls.
 * W94 BOAT-MOORING (S-722b7c9): a player's rowing boat left empty at a pier is tied by one rope (bow or stern cleat →
 * the nearest bollard / deck-edge post top within reach; boat-mooring-model.ts), drawn with the ferry ropes.
 * W84: while the ferry waits at its berth (W82) two sagging mooring ropes tie its hull corners nearest the deck end to
 * the two bollards on the deck's water end (baked into the pier mesh) — one InstancedMesh for every rope (+1 draw call,
 * only while a ferry is tied up).
 * W85: the same InstancedMesh also lays a short gangplank from the deck end onto the waiting ferry (per-instance colour).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { mergeStaticProp } from './static-merge';
import { mooringLine, MOOR, type Tie } from './boat-mooring-model.ts';

const L = 3.6;
const W = 1.25;
/** W84 mooring ropes: ferry cleats (local, metres, the drawn ferry is ±1.13 × ±3.24 with the gunwale at ~0.45) and caps. */
export const ROPE = { cleatX: 0.9, cleatZ: 2.5, cleatY: 0.45, bollardX: 0.8, bollardIn: 0.35, bollardH: 0.32, sag: 0.07, sagMax: 0.3, atBerth: 0.25 } as const;
/** W85 gangplank: width, thickness, how far onto the deck it starts and how far from the ferry's centre it may reach. */
export const PLANK = { w: 0.62, t: 0.05, onDeck: 0.08, reach: 2.7, boatY: 0.38 } as const;
const ROPE_CAP = 20; // (2 ropes × 2 segments + 1 plank) × up to 4 ferries
const MOOR_CAP = 16; // W94: 2 segments × up to 8 moored player boats
const ROPE_COLOR = new THREE.Color(0xcdb98c);
const PLANK_COLOR = new THREE.Color(0x9a6a3e);

function hullGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, L / 2); // bow
  s.quadraticCurveTo(W / 2, L * 0.2, W / 2, -L * 0.25);
  s.lineTo(W * 0.38, -L / 2); // square stern
  s.lineTo(-W * 0.38, -L / 2);
  s.lineTo(-W / 2, -L * 0.25);
  s.quadraticCurveTo(-W / 2, L * 0.2, 0, L / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); // outline in XZ, depth up; bow toward +z
  g.translate(0, -0.25, 0);
  return g;
}

export class BoatView {
  readonly group = Object.assign(new THREE.Group(), { name: 'boats' });
  readonly stats = { boats: 0, piers: 0, ropes: 0, planks: 0, moored: 0 };
  private hull = hullGeo();
  private floor = new THREE.BoxGeometry(W * 0.7, 0.04, L * 0.7);
  private thwart = new THREE.BoxGeometry(W * 0.95, 0.06, 0.22);
  private oar = new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6);
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a4e2c, roughness: 0.9 });
  private plank = new THREE.MeshStandardMaterial({ color: 0xa8784a, roughness: 0.95 });
  private items = new Map<string, { g: THREE.Group; oars: THREE.Object3D[] }>();
  /** W23b (from elegant-bell's W25 draft): every oar of every boat is one instance of ONE InstancedMesh. */
  private oarCap = 8;
  private oarMesh = this.makeOars(8);
  private m = new THREE.Matrix4();
  /** W84: bollard tops of every pier (world), for the mooring ropes. */
  private bollards = new Map<string, THREE.Vector3[]>();
  /** W94: every tie point of every pier (bollard tops + deck-edge post tops), for player boats left at a pier. */
  private ties: Tie[] = [];
  private ropeGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 5).translate(0, 0.5, 0);
  private ropeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }); // W85: colour per instance
  /** W85: deck top height of every pier, for the gangplank. */
  private deckY = new Map<string, number>();
  private ropeMesh = (() => {
    const im = new THREE.InstancedMesh(this.ropeGeo, this.ropeMat, ROPE_CAP + MOOR_CAP);
    im.name = 'ferry-ropes';
    im.count = 0;
    im.visible = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(im);
    return im;
  })();

  private makeOars(cap: number): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(this.oar, this.plank, cap);
    im.name = 'boat-oars';
    im.count = 0;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(im);
    return im;
  }

  /** Oar instance i = boat transform × oar socket transform (both local to this.group). */
  private writeOars(): void {
    const need = this.items.size * 2;
    if (need > this.oarCap) {
      while (this.oarCap < need) this.oarCap *= 2;
      this.group.remove(this.oarMesh);
      this.oarMesh.dispose();
      this.oarMesh = this.makeOars(this.oarCap);
    }
    let i = 0;
    for (const it of this.items.values()) {
      it.g.updateMatrix();
      for (const o of it.oars) {
        o.updateMatrix();
        this.m.multiplyMatrices(it.g.matrix, o.matrix);
        this.oarMesh.setMatrixAt(i++, this.m);
      }
    }
    this.oarMesh.count = i;
    this.oarMesh.instanceMatrix.needsUpdate = true;
    if (i) this.oarMesh.computeBoundingSphere();
  }
  private t = 0;
  private piersBuilt = false;

  /** Plank deck from shore to moor on posts, at waterY + 0.5. */
  private buildPiers(pp: NonNullable<GameState['boats']>[number]['piers'], waterY: number): void {
    const all = new THREE.Group();
    all.name = 'piers';
    for (const q of pp ?? []) {
      const dx = q.moor.x - q.shore.x;
      const dz = q.moor.z - q.shore.z;
      const len = Math.hypot(dx, dz) + 2;
      const g = new THREE.Group();
      g.position.set((q.shore.x + q.moor.x) / 2, waterY + 0.5, (q.shore.z + q.moor.z) / 2);
      g.rotation.y = Math.atan2(dx, dz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, len), this.plank);
      g.add(deck);
      // W8: all posts of a pier in one mesh (was one draw call per post: 10 a pier)
      const posts: THREE.BufferGeometry[] = [];
      const tieAt: [number, number][] = [];
      for (let k = -len / 2 + 0.6; k <= len / 2; k += 2.5) {
        for (const side of [-1, 1]) {
          const post = new THREE.CylinderGeometry(0.11, 0.13, 2.6, 6);
          post.translate(side * 1.0, -1.2, k);
          posts.push(post);
          tieAt.push([side * 1.0, k]); // W94: the post top just shows above the deck edge
        }
      }
      // W84: two bollards on the deck's water end for the ferry's mooring ropes (same wood mesh: no extra draw call)
      const ux = dx / Math.hypot(dx, dz), uz = dz / Math.hypot(dx, dz);
      const tops: THREE.Vector3[] = [];
      const kb = len / 2 - ROPE.bollardIn;
      for (const side of [-1, 1]) {
        const bol = new THREE.CylinderGeometry(0.1, 0.12, ROPE.bollardH, 8);
        bol.translate(side * ROPE.bollardX, 0.07 + ROPE.bollardH / 2, kb);
        posts.push(bol);
        tops.push(new THREE.Vector3(g.position.x + uz * side * ROPE.bollardX + ux * kb, waterY + 0.5 + 0.07 + ROPE.bollardH - 0.06, g.position.z - ux * side * ROPE.bollardX + uz * kb));
      }
      this.bollards.set(q.id, tops);
      // W94: tie points in world space (local side x, along k → world, like the bollard tops)
      for (const [lx, k] of tieAt) this.ties.push({ x: g.position.x + uz * lx + ux * k, y: waterY + 0.5 + 0.1, z: g.position.z - ux * lx + uz * k });
      for (const t of tops) this.ties.push({ x: t.x, y: t.y, z: t.z });
      this.deckY.set(q.id, waterY + 0.5 + 0.07);
      const merged = mergeGeometries(posts, false);
      for (const q2 of posts) q2.dispose();
      if (merged) g.add(new THREE.Mesh(merged, this.wood));
      g.name = `pier-${q.id}`;
      all.add(g);
    }
    this.group.add(all);
    mergeStaticProp(all); // W23: every pier deck and post in one draw call
    this.piersBuilt = true;
    this.stats.piers = pp?.length ?? 0;
  }

  private make(id: string): { g: THREE.Group; oars: THREE.Object3D[] } {
    const g = new THREE.Group();
    g.name = `boat-${id}`;
    const body = new THREE.Group();
    const hull = new THREE.Mesh(this.hull, this.wood);
    const floor = new THREE.Mesh(this.floor, this.plank);
    floor.position.y = 0.08;
    const th = new THREE.Mesh(this.thwart, this.plank);
    th.position.set(0, 0.28, 0.2);
    body.add(hull, floor, th);
    g.add(body);
    mergeStaticProp(body); // W23: hull + floor + thwart in one draw call (own geometry per boat)
    // the oars are sockets only (their transform); the one instanced oar mesh draws them
    const oars: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      const o = new THREE.Object3D();
      o.position.set(side * (W / 2 + 0.35), 0.25, 0.2);
      o.rotation.z = side * 1.25;
      g.add(o);
      oars.push(o);
    }
    this.group.add(g);
    return { g, oars };
  }

  update(state: GameState, waterY: number, dt: number): void {
    this.t += dt;
    const seen = new Set<string>();
    for (const b of state.boats ?? []) {
      seen.add(b.id);
      let it = this.items.get(b.id);
      if (!it) {
        it = this.make(b.id);
        if (b.owner.startsWith('village:')) it.g.scale.set(1.8, 1.3, 1.8);
        this.items.set(b.id, it);
      }
      if (b.piers && !this.piersBuilt) this.buildPiers(b.piers, waterY);
      const bob = Math.sin(this.t * 1.7 + b.x) * 0.03;
      it.g.position.set(b.x, (b.y ?? waterY) + 0.05 + bob, b.z);
      it.g.rotation.y = b.yaw;
      it.g.rotation.z = Math.sin(this.t * 1.3 + b.z) * 0.02;
      const rowing = !!b.rower;
      it.oars.forEach((o, i) => {
        const side = i === 0 ? -1 : 1;
        const sw = rowing ? Math.sin(this.t * 3.2) * 0.5 : 0;
        o.rotation.x = sw;
        o.rotation.z = side * (rowing ? 1.25 + Math.cos(this.t * 3.2) * 0.15 : 1.4);
      });
    }
    for (const [id, it] of this.items) {
      if (seen.has(id)) continue;
      this.group.remove(it.g);
      it.g.traverse((o) => { if (o.name === 'static-merge') (o as THREE.Mesh).geometry.dispose(); }); // the baked body is per boat
      this.items.delete(id);
    }
    this.stats.boats = this.items.size;
    this.writeOars();
    this.writeRopes(state);
  }

  private v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private one(i: number, a: THREE.Vector3, b: THREE.Vector3): void {
    const d = this.v[2].subVectors(b, a);
    const len = d.length();
    this.q.setFromUnitVectors(this.up, d.divideScalar(len || 1));
    this.m.compose(a, this.q, new THREE.Vector3(1, len, 1));
    this.ropeMesh.setMatrixAt(i, this.m);
    this.ropeMesh.setColorAt(i, ROPE_COLOR);
  }

  /** W85: one flat plank from a to b, its width level (the rope cylinder scaled flat; rope radius 0.03). */
  private gangplank(i: number, a: THREE.Vector3, b: THREE.Vector3): void {
    const y = new THREE.Vector3().subVectors(b, a);
    const len = y.length();
    y.divideScalar(len || 1);
    const x = new THREE.Vector3().crossVectors(y, this.up);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    this.m.makeBasis(x.multiplyScalar(PLANK.w / 0.06), y.multiplyScalar(len), z.multiplyScalar(PLANK.t / 0.06));
    this.m.setPosition(a);
    this.ropeMesh.setMatrixAt(i, this.m);
    this.ropeMesh.setColorAt(i, PLANK_COLOR);
  }

  /** W84: two sagging ropes per ferry tied up at a berth: the 2 hull corners nearest the deck end → one bollard each. */
  private writeRopes(state: GameState): void {
    let i = 0, ropes = 0, planks = 0;
    for (const b of state.boats ?? []) {
      for (const q of b.piers ?? []) {
        const tops = this.bollards.get(q.id);
        if (!q.berth || tops?.length !== 2 || Math.hypot(b.x - q.berth.x, b.z - q.berth.z) > ROPE.atBerth || i + 5 > ROPE_CAP) continue;
        const ax = q.moor.x - q.shore.x, az = q.moor.z - q.shore.z, al = Math.hypot(ax, az) || 1;
        const ex = q.moor.x + (ax / al) * 1, ez = q.moor.z + (az / al) * 1; // the deck's water end
        const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
        const y = (b.y ?? 0) + ROPE.cleatY;
        const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => {
          const lx = sx * ROPE.cleatX, lz = sz * ROPE.cleatZ;
          return new THREE.Vector3(b.x + lx * c + lz * s, y, b.z - lx * s + lz * c);
        }));
        corners.sort((p, r) => Math.hypot(p.x - ex, p.z - ez) - Math.hypot(r.x - ex, r.z - ez));
        const [c0, c1] = corners;
        const straight = c0.distanceTo(tops[0]) + c1.distanceTo(tops[1]) <= c0.distanceTo(tops[1]) + c1.distanceTo(tops[0]);
        for (const [a, post] of straight ? [[c0, tops[0]], [c1, tops[1]]] : [[c0, tops[1]], [c1, tops[0]]]) {
          const mid = this.v[0].addVectors(a, post).multiplyScalar(0.5);
          mid.y -= Math.min(ROPE.sagMax, ROPE.sag * a.distanceTo(post));
          const m2 = this.v[1].copy(mid);
          this.one(i++, a, m2);
          this.one(i++, m2, post);
          ropes++;
        }
        // W85: the gangplank from just inside the deck end onto the ferry, toward its middle
        const dy = this.deckY.get(q.id);
        if (dy !== undefined) {
          const from = new THREE.Vector3(q.moor.x + (ax / al) * (1 - PLANK.onDeck), dy + PLANK.t / 2, q.moor.z + (az / al) * (1 - PLANK.onDeck));
          const hx = b.x - from.x, hz = b.z - from.z, hl = Math.hypot(hx, hz) || 1;
          const back = Math.max(0, hl - PLANK.reach); // stop PLANK.reach short of the ferry's centre
          const to = new THREE.Vector3(from.x + (hx / hl) * back, (b.y ?? 0) + PLANK.boatY, from.z + (hz / hl) * back);
          this.gangplank(i++, from, to);
          planks++;
        }
      }
    }
    // W94: player boats left at a pier: one sagging rope, cleat → nearest tie point
    let moored = 0;
    for (const b of state.boats ?? []) {
      if (i + 2 > ROPE_CAP + MOOR_CAP) break;
      const ml = this.ties.length ? mooringLine(b, this.ties) : null;
      if (!ml) continue;
      const bob = Math.sin(this.t * 1.7 + b.x) * 0.03; // the hull bobs (update); the rope follows it
      const a = new THREE.Vector3(ml.cleat.x, (b.y ?? 0) + 0.05 + bob + MOOR.cleatY, ml.cleat.z);
      const post = new THREE.Vector3(ml.tie.x, ml.tie.y, ml.tie.z);
      const mid = this.v[0].addVectors(a, post).multiplyScalar(0.5);
      mid.y -= Math.min(ROPE.sagMax, ROPE.sag * a.distanceTo(post) + 0.08);
      const m2 = mid.clone();
      this.one(i++, a, m2);
      this.one(i++, m2, post);
      moored++;
    }
    this.stats.moored = moored;
    this.ropeMesh.count = i;
    this.ropeMesh.visible = i > 0;
    this.stats.ropes = ropes;
    this.stats.planks = planks;
    if (i) {
      this.ropeMesh.instanceMatrix.needsUpdate = true;
      if (this.ropeMesh.instanceColor) this.ropeMesh.instanceColor.needsUpdate = true;
      this.ropeMesh.computeBoundingSphere();
    }
  }
}
