/**
 * WQ3 H1b — the village stables (shared/world/stables.ts) as one merged, vertex-coloured mesh each: a fenced paddock
 * (posts + two rails, open gate side), a plank back wall under a lean-to roof, a water trough and a hay rack. Every post
 * stands on the ground (heightAt). Built once per stable; W23: all stables share one merged mesh (one draw call).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { regionAt } from '@shared/world2-spawn.ts';
import { hitchingRailGeometry, artRegion } from './crossings-live'; // ==== LEAD ====
import { STABLE, stables } from '@shared/world/stables.ts';

const WOOD = new THREE.Color(0x7a5634);
const WOOD_DARK = new THREE.Color(0x5b3d24);
const ROOF = new THREE.Color(0x6e5a44);
const WATER = new THREE.Color(0x4f7f95);
const HAY = new THREE.Color(0xc9a95a);

export class StableView {
  readonly group = new THREE.Group();
  readonly stats = { stables: 0 };
  private built = new Set<string>();
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });

  private geos: THREE.BufferGeometry[] = [];
  private mesh: THREE.Mesh | null = null;

  update(state: GameState, heightAt: (x: number, z: number) => number): void {
    const list = state.horseLife?.stables;
    if (!list?.length) return;
    let added = false;
    for (const s of stables(state)) {
      if (this.built.has(s.id)) continue;
      this.built.add(s.id);
      this.geos.push(this.build(s.x, s.z, s.yaw, heightAt));
      this.stats.stables++;
      added = true;
    }
    if (!added) return;
    // W23 (draw-call budget): all stables in one mesh, one draw call (they are built once, rarely more than two)
    const merged = this.geos.length > 1 ? mergeGeometries(this.geos, false) : this.geos[0]!.clone();
    if (!merged) return;
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.geometry = merged;
    } else {
      this.mesh = new THREE.Mesh(merged, this.mat);
      this.mesh.name = 'stables';
      this.group.add(this.mesh);
    }
  }

  private build(cx: number, cz: number, yaw: number, heightAt: (x: number, z: number) => number): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const f = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const r = { x: f.z, z: -f.x };
    const W = STABLE.w, D = STABLE.d;
    /** world point of local (across, depth): across along r, depth along f (gate side = +D/2) */
    const at = (a: number, d: number) => ({ x: cx + r.x * a + f.x * d, z: cz + r.z * a + f.z * d });
    const rotY = Math.atan2(-r.z, r.x); // local +x (box width) along r, local +z (depth) along f
    const box = (w: number, h: number, d: number, a: number, dep: number, y0: number, c: THREE.Color, tilt = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const p = at(a, dep);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, heightAt(p.x, p.z) + y0 + h / 2, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, rotY, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      );
      g.applyMatrix4(m);
      const n = g.attributes.position!.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(g);
    };
    // fence: posts every ~1.5 m on the two sides and the back; the gate side has two posts and an opening
    const posts: [number, number][] = [];
    for (let a = -W / 2; a <= W / 2 + 0.01; a += W / 6) posts.push([a, -D / 2]);
    for (let d = -D / 2 + D / 4; d <= D / 2 + 0.01; d += D / 4) posts.push([-W / 2, d], [W / 2, d]);
    posts.push([-1.4, D / 2], [1.4, D / 2], [-W / 2 + 1.5, D / 2], [W / 2 - 1.5, D / 2]);
    for (const [a, d] of posts) box(0.16, 1.45, 0.16, a, d, -0.2, WOOD_DARK);
    // rails (local box depth along f): sides, gate side minus the opening
    for (const y of [0.55, 1.05]) {
      for (const sgn of [-1, 1]) {
        box(0.08, 0.1, D, sgn * W / 2, 0, y, WOOD);
        box((W / 2 - 1.4), 0.1, 0.08, sgn * (1.4 + (W / 2 - 1.4) / 2), D / 2, y, WOOD);
      }
    }
    // back wall: planks up to the lean-to
    box(W, 2.3, 0.14, 0, -D / 2 + 0.05, -0.2, WOOD);
    // lean-to roof over the stalls (sloping down toward the gate)
    box(W + 0.4, 0.1, 3.0, 0, -D / 2 + 1.4, 2.05, ROOF, 0.3);
    // roof posts at the front of the lean-to
    for (const a of [-W / 2 + 0.2, 0, W / 2 - 0.2]) box(0.16, 1.95, 0.16, a, -D / 2 + 2.8, -0.2, WOOD_DARK);
    // water trough and hay rack along the back wall
    box(2.2, 0.45, 0.55, -W / 4, -D / 2 + 0.45, 0, WOOD_DARK);
    box(2.0, 0.08, 0.42, -W / 4, -D / 2 + 0.45, 0.4, WATER);
    box(2.0, 0.55, 0.5, W / 4, -D / 2 + 0.4, 0.55, HAY);
    box(2.2, 0.08, 0.6, W / 4, -D / 2 + 0.4, 0.5, WOOD);
    // ==== LEAD begin: ChatGPT hitching rail + trough outside the gate (?crossart=0 off) ====
    {
      const gx = cx + f.x * (D / 2 + 1.6), gz = cz + f.z * (D / 2 + 1.6);
      const hr = hitchingRailGeometry(gx, heightAt(gx, gz), gz, yaw, artRegion(regionAt(cx, cz)));
      if (hr) parts.push(hr);
    }
    // ==== LEAD end ====
    const g = mergeGeometries(parts.map((p) => { const n = p.index ? p.toNonIndexed() : p.clone(); n.deleteAttribute('uv'); return n; }), false)!;
    for (const p of parts) p.dispose();
    g.computeVertexNormals();
    return g;
  }
}
