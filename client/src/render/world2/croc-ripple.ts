/**
 * A ripple ring on the water where a crocodile slips in (owner request via LEAD, 2026-12-06). Watches the animals for a
 * croc / alligator whose clip turns to 'swim' and grows a fading ring there for 1.6 s. At most 6 rings, one shared
 * geometry; no new sound.
 * W66 (S-e40530f, S-1c18232): the same rings where the hero starts swimming (a bigger ring) and where a log starts to
 * float (shared/world/water-entry.ts); in world v2 every ring sits on the local water surface (river or lake).
 * W71 (S-b59c3af): a wake round the hero's legs while wading a v2 river — an oval stretched downstream along the current
 * (shared/world/wade-wake.ts), plus a small ring shed every 0.6 s that drifts away with the water. No new sound.
 * W73 (S-78e6a68): drops kicked up round the feet when the hero runs through the shallows (./splash-drops.ts).
 */
import * as THREE from 'three';
import type { AnimalState, GameState } from '@shared/index.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import { RIVER_CURRENT, waterAt } from '@shared/world/water.ts';
import { WaterEntryWatch } from '@shared/world/water-entry.ts';
import { wadeWake } from '@shared/world/wade-wake.ts';
import { SplashDrops } from './splash-drops';

const LIFE = 1.6;
const MAX = 14;
/** W71: a small ring leaves the legs this often while wading (s). */
const SHED_EVERY = 0.6;

export class CrocRipples {
  readonly group = new THREE.Group();
  /** W73: running-through-the-shallows drops (declared before stats: stats.splash points at its counters). */
  readonly splash = new SplashDrops();
  readonly stats = { splash: this.splash.stats, rings: 0, waterY: NaN, swim: 0, log: 0, lastY: NaN, wake: false, shed: 0, wakeX: NaN, wakeZ: NaN, wakeUx: NaN, wakeUz: NaN };
  private entries = new WaterEntryWatch();
  private ctx: { key: string; c: HeightContext } | null = null;
  private last = new Map<string, string>();
  private live: { m: THREE.Mesh; t: number; size: number; vx: number; vz: number }[] = [];
  private geo = new THREE.RingGeometry(0.82, 1, 40);
  /** W71: the wake oval round the legs — a group turned to the current with the ring inside it. */
  private wake = new THREE.Group();
  private wakeRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), new THREE.MeshBasicMaterial({ color: 0xe8f2f4, transparent: true, opacity: 0.4, depthWrite: false }));
  private wakeT = 0;
  private shedT = 0;

  constructor() {
    this.wakeRing.rotation.x = -Math.PI / 2;
    this.wakeRing.renderOrder = 3;
    this.wake.add(this.wakeRing);
    this.wake.visible = false;
    this.group.add(this.wake);
    this.group.add(this.splash.points);
  }

  private hctx(st: GameState): HeightContext {
    const key = `${st.seed}|${st.mapId}`;
    if (this.ctx?.key !== key) this.ctx = { key, c: createHeightContext(st.seed, st.mapId, 2) };
    return this.ctx.c;
  }

  /** W66: the water surface at (x, z) — the river's own in world v2, else the lake level. */
  private surfaceAt(st: GameState | undefined, x: number, z: number, waterY: number): number {
    if (!st || st.worldV !== 2) return waterY;
    const h = waterAt(this.hctx(st), x, z, 1.3);
    return h.kind === 'dry' ? waterY : h.surface;
  }

  update(animals: AnimalState[], waterY: number, dt: number, st?: GameState): void {
    this.stats.waterY = waterY;
    for (const a of animals) {
      if (a.kind !== 'crocodile' && a.kind !== 'alligator') continue;
      const prev = this.last.get(a.id);
      if (prev !== undefined && prev !== 'swim' && a.anim === 'swim') this.spawn(a.x, this.surfaceAt(st, a.x, a.z, waterY) + 0.03, a.z);
      this.last.set(a.id, a.anim);
    }
    if (st) {
      for (const e of this.entries.update(st.player, st.logs)) {
        const y = this.surfaceAt(st, e.x, e.z, waterY) + 0.03;
        this.spawn(e.x, y, e.z, e.kind === 'swim' ? 1.5 : 1.2);
        this.stats[e.kind]++;
        this.stats.lastY = y;
      }
    }
    this.updateWake(st, dt);
    if (st?.player) {
      // W73: the local water under the hero (world v2: a river or the lake rim)
      const p = st.player;
      let surface = NaN;
      let depth = 0;
      if (st.worldV === 2) {
        const h = waterAt(this.hctx(st), p.position.x, p.position.z, 1.3);
        if (h.kind !== 'dry') {
          surface = h.surface;
          depth = h.depth;
        }
      }
      this.splash.update(p, surface, depth, dt);
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const r = this.live[i]!;
      r.t += dt;
      const k = r.t / LIFE;
      if (k >= 1) {
        this.group.remove(r.m);
        (r.m.material as THREE.Material).dispose();
        this.live.splice(i, 1);
        continue;
      }
      r.m.position.x += r.vx * dt;
      r.m.position.z += r.vz * dt;
      const s = (0.6 + k * 3.2) * r.size;
      r.m.scale.set(s, s, s);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    }
  }

  /** W71 (S-b59c3af): the wake round a wading hero's legs, trailing downstream. */
  private updateWake(st: GameState | undefined, dt: number): void {
    const p = st?.player;
    const wk = st && p && st.worldV === 2 ? wadeWake(this.hctx(st), p) : null;
    this.wake.visible = !!wk;
    this.stats.wake = !!wk;
    if (!wk || !p) {
      this.shedT = 0;
      return;
    }
    this.wakeT += dt;
    const { x, z } = p.position;
    const y = wk.surface + 0.03;
    const s = wk.strength;
    this.wake.position.set(x + wk.ux * 0.22 * s, y, z + wk.uz * 0.22 * s);
    this.wake.rotation.y = Math.atan2(-wk.uz, wk.ux); // local +x = downstream
    const pulse = 1 + 0.06 * Math.sin(this.wakeT * 5);
    this.wakeRing.scale.set((0.5 + 0.35 * s) * pulse, 0.36 * pulse, 1); // long along the flow, narrow across
    (this.wakeRing.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.2 * s;
    Object.assign(this.stats, { wakeX: this.wake.position.x, wakeZ: this.wake.position.z, wakeUx: wk.ux, wakeUz: wk.uz });
    this.shedT += dt;
    if (this.shedT >= SHED_EVERY) {
      this.shedT = 0;
      const v = RIVER_CURRENT * s;
      this.spawn(x + wk.ux * 0.35, y, z + wk.uz * 0.35, 0.3, wk.ux * v, wk.uz * v);
      this.stats.shed++;
    }
  }

  private spawn(x: number, y: number, z: number, size = 1, vx = 0, vz = 0): void {
    if (this.live.length >= MAX) {
      const old = this.live.shift()!;
      this.group.remove(old.m);
      (old.m.material as THREE.Material).dispose();
    }
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: 0xe8f2f4, transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.renderOrder = 3;
    this.group.add(m);
    this.live.push({ m, t: 0, size, vx, vz });
    this.stats.rings++;
  }
}
