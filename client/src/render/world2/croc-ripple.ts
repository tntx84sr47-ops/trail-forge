/**
 * A ripple ring on the water where a crocodile slips in (owner request via LEAD, 2026-12-06). Watches the animals for a
 * croc / alligator whose clip turns to 'swim' and grows a fading ring there for 1.6 s. At most 6 rings, one shared
 * geometry; no new sound.
 * W66 (S-e40530f, S-1c18232): the same rings where the hero starts swimming (a bigger ring) and where a log starts to
 * float (shared/world/water-entry.ts); in world v2 every ring sits on the local water surface (river or lake).
 */
import * as THREE from 'three';
import type { AnimalState, GameState } from '@shared/index.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { WaterEntryWatch } from '@shared/world/water-entry.ts';

const LIFE = 1.6;
const MAX = 10;

export class CrocRipples {
  readonly group = new THREE.Group();
  readonly stats = { rings: 0, waterY: NaN, swim: 0, log: 0, lastY: NaN };
  private entries = new WaterEntryWatch();
  private ctx: { key: string; c: HeightContext } | null = null;
  private last = new Map<string, string>();
  private live: { m: THREE.Mesh; t: number; size: number }[] = [];
  private geo = new THREE.RingGeometry(0.82, 1, 40);

  /** W66: the water surface at (x, z) — the river's own in world v2, else the lake level. */
  private surfaceAt(st: GameState | undefined, x: number, z: number, waterY: number): number {
    if (!st || st.worldV !== 2) return waterY;
    const key = `${st.seed}|${st.mapId}`;
    if (this.ctx?.key !== key) this.ctx = { key, c: createHeightContext(st.seed, st.mapId, 2) };
    const h = waterAt(this.ctx.c, x, z, 1.3);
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
      const s = (0.6 + k * 3.2) * r.size;
      r.m.scale.set(s, s, s);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    }
  }

  private spawn(x: number, y: number, z: number, size = 1): void {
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
    this.live.push({ m, t: 0, size });
    this.stats.rings++;
  }
}
