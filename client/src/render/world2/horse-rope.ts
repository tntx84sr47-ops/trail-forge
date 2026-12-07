/**
 * WQ3 H5a — the lead rope: a sagging line from the hero's hand to the first led horse's head and from each horse to the
 * next one in the string (shared/world/horse-lead.ts). One line per rope segment, 10 points each, reused every frame;
 * nothing is drawn when nobody leads a horse. Every member's rope is drawn (positions from the replicated state).
 * WQ3 H7: the hitching rails (two posts, a bar, a water trough; built once as rails appear) and a short tie rope from
 * the bar to each tied horse's halter (shared/world/horse-hitch.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameState } from '@shared/index.ts';
import { HITCH, railHorses, rails, railSlot } from '@shared/world/horse-hitch.ts';

const PTS = 10;
const SAG = 0.45;

export class HorseRopes {
  readonly group = new THREE.Group();
  readonly stats = { segments: 0, rails: 0 };
  private railIds = new Set<string>();
  private wood = new THREE.MeshStandardMaterial({ color: 0x6e4a2a, roughness: 0.95 });
  private water = new THREE.MeshStandardMaterial({ color: 0x3f6f86, roughness: 0.2, metalness: 0.1 });

  /** W10: every rail's posts, bar, trough and water in ONE mesh (vertex colours): 1 draw call for all rails. */
  private railParts: THREE.BufferGeometry[] = [];
  private railMesh: THREE.Mesh | null = null;
  private railMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

  /** Two posts, a bar and a trough, the bar across the rail's facing. */
  private buildRail(r: { id: string; x: number; z: number; yaw: number; y?: number }): void {
    const g = new THREE.Group();
    g.position.set(r.x, r.y ?? 0, r.z);
    g.rotation.y = r.yaw;
    const half = (HITCH.slots * HITCH.gapM) / 2 + 0.2;
    const post = new THREE.CylinderGeometry(0.09, 0.11, 1.3, 6);
    for (const sx of [-half, half]) {
      const m = new THREE.Mesh(post, this.wood);
      m.position.set(sx, 0.65, 0);
      g.add(m);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, half * 2 + 0.2, 6), this.wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.15;
    const trough = new THREE.Mesh(new THREE.BoxGeometry(half * 1.6, 0.4, 0.55), this.wood);
    trough.position.set(0, 0.2, 0.45);
    const top = new THREE.Mesh(new THREE.BoxGeometry(half * 1.5, 0.04, 0.42), this.water);
    top.position.set(0, 0.38, 0.45);
    g.add(bar, trough, top);
    g.updateMatrixWorld(true);
    for (const m of g.children as THREE.Mesh[]) {
      const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
      geo.deleteAttribute('uv');
      const c = (m.material as THREE.MeshStandardMaterial).color;
      const n = geo.attributes.position!.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      this.railParts.push(geo);
    }
    g.clear(); // the named group stays as the rail's marker; its parts live in the merged mesh
    g.name = r.id;
    this.group.add(g);
    this.railIds.add(r.id);
    this.stats.rails = this.railIds.size;
    const merged = mergeGeometries(this.railParts, false);
    if (!merged) return;
    if (this.railMesh) {
      this.railMesh.geometry.dispose();
      this.railMesh.geometry = merged;
    } else {
      this.railMesh = new THREE.Mesh(merged, this.railMat);
      this.railMesh.name = 'rails';
      this.group.add(this.railMesh);
    }
  }
  private lines: THREE.Line[] = [];
  private mat = new THREE.LineBasicMaterial({ color: 0xc8a46a });

  private line(i: number): THREE.Line {
    let l = this.lines[i];
    if (!l) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 3), 3));
      l = new THREE.Line(g, this.mat);
      l.frustumCulled = false;
      this.lines.push(l);
      this.group.add(l);
    }
    l.visible = true;
    return l;
  }

  update(state: GameState): void {
    const lead = state.horseLife?.lead;
    let n = 0;
    if (lead) {
      for (const pid in lead) {
        const body = pid === state.activeId ? state.player : state.slices[pid]?.player;
        if (!body) continue;
        const b = body.position;
        // hand height: a bit lower on foot, the rider's hand when mounted
        let ax = b.x, ay = b.y + (body.mounted ? 1.3 : 0.15), az = b.z;
        for (const hid of lead[pid]!) {
          const h = state.horses.find((q) => q.id === hid);
          if (!h) continue;
          const bx = h.x + Math.sin(h.yaw) * 1.1, by = h.y + 1.45, bz = h.z + Math.cos(h.yaw) * 1.1; // the halter
          const arr = (this.line(n++).geometry.getAttribute('position') as THREE.BufferAttribute);
          for (let k = 0; k < PTS; k++) {
            const t = k / (PTS - 1);
            arr.setXYZ(k, ax + (bx - ax) * t, ay + (by - ay) * t - SAG * 4 * t * (1 - t), az + (bz - az) * t);
          }
          arr.needsUpdate = true;
          ax = h.x - Math.sin(h.yaw) * 0.9; // the next horse is tied to this one's saddle
          ay = h.y + 1.2;
          az = h.z - Math.cos(h.yaw) * 0.9;
        }
      }
    }
    for (const r of rails(state)) {
      if (!this.railIds.has(r.id)) this.buildRail(r);
      railHorses(state, r).forEach((h, i) => {
        const slot = railSlot(r, i);
        const f = { x: Math.sin(r.yaw), z: Math.cos(r.yaw) };
        // the bar point right in front of this slot
        const ax = slot.x - f.x * 1.3, ay = (r.y ?? h.y) + 1.15, az = slot.z - f.z * 1.3;
        const bx = h.x + Math.sin(h.yaw) * 1.1, by = h.y + 1.45, bz = h.z + Math.cos(h.yaw) * 1.1;
        const arr = (this.line(n++).geometry.getAttribute('position') as THREE.BufferAttribute);
        for (let k = 0; k < PTS; k++) {
          const t = k / (PTS - 1);
          arr.setXYZ(k, ax + (bx - ax) * t, ay + (by - ay) * t - 0.15 * 4 * t * (1 - t), az + (bz - az) * t);
        }
        arr.needsUpdate = true;
      });
    }
    for (let i = n; i < this.lines.length; i++) this.lines[i]!.visible = false;
    this.stats.segments = n;
  }
}
