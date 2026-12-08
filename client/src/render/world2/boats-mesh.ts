/**
 * WQ3 B1 — rowing boats drawn: a plank-brown hull with a pointed bow (an extruded outline), a lighter floor, a thwart
 * and two oars that dip in turn while somebody rows (shared/world/boats.ts). One shared geometry set; a group per boat,
 * added / removed as boats appear; the boat sits on the water surface it was given (BoatState.y).
 * WQ3 B2: the village ferry is the same boat drawn 1.8× larger, and its two piers (BoatState.piers) are plank decks on
 * posts from the dry shore out to the mooring point, built once.
 * W25: draw calls — a boat was 5 (hull, floor, thwart, 2 oars). Hull + floor + thwart are now ONE vertex-coloured mesh
 * (same two colours), and every oar of every boat is one instance of ONE InstancedMesh: n boats = n + 1 calls.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';

const L = 3.6;
const W = 1.25;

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

/** W25: hull (dark wood) + floor + thwart (plank) as one geometry with vertex colours (was 3 meshes). */
export function bodyGeo(): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const c = new THREE.Color(hex);
    const n = g.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const hull = hullGeo();
  const floor = new THREE.BoxGeometry(W * 0.7, 0.04, L * 0.7).toNonIndexed();
  floor.translate(0, 0.08, 0);
  const th = new THREE.BoxGeometry(W * 0.95, 0.06, 0.22).toNonIndexed();
  th.translate(0, 0.28, 0.2);
  const parts = [paint(hull.index ? hull.toNonIndexed() : hull, 0x7a4e2c), paint(floor, 0xa8784a), paint(th, 0xa8784a)];
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) p.deleteAttribute(k);
  const g = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return g;
}

export class BoatView {
  readonly group = new THREE.Group();
  readonly stats = { boats: 0, piers: 0 };
  private body = bodyGeo();
  private bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  private oar = new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6);
  private wood = new THREE.MeshStandardMaterial({ color: 0x7a4e2c, roughness: 0.9 });
  private plank = new THREE.MeshStandardMaterial({ color: 0xa8784a, roughness: 0.95 });
  private items = new Map<string, { g: THREE.Group; oars: THREE.Object3D[] }>();
  /** W25: every oar of every boat (2 per boat), one draw call. */
  private oarCap = 8;
  private oars = this.makeOars(8);
  private m = new THREE.Matrix4();

  constructor() {
    this.group.name = 'boats';
  }

  private makeOars(cap: number): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(this.oar, this.plank, cap);
    im.name = 'boat-oars';
    im.count = 0;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(im);
    return im;
  }
  private t = 0;
  private piersBuilt = false;

  /** Plank deck from shore to moor on posts, at waterY + 0.5. */
  private buildPiers(pp: NonNullable<GameState['boats']>[number]['piers'], waterY: number): void {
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
      for (let k = -len / 2 + 0.6; k <= len / 2; k += 2.5) {
        for (const side of [-1, 1]) {
          const post = new THREE.CylinderGeometry(0.11, 0.13, 2.6, 6);
          post.translate(side * 1.0, -1.2, k);
          posts.push(post);
        }
      }
      const merged = mergeGeometries(posts, false);
      for (const q2 of posts) q2.dispose();
      if (merged) g.add(new THREE.Mesh(merged, this.wood));
      g.name = `pier-${q.id}`;
      this.group.add(g);
    }
    this.piersBuilt = true;
    this.stats.piers = pp?.length ?? 0;
  }

  private make(id: string): { g: THREE.Group; oars: THREE.Object3D[] } {
    const g = new THREE.Group();
    g.name = `boat-${id}`;
    g.add(new THREE.Mesh(this.body, this.bodyMat));
    // the oars are sockets only (their transform); the instanced oar mesh draws them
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
      this.items.delete(id);
    }
    this.stats.boats = this.items.size;
    this.writeOars();
  }

  /** W25: oar instance i = boat transform × oar socket transform (both local to this.group). */
  private writeOars(): void {
    const need = this.items.size * 2;
    if (need > this.oarCap) {
      while (this.oarCap < need) this.oarCap *= 2;
      this.group.remove(this.oars);
      this.oars.dispose();
      this.oars = this.makeOars(this.oarCap);
    }
    let i = 0;
    for (const it of this.items.values()) {
      it.g.updateMatrix();
      for (const o of it.oars) {
        o.updateMatrix();
        this.m.multiplyMatrices(it.g.matrix, o.matrix);
        this.oars.setMatrixAt(i++, this.m);
      }
    }
    this.oars.count = i;
    this.oars.instanceMatrix.needsUpdate = true;
    if (i) this.oars.computeBoundingSphere();
  }
}
