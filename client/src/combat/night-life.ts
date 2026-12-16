/**
 * NIGHT-LIFE (COMBAT, claude5) — moths round the lights, frogs' eyes at the water's edge that dive with a splash when you
 * come close, and no spider sparkles in camp / village light (model: shared/combat/night-life-model.ts). Draws through
 * the eyeshine Points (no draw call of its own). mob-render calls `frame` once per frame, before eyeshineLayer.flush().
 */
import type * as THREE from 'three';
import type { GameState } from '@shared/types';
import { lightSources } from '@shared/combat/mobs.ts';
import { darkness } from '@shared/combat/eyeshine-model.ts';
import { FROG, MOTH, frogShine, frogSpots, moths, quietAt, type FrogSpot, type LightSpot, type Moth } from '@shared/combat/night-life-model.ts';
import { eyeshineLayer } from './eyeshine';
import { kickFx } from './kick-fx';
import { duskBats } from './dusk-bats'; // DUSK-BATS
import { BAT, type Haunt } from '@shared/combat/dusk-bats-model.ts';

/** QA (`__tfB1.nightLife`): moths and frog eyes drawn last frame, dives so far, lights, frog places near. */
export const nightLifeStats = { moths: 0, frogs: 0, dives: 0, lights: 0, spots: 0, near: [] as number[][] };

const rgb = (c: number, k: number): [number, number, number] => [(((c >> 16) & 255) / 255) * k, (((c >> 8) & 255) / 255) * k, ((c & 255) / 255) * k];

class NightLife {
  private lights: LightSpot[] = [];
  private lightT = 0;
  private spots: FrogSpot[] = [];
  private spotsAt = { x: 1e9, z: 1e9, w: -1e9 };
  private readonly gone = new Map<number, number>();
  private readonly flock: Moth[] = [];
  private readonly camAt = { x: 0, y: 0, z: 0 };
  private readonly quiet = (x: number, z: number): boolean => quietAt(this.lights, x, z);
  private readonly haunts: (Haunt & { d: number })[] = [];

  frame(state: GameState, cam: THREE.Camera, dt: number, heightAt: (x: number, z: number) => number): void {
    const now = performance.now() / 1000;
    const dark = darkness(state.timeOfDay ?? 0.5);
    const rain = state.weather === 'rain' || state.weather === 'storm';
    this.lightT -= dt;
    if (this.lightT <= 0) {
      this.lightT = 0.5;
      this.lights = lightSources(state).map((l) => ({ x: l.x, z: l.z, r: l.r, hand: l.k !== undefined }));
    } else if (dark > 0.3 && this.lights.some((l) => l.hand)) {
      // hand lanterns walk with their players: refresh their places every frame (same order as lightSources)
      let i = 0;
      const hands = this.lights.filter((l) => l.hand);
      if (hands.length) for (const l of lightSources(state)) if (l.k !== undefined && hands[i]) { hands[i].x = l.x; hands[i].z = l.z; i++; }
    }
    eyeshineLayer.clearExtra(this.quiet);
    const p = state.player.position;
    const c = cam.position;
    this.camAt.x = c.x;
    this.camAt.y = c.y;
    this.camAt.z = c.z;
    // moths
    let nm = 0;
    if (dark > 0.3 && !rain) {
      moths(this.lights, dark, rain, now, this.flock);
      const [r, g, b] = rgb(MOTH.c, 1);
      for (let i = 0; i < this.flock.length; i++) {
        const m = this.flock[i];
        if (Math.hypot(m.x - c.x, m.z - c.z) > 40) continue;
        const L = this.lights.find((l) => Math.hypot(m.x - l.x, m.z - l.z) < 2) ?? null;
        const gy = heightAt(L ? L.x : m.x, L ? L.z : m.z);
        const k = m.a * 0.8;
        eyeshineLayer.extra(m.x, gy + m.h, m.z, r * k, g * k, b * k, MOTH.size);
        nm++;
      }
    }
    // frogs: places refresh as the hero moves; a frog dives when anyone comes close and comes back much later
    const wl = kickFx.water();
    if (Math.hypot(p.x - this.spotsAt.x, p.z - this.spotsAt.z) > 2 || Math.abs(wl - this.spotsAt.w) > 0.05) {
      this.spots = frogSpots(p.x, p.z, wl, heightAt);
      this.spotsAt.x = p.x;
      this.spotsAt.z = p.z;
      this.spotsAt.w = wl;
    }
    let nf = 0;
    nightLifeStats.near.length = 0;
    const [fr, fg, fb] = rgb(FROG.c, 1);
    for (const f of this.spots) {
      const back = this.gone.get(f.key);
      if (back !== undefined) {
        if (now < back) continue;
        this.gone.delete(f.key);
      }
      if (Math.hypot(f.x - p.x, f.z - p.z) < FROG.dive) {
        this.gone.set(f.key, now + FROG.back);
        if (kickFx.on) kickFx.emit('water', f.x, wl + 0.03, f.z, 5, 0.5); // plop
        nightLifeStats.dives++;
        continue;
      }
      if (nightLifeStats.near.length < 4) nightLifeStats.near.push([Math.round(f.x * 10) / 10, Math.round(f.z * 10) / 10]);
      const dx = c.x - f.x;
      const dz = c.z - f.z;
      const d = Math.hypot(dx, c.y - wl, dz);
      const a = frogShine(d, dark);
      if (a <= 0.02) continue;
      const y = Math.max(heightAt(f.x, f.z), wl) + 0.05;
      const l = Math.hypot(dx, dz) || 1;
      const gx = (-dz / l) * FROG.gap;
      const gz = (dx / l) * FROG.gap;
      for (const sd of [-1, 1]) eyeshineLayer.extra(f.x + gx * sd, y, f.z + gz * sd, fr * a, fg * a, fb * a, FROG.size);
      nf++;
    }
    for (const [k, t] of this.gone) if (now > t + 60) this.gone.delete(k);
    // DUSK-BATS: they hunt over the water (the shore places) and round the lights (the moths), nearest first
    const H = this.haunts;
    H.length = 0;
    if (dark > 0.05) {
      for (const l of this.lights) {
        const d = Math.hypot(l.x - p.x, l.z - p.z);
        if (d < BAT.reach) H.push({ x: l.x, z: l.z, y: heightAt(l.x, l.z), water: false, d });
      }
      for (const f of this.spots) if (!H.some((h) => h.water && Math.hypot(h.x - f.x, h.z - f.z) < 10)) H.push({ x: f.x, z: f.z, y: wl, water: true, d: Math.hypot(f.x - p.x, f.z - p.z) });
      H.sort((a, b) => a.d - b.d);
    }
    duskBats.frame(state.timeOfDay ?? 0.5, rain, H);
    nightLifeStats.moths = nm;
    nightLifeStats.frogs = nf;
    nightLifeStats.lights = this.lights.length;
    nightLifeStats.spots = this.spots.length;
  }
}

export const nightLife = new NightLife();
