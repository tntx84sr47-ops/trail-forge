/**
 * WORLD W73 (S-78e6a68): water drops kicked up round the feet when the hero runs through the shallows
 * (shared/world/splash.ts decides how many). One THREE.Points of POOL drops, no texture, no new draw call while dry
 * (hidden), no sound. Driven by CrocRipples (render/world2/croc-ripple.ts), which already follows the hero in water.
 */
import * as THREE from 'three';
import { splashRate } from '@shared/world/splash.ts';

const POOL = 64;
const LIFE = 0.55;
const G = 9.8;

export class SplashDrops {
  readonly points: THREE.Points;
  readonly stats = { thrown: 0, live: 0, rate: 0, depth: 0, speed: 0 };
  private pos = new Float32Array(POOL * 3);
  private vel = new Float32Array(POOL * 3);
  private age = new Float32Array(POOL).fill(LIFE);
  private next = 0;
  private carry = 0;
  private last: { x: number; z: number } | null = null;
  private seed = 1;

  constructor() {
    const geo = new THREE.BufferGeometry();
    for (let i = 0; i < POOL; i++) this.pos[i * 3 + 1] = -1e4;
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xeaf5f7, size: 0.1, transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.points.visible = false;
  }

  private rnd(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** `surface` = water surface under the hero (NaN when dry); `depth` its depth there. */
  update(p: { position: { x: number; z: number }; velocity?: { x: number; z: number }; swimming?: boolean; mounted?: boolean }, surface: number, depth: number, dt: number): void {
    const { x, z } = p.position;
    // how fast the hero really moves on screen: this frame's step (a teleport reads > SPLASH.maxSpeed: no drops), or the
    // sim's own run velocity when the step is unknown
    const step = this.last && dt > 0 ? Math.hypot(x - this.last.x, z - this.last.z) / dt : 0;
    const speed = Math.max(step, p.velocity ? Math.hypot(p.velocity.x, p.velocity.z) : 0);
    this.last = { x, z };
    const rate = Number.isFinite(surface) ? splashRate(p, depth, speed) : 0;
    this.stats.rate = rate;
    this.stats.depth = depth;
    this.stats.speed = speed;
    this.carry += rate * dt;
    while (this.carry >= 1) {
      this.carry -= 1;
      this.throwDrop(x, surface, z);
    }
    if (rate === 0) this.carry = 0;
    let live = 0;
    for (let i = 0; i < POOL; i++) {
      if (this.age[i]! >= LIFE) continue;
      this.age[i]! += dt;
      const k = i * 3;
      this.vel[k + 1]! -= G * dt;
      this.pos[k]! += this.vel[k]! * dt;
      this.pos[k + 1]! += this.vel[k + 1]! * dt;
      this.pos[k + 2]! += this.vel[k + 2]! * dt;
      if (this.age[i]! >= LIFE) this.pos[k + 1] = -1e4;
      else live++;
    }
    this.stats.live = live;
    this.points.visible = live > 0;
    if (live > 0 || rate > 0) (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  /** W104: a step into a puddle throws n drops at once (the drops fly on in update). */
  burst(x: number, y: number, z: number, n: number): void {
    for (let i = 0; i < n; i++) this.throwDrop(x, y, z);
    this.points.visible = true;
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private throwDrop(x: number, y: number, z: number): void {
    const i = this.next;
    this.next = (this.next + 1) % POOL;
    const a = this.rnd() * Math.PI * 2;
    const r = 0.15 + this.rnd() * 0.15;
    const out = 0.6 + this.rnd() * 0.9;
    const k = i * 3;
    this.pos[k] = x + Math.cos(a) * r;
    this.pos[k + 1] = y + 0.02;
    this.pos[k + 2] = z + Math.sin(a) * r;
    this.vel[k] = Math.cos(a) * out;
    this.vel[k + 1] = 1.4 + this.rnd() * 1.2;
    this.vel[k + 2] = Math.sin(a) * out;
    this.age[i] = 0;
    this.stats.thrown++;
  }
}
