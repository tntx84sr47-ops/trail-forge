/**
 * WORLD W-C3 — cosmetic debris pieces shared by rock bursts and wall chunks: a piece flies on a ballistic arc with
 * spin, bounces on the terrain, rests, then sinks into the ground and is removed. No rigid-body engine: a handful of
 * pieces for a few seconds do not need one (and Jolt is capped per process).
 */
import * as THREE from 'three';
import type { FracturePiece } from './fracture';

const G = 14;

interface Piece {
  m: THREE.Mesh;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  rest: boolean;
  t: number;
  s0: number;
}

export class PieceFx {
  readonly group = new THREE.Group();
  private live: Piece[] = [];
  private readonly life: number;
  private readonly sink: number;
  /** `life`: seconds a piece lies still before sinking; `sink`: seconds to sink away. */
  constructor(life = 4.5, sink = 1.0) {
    this.life = life;
    this.sink = sink;
  }

  /**
   * Throw `pieces` from `origin` (pieces sit at origin + offset·scale, oriented by `quat`). `push` adds a velocity
   * along their outward direction from `centre` (m/s); `lift` is the upward speed (m/s); `away` is an extra shared
   * velocity (e.g. out of a wall).
   */
  spawn(
    pieces: FracturePiece[],
    mats: THREE.Material[],
    origin: THREE.Vector3,
    opts: { scale?: number; quat?: THREE.Quaternion; push?: number; lift?: number; away?: THREE.Vector3 } = {},
  ): number {
    const s = opts.scale ?? 1;
    const q = opts.quat ?? new THREE.Quaternion();
    for (const p of pieces) {
      const off = p.offset.clone().multiplyScalar(s).applyQuaternion(q);
      const m = new THREE.Mesh(p.geometry, mats);
      m.scale.setScalar(s);
      m.quaternion.copy(q);
      m.position.copy(origin).add(off);
      m.castShadow = true;
      const out = off.clone().setY(0);
      if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
      out.normalize();
      const h = Math.abs(Math.sin(p.offset.x * 31 + p.offset.z * 17));
      const k = (opts.push ?? 2) * (0.8 + h * 0.7);
      const v = new THREE.Vector3(out.x * k, (opts.lift ?? 2.5) * (0.7 + Math.abs(Math.cos(p.offset.z * 23)) * 0.6) + off.y * 3, out.z * k);
      if (opts.away) v.add(opts.away);
      const spin = new THREE.Vector3(Math.sin(p.offset.x * 40) * 6, Math.cos(p.offset.y * 40) * 6, Math.sin(p.offset.z * 40) * 6);
      this.group.add(m);
      this.live.push({ m, v, spin, rest: false, t: 0, s0: s });
    }
    return pieces.length;
  }

  update(dt: number, heightAt: (x: number, z: number) => number): void {
    const h = Math.min(dt, 0.05);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.t += h;
      const pos = p.m.position;
      if (!p.rest) {
        p.v.y -= G * h;
        pos.addScaledVector(p.v, h);
        p.m.rotation.x += p.spin.x * h;
        p.m.rotation.y += p.spin.y * h;
        p.m.rotation.z += p.spin.z * h;
        const ground = heightAt(pos.x, pos.z) + 0.05;
        if (pos.y <= ground) {
          pos.y = ground;
          if (p.v.y < -1.2) {
            p.v.y = -p.v.y * 0.3;
            p.v.x *= 0.55;
            p.v.z *= 0.55;
            p.spin.multiplyScalar(0.5);
          } else {
            p.rest = true;
            p.t = 0;
          }
        }
        if (p.t > 3) {
          p.rest = true;
          p.t = 0;
        }
        continue;
      }
      if (p.t > this.life) {
        const k = (p.t - this.life) / this.sink;
        pos.y -= h * 0.35;
        p.m.scale.setScalar(p.s0 * Math.max(0.01, 1 - k));
        if (k >= 1) {
          this.group.remove(p.m);
          this.live.splice(i, 1);
        }
      }
    }
  }

  get active(): number {
    return this.live.length;
  }
}
