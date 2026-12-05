/**
 * B1 stage 2b — draws boss stations (glow-mushrooms, braziers, mirrors, shells, lost lights, moon pools…) from
 * `MECHANICS[id].stations(boss)`. View only, state-driven (works the same for the host and for a guest replica).
 * Two instanced meshes for every station of every boss: 2 draw calls in total.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { MECHANICS } from '../../../shared/combat/bosses.ts';
import type { Station } from '../../../shared/combat/boss-kit.ts';
import { dungeonStations } from '../../../shared/combat/dungeons.ts';

const MAX = 24;
/** Off / on colours per station kind (soft, readable at night; Family palette, no red). */
const COLORS: Record<string, [number, number]> = {
  glow_mushroom: [0x66517a, 0xffd27d],
  brazier: [0x5a4a3a, 0xffb347],
  mirror: [0x7a8a99, 0xf4f8ff],
  shell: [0xb59a7a, 0xfff0d0],
  lost_light: [0x8fb8d8, 0xfff2b0],
  moon_pool: [0x40507a, 0xcfe0ff],
  moon_stone: [0x5d6670, 0xcfe0ff],
  net_mark: [0x6b5a44, 0xd8c08a],
  // B1 K4 dungeon stations
  door: [0x6a5a48, 0xffe0a0],
  moon_plate: [0x4a5878, 0xcfe0ff],
  root_light: [0x4f6a3a, 0xd8ff9a],
  lever: [0x6e5a40, 0xffc870],
  captive: [0x8a7a6a, 0xfff0d0],
  reed_mark: [0x5a6a44, 0xe8f0a0],
  bell: [0x7a6a3a, 0xffe08a],
  river_light: [0x3f6a7a, 0xb8f0ff],
};
const DEFAULT: [number, number] = [0x777777, 0xffe4a0];

export class BossStations {
  readonly body: THREE.InstancedMesh;
  readonly ring: THREE.InstancedMesh;
  private readonly tmp = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly col2 = new THREE.Color();
  private readonly meshes: THREE.InstancedMesh[];
  /** Audit B: the station list is one array refilled every frame. */
  private readonly list: Station[] = [];
  private readonly heightAt: (x: number, z: number) => number;
  private t = 0;
  /** Stations drawn last frame (tests / e2e). */
  shown: Station[] = [];

  constructor(parent: THREE.Object3D, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    // Body: a small rounded cap on a stem (mushroom / lantern / stone), one merged geometry.
    const cap = new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6);
    cap.translate(0, 0.62, 0);
    const stem = new THREE.CylinderGeometry(0.1, 0.15, 0.62, 6);
    stem.translate(0, 0.31, 0);
    const body = mergeTwo(cap, stem);
    this.body = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x332244, emissiveIntensity: 0.6, roughness: 0.7 }), MAX);
    const ringGeo = new THREE.RingGeometry(1.55, 1.8, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }), MAX);
    for (const m of [this.body, this.ring]) {
      m.count = 0;
      m.frustumCulled = false;
      m.name = m === this.body ? 'b1-stations' : 'b1-station-rings';
      parent.add(m);
    }
    this.meshes = [this.body, this.ring];
  }

  update(state: GameState, dt: number): void {
    this.t += dt;
    const list = this.list;
    list.length = 0;
    for (const b of state.combat?.bosses ?? []) {
      if (b.mode === 'calmed' || b.mode === 'defeated') continue;
      const fn = MECHANICS[b.id]?.stations;
      if (fn) for (const s of fn(b)) if (list.length < MAX) list.push(s);
    }
    // B1 K4: dungeon doors near the player and the current room's signs / captives (same 2 instanced meshes).
    for (const s of dungeonStations(state, state.player.position, MAX - list.length)) list.push(s);
    this.shown = list;
    for (let i = 0; i < list.length; i++) {
      const s = list[i]!;
      const y = this.heightAt(s.x, s.z);
      const [off, on] = COLORS[s.kind] ?? DEFAULT;
      // Body: grows a little and glows once lit; a soft bob while charging.
      const bob = s.on ? 0 : Math.sin(this.t * 6 + i) * 0.04 * s.q;
      this.tmp.position.set(s.x, y + bob, s.z);
      this.tmp.rotation.set(0, 0, 0);
      this.tmp.scale.setScalar(s.on ? 1.25 : 0.9 + s.q * 0.3);
      this.tmp.updateMatrix();
      this.body.setMatrixAt(i, this.tmp.matrix);
      this.body.setColorAt(i, this.col.setHex(s.on ? on : off).lerp(this.col2.setHex(on), s.on ? 0 : s.q * 0.6));
      // Ring: the press radius; fills in as the charge grows, pulses when lit.
      this.tmp.position.set(s.x, y + 0.05, s.z);
      this.tmp.scale.setScalar(s.on ? 1 + Math.sin(this.t * 3 + i) * 0.04 : 0.35 + s.q * 0.65);
      this.tmp.updateMatrix();
      this.ring.setMatrixAt(i, this.tmp.matrix);
      this.ring.setColorAt(i, this.col.setHex(s.on ? on : 0xb5a2d1));
    }
    for (const m of this.meshes) {
      m.count = list.length;
      m.visible = list.length > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const m of [this.body, this.ring]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
  }
}

/** Minimal merge of two non-indexed-compatible geometries (position + normal), without importing examples/. */
function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const parts = [a.toNonIndexed(), b.toNonIndexed()];
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g of parts) {
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    g.dispose();
  }
  a.dispose();
  b.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
