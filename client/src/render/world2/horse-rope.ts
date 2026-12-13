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

/** Optional L/R hand world points for mounted rein segments (H16 contact). */
export type ReinHands = {
  l: { x: number; y: number; z: number };
  r: { x: number; y: number; z: number };
};

/** H16 held-rein max length — short grip read (was end-on paddles below ~0.22). */
export const REIN_CLAMP_M = 0.40;
export const REIN_WITHERS_Y = 1.78;
export const REIN_WITHERS_FWD = 0.41;
/** Rein tube radius — readability in H16 frames (was 0.045). */
export const REIN_RADIUS = 0.07;
/** Leather rein color — darker for tan-horse contrast in H16 frames. */
export const REIN_COLOR = 0x5c3a1e;
/** Rein tube sag metres — visual arc only (not a contact clamp lock). */
export const REIN_TUBE_SAG = 0.16;
/** Short held-rein tube subdivisions — 3 reads as leather over ~0.28m (8 was bead-like). */
export const REIN_TUBE_SEGS = 3;


export class HorseRopes {
  readonly group = new THREE.Group();
  readonly stats = { segments: 0, rails: 0, reins: 0 };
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
  /** H16: mounted reins as thin dark cylinders (LineBasic is 1px and vanishes in review frames). */
  private reinMat = new THREE.MeshBasicMaterial({ color: REIN_COLOR, depthTest: false, depthWrite: false, toneMapped: false });
  private reinSegGeo = new THREE.CylinderGeometry(REIN_RADIUS, REIN_RADIUS, 1, 8);
  private reinMeshes: THREE.Mesh[] = [];
  private reinSegCount = 0;
  private readonly _reinUp = new THREE.Vector3(0, 1, 0);
  private readonly _reinDir = new THREE.Vector3();
  private readonly _reinMid = new THREE.Vector3();
  private readonly _reinQuat = new THREE.Quaternion();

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

  private reinSeg(i: number): THREE.Mesh {
    let m = this.reinMeshes[i];
    if (!m) {
      m = new THREE.Mesh(this.reinSegGeo, this.reinMat);
      m.frustumCulled = false;
      m.renderOrder = 20; // draw above horse neck so H16 frames can read the rein
      this.reinMeshes.push(m);
      this.group.add(m);
    }
    m.visible = true;
    return m;
  }

  /** Sagging polyline from (ax,ay,az) → (bx,by,bz). */
  private drawSag(i: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag = SAG): void {
    const arr = this.line(i).geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < PTS; k++) {
      const t = k / (PTS - 1);
      arr.setXYZ(k, ax + (bx - ax) * t, ay + (by - ay) * t - sag * 4 * t * (1 - t), az + (bz - az) * t);
    }
    arr.needsUpdate = true;
  }

  /** Visible sagging rein: short cylinders along the same sag curve as lead ropes. */
  private drawReinTube(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag = 0.1): void {
    const segs = REIN_TUBE_SEGS;
    let px = ax, py = ay, pz = az;
    for (let k = 1; k <= segs; k++) {
      const t = k / segs;
      const qx = ax + (bx - ax) * t;
      const qy = ay + (by - ay) * t - sag * 4 * t * (1 - t);
      const qz = az + (bz - az) * t;
      this._reinDir.set(qx - px, qy - py, qz - pz);
      const len = this._reinDir.length();
      if (len > 1e-4) {
        const mesh = this.reinSeg(this.reinSegCount++);
        this._reinMid.set((px + qx) * 0.5, (py + qy) * 0.5, (pz + qz) * 0.5);
        mesh.position.copy(this._reinMid);
        this._reinQuat.setFromUnitVectors(this._reinUp, this._reinDir.normalize());
        mesh.quaternion.copy(this._reinQuat);
        mesh.scale.set(1, len, 1);
      }
      px = qx; py = qy; pz = qz;
    }
  }

  update(state: GameState, reinHands?: ReinHands | null): void {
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
          this.drawSag(n++, ax, ay, az, bx, by, bz);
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
        this.drawSag(n++, ax, ay, az, bx, by, bz, 0.15);
      });
    }
    // H16: mounted reins — L/R hands → horse bit (riding contact; lead ropes stay for on-foot strings)
    this.stats.reins = 0;
    this.reinSegCount = 0;
    if (state.player.mounted) {
      const h = state.horses.find((q) => q.mounted) ?? state.horses.find((q) => q.tamed && q.summoned !== false);
      if (h) {
        const yaw = state.player.yaw;
        const rx = Math.cos(yaw), rz = -Math.sin(yaw); // right vector on XZ
        const hy = Math.sin(h.yaw), hz = Math.cos(h.yaw);
        // Withers target — fwd 0.41 / y 1.78 after riderLift 1.90; tubes clamp 0.40
        const witX = h.x + hy * REIN_WITHERS_FWD;
        const witY = h.y + REIN_WITHERS_Y;
        const witZ = h.z + hz * REIN_WITHERS_FWD;
        let left = reinHands?.l;
        let right = reinHands?.r;
        if (!left || !right) {
          const p = state.player.position;
          const fx = Math.sin(yaw), fz = Math.cos(yaw);
          // Seated hand height (~chest), not soles — fallback only when MH bones missing
          const handY = p.y + 1.05;
          left = { x: p.x + fx * 0.25 - rx * 0.18, y: handY, z: p.z + fz * 0.25 - rz * 0.18 };
          right = { x: p.x + fx * 0.25 + rx * 0.18, y: handY, z: p.z + fz * 0.25 + rz * 0.18 };
        }
        const toward = (hand: { x: number; y: number; z: number }, side: number) => {
          const tx = witX + rx * side * 0.08;
          const ty = witY;
          const tz = witZ + rz * side * 0.08;
          const dx = tx - hand.x, dy = ty - hand.y, dz = tz - hand.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          const maxLen = REIN_CLAMP_M; // short held rein — never a long float to the muzzle
          const s = Math.min(1, maxLen / len);
          return { x: hand.x + dx * s, y: hand.y + dy * s, z: hand.z + dz * s };
        };
        const lEnd = toward(left, -1);
        const rEnd = toward(right, 1);
        // H16: REIN_TUBE_SAG — clearer leather arc; clamp/radius/color locks untouched
        this.drawReinTube(left.x, left.y, left.z, lEnd.x, lEnd.y, lEnd.z, REIN_TUBE_SAG);
        this.drawReinTube(right.x, right.y, right.z, rEnd.x, rEnd.y, rEnd.z, REIN_TUBE_SAG);
        this.stats.reins = 2;
        n += 2; // count toward segments so QA receipts stay comparable
      }
    }
    for (let i = this.reinSegCount; i < this.reinMeshes.length; i++) this.reinMeshes[i]!.visible = false;
    for (let i = n - this.stats.reins; i < this.lines.length; i++) this.lines[i]!.visible = false;
    this.stats.segments = n;
  }
}
