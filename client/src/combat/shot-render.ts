/**
 * C-B2a — draws shots in flight and shafts stuck in trees / the ground (C-B2c: and in creatures, Hardcore only) (model: shot-model.ts). Instanced meshes, ≤ 4
 * draw calls; owned by MobRender (no main.ts lines).
 */
import * as THREE from 'three';
import type { GameEvent, GameState } from '../../../shared/types.ts';
import { ShotModel, SHAFT, shotStats, type Creature, type ShotKind } from './shot-model';
import { gentle } from '../../../shared/combat/rules.ts';

const MAX = 48;
const WOOD = new THREE.Color(0x8a6a3a);
const TUFT = new THREE.Color(0xeee4cf);
const FEATHER = new THREE.Color(0xb8452e);

export class ShotRender {
  readonly model = new ShotModel();
  private readonly shafts: THREE.InstancedMesh;
  private readonly tufts: THREE.InstancedMesh;
  private readonly stones: THREE.InstancedMesh;
  private readonly nets: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly heightAt: (x: number, z: number) => number;

  constructor(parent: THREE.Object3D, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    // a little thicker than real (a 1.5 cm shaft at 6 m is ~2 px on a phone): readable, still thin
    // unit shaft along +Z from 0 (nose) back to -1 (tail); scaled per kind
    const shaft = new THREE.CylinderGeometry(0.016, 0.016, 1, 5);
    shaft.rotateX(Math.PI / 2);
    shaft.translate(0, 0, -0.5);
    this.shafts = new THREE.InstancedMesh(shaft, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX);
    const tuft = new THREE.ConeGeometry(0.05, 0.11, 6);
    tuft.rotateX(-Math.PI / 2);
    this.tufts = new THREE.InstancedMesh(tuft, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX);
    this.stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshLambertMaterial({ color: 0x8a8a85 }), 16);
    const net = new THREE.CircleGeometry(0.45, 8);
    this.nets = new THREE.InstancedMesh(net, new THREE.MeshBasicMaterial({ color: 0xd8c89a, wireframe: true, side: THREE.DoubleSide }), 8);
    for (const m of [this.shafts, this.tufts, this.stones, this.nets]) {
      m.count = 0;
      m.frustumCulled = false;
      m.name = 'b1-shots';
      parent.add(m);
    }
  }

  handle(ev: GameEvent): void {
    if (ev.type === 'fx' && ev.name === 'stick') this.model.stickAt(ev.x, ev.y, ev.z);
  }

  /**
   * `drawn(uid)`: where a creature is drawn now (MobRender's smoothed view), so a shaft stuck in it (C-B2c, Hardcore)
   * sits on the body you see; creatures it does not draw fall back to their rules position.
   */
  update(state: GameState, dt: number, drawn: (uid: string) => { x: number; y: number; z: number; yaw: number } | null = () => null): void {
    const mobs = state.combat?.mobs ?? [];
    const bosses = state.combat?.bosses ?? [];
    const pose = (uid: string, x: number, y: number, z: number, yaw: number, r: number, h: number): Creature => {
      const d = drawn(uid);
      return d ? { uid, x: d.x, y: d.y, z: d.z, yaw: d.yaw, r, h } : { uid, x, y, z, yaw, r, h };
    };
    // the nearest creature within reach of the spot a shot vanished at (mob 1.8 m, boss 4 m, animal 1.8 m)
    const near = (x: number, z: number): Creature | null => {
      let best: Creature | null = null;
      let bd = Infinity;
      for (const m of mobs) {
        const d = Math.hypot(m.x - x, m.z - z);
        if (d < 1.8 && d < bd) (bd = d), (best = pose(m.uid, m.x, m.y, m.z, m.yaw, 0.45, 1.2));
      }
      for (const b of bosses) {
        const d = Math.hypot(b.x - x, b.z - z) - 2.2;
        if (d < 1.8 && d < bd) (bd = d), (best = pose(b.uid, b.x, b.y, b.z, b.yaw, 1.4, 2.6));
      }
      for (const a of state.animals) {
        if (a.dead) continue;
        const d = Math.hypot(a.x - x, a.z - z);
        if (d < 1.8 && d < bd) (bd = d), (best = pose(a.id, a.x, a.y, a.z, a.yaw, 0.5, 1.3));
      }
      return best;
    };
    const bodyAt = (uid: string): Creature | null => {
      const m = mobs.find((q) => q.uid === uid);
      if (m) return m.mode === 'dissolve' ? null : pose(uid, m.x, m.y, m.z, m.yaw, 0.45, 1.2);
      const b = bosses.find((q) => q.uid === uid);
      if (b) return pose(uid, b.x, b.y, b.z, b.yaw, 1.4, 2.6);
      const a = state.animals.find((q) => q.id === uid && !q.dead);
      return a ? pose(uid, a.x, a.y, a.z, a.yaw, 0.5, 1.3) : null;
    };
    // C-B2c: shafts stick in bodies only in Hardcore (adults); Family / Classic creatures walk off clean
    this.model.watchBosses(bosses); // S-ee7c519: a new phase shakes the shafts off
    this.model.update(state.projectiles ?? [], dt, this.heightAt, near, state.wind ?? 0, !gentle(state), bodyAt);
    let ns = 0;
    let nst = 0;
    let nn = 0;
    const o = this.o;
    // a fading stuck shaft shrinks away (alpha 1 → 0) instead of going transparent (no sorting, no extra draw call)
    const shaft = (kind: ShotKind, x: number, y: number, z: number, yaw: number, pitch: number, alpha: number) => {
      if (ns >= MAX || alpha <= 0) return;
      const len = SHAFT[kind] * alpha;
      o.position.set(x, y, z);
      o.rotation.set(-pitch, yaw, 0, 'YXZ');
      o.scale.set(kind === 'arrow' ? 0.9 : 1, kind === 'arrow' ? 0.9 : 1, len);
      o.updateMatrix();
      this.shafts.setMatrixAt(ns, o.matrix);
      this.shafts.setColorAt(ns, WOOD);
      // the tuft / fletching sits at the tail
      o.translateZ(-len);
      o.scale.set((kind === 'dart' ? 1 : 0.7) * alpha, (kind === 'dart' ? 1 : 0.7) * alpha, alpha);
      o.updateMatrix();
      this.tufts.setMatrixAt(ns, o.matrix);
      this.tufts.setColorAt(ns, kind === 'dart' ? TUFT : FEATHER);
      ns++;
    };
    for (const p of this.model.flying) {
      if (p.kind === 'stone') {
        if (nst >= 16) continue;
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(p.t * 9, p.t * 7, 0);
        o.scale.setScalar(1);
        o.updateMatrix();
        this.stones.setMatrixAt(nst++, o.matrix);
      } else if (p.kind === 'net') {
        if (nn >= 8) continue;
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(-p.pitch - Math.PI / 2, p.yaw, p.t * 6, 'YXZ'); // flat to the flight, spinning open
        o.scale.setScalar(Math.min(1, 0.4 + p.t * 2));
        o.updateMatrix();
        this.nets.setMatrixAt(nn++, o.matrix);
      } else shaft(p.kind, p.x, p.y, p.z, p.yaw, p.pitch, 1);
    }
    for (const s of this.model.stuck) shaft(s.kind, s.x, s.y, s.z, s.yaw, s.pitch, ShotModel.fade(s));
    this.shafts.count = this.tufts.count = ns;
    shotStats.drawn = ns;
    this.stones.count = nst;
    this.nets.count = nn;
    for (const m of [this.shafts, this.tufts, this.stones, this.nets]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const m of [this.shafts, this.tufts, this.stones, this.nets]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
