/**
 * BEAST-BREATH client side: per creature, a breath puff at the muzzle in the cold (rhythm by effort) and a wet coat
 * after wading (one shake on the bank, then drips). Bursts go through kickFx (the shared particle pool). Used by
 * mob-render and boss-render; the live snowline uniform gives the line and the frost.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { BREATH, WET, WetCoat, breathEvery, breathPuff, breathes, coldness } from '@shared/combat/beast-breath.ts';
import { KickBudget } from '@shared/combat/surface-kick.ts';
import { kickFx } from './kick-fx';
import { snowUniform } from '../render/snowline.ts';

export const breathStats = {
  puffs: 0,
  shakes: 0,
  drips: 0,
  dropped: 0,
  /** the coldness at the last creature looked at */
  cold: 0,
  last: '',
  /** QA: how the last puff found the muzzle ('mouth' socket of the model, or the 'table' fallback) */
  from: '',
};

const mouthAt = new THREE.Vector3();

const EFFORT_MODES = new Set(['attack', 'charge', 'telegraph', 'flee', 'approach']);

export class BreathFx {
  private readonly next = new Map<string, number>();
  private readonly coats = new Map<string, WetCoat>();
  private readonly budget = new KickBudget(BREATH.perS);
  private readonly seen = new Set<string>();

  frame(dt: number): void {
    this.budget.tick(dt);
    this.seen.clear();
  }

  /**
   * One creature this frame. `muzzle` null = no breath (fliers, wisps). `size` scales the puff (1 = a wolf-sized body).
   * `speed` m/s; `mode` its combat mode; `cam` the camera position.
   */
  step(state: GameState, uid: string, x: number, z: number, yaw: number, muzzle: { up: number; fwd: number } | null, size: number, speed: number, mode: string, dt: number, cam: { x: number; z: number }, mouth?: THREE.Object3D): void {
    if (!kickFx.on) return;
    this.seen.add(uid);
    const gy = kickFx.height(x, z);
    const near = Math.hypot(x - cam.x, z - cam.z) < BREATH.range;
    // wet coat
    let coat = this.coats.get(uid);
    if (!coat) this.coats.set(uid, (coat = new WetCoat()));
    const wl = kickFx.water();
    const w = coat.step(gy < wl - WET.wadeM, dt);
    const body = Math.max(0.3, (muzzle?.up ?? 0.5) * 0.75);
    if (near && w.shake) {
      kickFx.emit('water', x, Math.max(gy, wl) + body, z, Math.round(10 * Math.min(2, size)), Math.min(2, 0.9 * size));
      breathStats.shakes++;
      breathStats.last = `shake:${uid}`;
    }
    if (near && w.drip) {
      kickFx.emit('water', x, gy + body * 0.6, z, 2, 0.45);
      breathStats.drips++;
    }
    // breath
    if (!muzzle || mode === 'calmed' || mode === 'defeated' || mode === 'dissolve') return;
    const u = snowUniform.value;
    const cold = coldness(u.x - gy, u.y, state.weather);
    breathStats.cold = cold;
    if (!breathes(cold)) {
      this.next.delete(uid);
      return;
    }
    const effort = Math.max(Math.min(1, speed / 5), EFFORT_MODES.has(mode) ? 0.6 : 0);
    let t = this.next.get(uid);
    if (t === undefined) t = Math.random() * breathEvery(effort); // creatures do not breathe in step
    t -= dt;
    if (t > 0) {
      this.next.set(uid, t);
      return;
    }
    this.next.set(uid, breathEvery(effort) * (0.85 + Math.random() * 0.3));
    if (!near) return;
    if (!this.budget.take()) {
      breathStats.dropped++;
      return;
    }
    const p = breathPuff(cold, size);
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    if (mouth) {
      // the model's own mouth socket (last frame's pose), pushed a hand's width out in front of the lips
      mouth.getWorldPosition(mouthAt);
      kickFx.emit('breath', mouthAt.x + sn * 0.12 * size, mouthAt.y, mouthAt.z + cs * 0.12 * size, p.n, p.scale);
      breathStats.from = 'mouth';
    } else {
      kickFx.emit('breath', x + sn * muzzle.fwd, gy + muzzle.up, z + cs * muzzle.fwd, p.n, p.scale);
      breathStats.from = 'table';
    }
    breathStats.puffs++;
    breathStats.last = `breath:${uid}`;
  }

  /** After the frame's creatures: forget the ones gone (call with the same instance's frame order). */
  sweep(): void {
    for (const k of this.coats.keys()) if (!this.seen.has(k)) this.coats.delete(k);
    for (const k of this.next.keys()) if (!this.seen.has(k)) this.next.delete(k);
  }
}
