/**
 * WORLD W110 DESIRE-LINES — the client side of shared/world/desire-lines.ts. On the family's v1 world it records where
 * the heroes and horses it sees walk (twice a second), lets the wear green over with play time, keeps the grid on this
 * device per world (localStorage, every 30 s and when the page hides) and feeds the v1 ground shader a one-channel wear
 * texture (render/terrain.ts reads `desireTexture()`). ?desire=0 off. QA: window.__tfDesire.
 */
import * as THREE from 'three';
import type { Game } from '@shared/types.ts';
import { DESIRE, WearGrid, walkersOf } from '@shared/world/desire-lines.ts';

const N = Math.round((2 * DESIRE.half) / DESIRE.cellM);
let gpu: { tex: THREE.DataTexture; rect: THREE.Vector4; bytes: Uint8Array } | null = null;

/** The shared wear texture + its world rect (x0, z0, 1/size, 1/size); created on first use, filled by the layer. */
export function desireTexture(): { tex: THREE.DataTexture; rect: THREE.Vector4; bytes: Uint8Array } {
  if (!gpu) {
    const bytes = new Uint8Array(N * N);
    const tex = new THREE.DataTexture(bytes, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    // far away until a grid is placed: every lookup lands outside (clamped edge = 0 wear)
    gpu = { tex, rect: new THREE.Vector4(1e6, 1e6, 1 / (N * DESIRE.cellM), 1 / (N * DESIRE.cellM)), bytes };
  }
  return gpu;
}

let liveGrid: WearGrid | null = null;
/** W111: the live wear grid (null off v1 / before the first update). */
export function desireGrid(): WearGrid | null {
  return liveGrid;
}

export const DESIRE_RUN = { sampleS: 0.5, uploadS: 1.5, storeS: 30, keyPrefix: 'tf-desire:' } as const;

export class DesireLines {
  readonly stats = { on: false, worn: 0, metres: 0, uploads: 0, saves: 0, loaded: false, key: '' };
  grid: WearGrid | null = null;
  private readonly off: boolean;
  private key = '';
  private last = new Map<string, { x: number; z: number }>();
  private tSample = 0;
  private tUpload = 0;
  private tStore = 0;
  private lastSim = -1;

  constructor(search = '') {
    this.off = new URLSearchParams(search).get('desire') === '0';
    (window as unknown as { __tfDesire: unknown }).__tfDesire = {
      stats: this.stats,
      view: this,
      /** QA: walk n passes from a to b (as if the family went there and back n times). */
      walkN: (ax: number, az: number, bx: number, bz: number, n: number): void => {
        if (!this.grid) return;
        for (let k = 0; k < n; k++) {
          const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 1);
          for (let s = 0; s < steps; s++) this.grid.walk(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps, ax + ((bx - ax) * (s + 1)) / steps, az + ((bz - az) * (s + 1)) / steps);
        }
        this.tUpload = DESIRE_RUN.uploadS;
      },
      level: (x: number, z: number): number => this.grid?.level(x, z) ?? 0,
    };
    addEventListener('pagehide', () => this.store());
  }

  private store(): void {
    if (!this.grid || !this.key) return;
    try {
      localStorage.setItem(this.key, this.grid.serialize());
      this.stats.saves++;
    } catch { /* private mode / full: the lines simply start again next time */ }
  }

  update(game: Game, dt: number): void {
    const st = game.state;
    const on = !this.off && st.worldV !== 2;
    this.stats.on = on;
    const key = on ? `${DESIRE_RUN.keyPrefix}${st.seed}:${st.mapId}` : '';
    if (key !== this.key) {
      this.store();
      this.key = key;
      this.last.clear();
      this.lastSim = -1;
      this.grid = null;
      liveGrid = null;
      const g = desireTexture();
      if (on) {
        const camp = { x: st.camp.x, z: st.camp.z };
        let grid: WearGrid | null = null;
        try {
          const s = localStorage.getItem(key);
          grid = s ? WearGrid.deserialize(s, camp.x, camp.z) : null;
        } catch { grid = null; }
        this.stats.loaded = !!grid;
        this.grid = grid ?? new WearGrid(camp.x, camp.z);
        liveGrid = this.grid;
        g.rect.set(this.grid.x0, this.grid.z0, 1 / (N * DESIRE.cellM), 1 / (N * DESIRE.cellM));
        this.tUpload = DESIRE_RUN.uploadS; // upload at once
      } else {
        g.bytes.fill(0);
        g.tex.needsUpdate = true;
        g.rect.set(1e6, 1e6, g.rect.z, g.rect.w);
      }
      this.stats.key = key;
    }
    const grid = this.grid;
    if (!grid) return;
    this.tSample += dt;
    this.tUpload += dt;
    this.tStore += dt;
    if (this.tSample >= DESIRE_RUN.sampleS) {
      this.tSample = 0;
      for (const w of walkersOf(st)) {
        const prev = this.last.get(w.id);
        if (prev) this.stats.metres += grid.walk(prev.x, prev.z, w.x, w.z, w.k);
        if (!prev || Math.hypot(w.x - prev.x, w.z - prev.z) >= DESIRE.minMoveM) this.last.set(w.id, { x: w.x, z: w.z });
      }
      // greening follows the world clock (pauses with the game, catches up after a long sleep is not wanted: cap the step)
      const sim = st.simTime ?? 0;
      if (this.lastSim >= 0) grid.decay(Math.min(60, Math.max(0, sim - this.lastSim)));
      this.lastSim = sim;
    }
    if (this.tUpload >= DESIRE_RUN.uploadS) {
      this.tUpload = 0;
      if (grid.takeDirty()) {
        const g = desireTexture();
        grid.toBytes(g.bytes);
        g.tex.needsUpdate = true;
        this.stats.uploads++;
        this.stats.worn = grid.worn();
      }
    }
    if (this.tStore >= DESIRE_RUN.storeS) {
      this.tStore = 0;
      this.store();
    }
  }
}
