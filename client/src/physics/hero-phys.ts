/**
 * WORLD W-A3 stage c: the hero on Jolt (CharacterVirtual) behind ?phys=1. Three-free; the collision pass itself is
 * shared/physics/sweep.ts (the room server runs the same one, stage d). Off (no flag) it does nothing and Jolt is
 * never loaded.
 */
import type { Game } from '@shared/index.ts';
import { createPhysWorld, type PhysWorld } from '@shared/physics/jolt-world.ts';
import { createSweeper, type Sweeper } from '@shared/physics/sweep.ts';

export interface HeroPhysStats {
  on: boolean;
  ready: boolean;
  bodies: number;
  rebuilds: number;
  /** Mean cost of a hero sweep over the last second, µs. */
  stepUs: number;
  /** Metres of wanted movement Jolt took away (blocked) since start. */
  blockedM: number;
  error: string | null;
}

export interface HeroPhys {
  readonly stats: HeroPhysStats;
  /** Call right after game.tick(dt). */
  update(dt: number): void;
  dispose(): void;
}

export function physFlag(search: string): boolean {
  return /[?&]phys=1\b/.test(search);
}

export function createHeroPhys(game: () => Game, enabled: boolean): HeroPhys {
  const stats: HeroPhysStats = { on: enabled, ready: false, bodies: 0, rebuilds: 0, stepUs: 0, blockedM: 0, error: null };
  if (!enabled) return { stats, update() {}, dispose() {} };
  let world: PhysWorld | null = null;
  let sw: Sweeper | null = null;
  let disposed = false;

  createPhysWorld()
    .then((w) => {
      if (disposed) return w.dispose();
      world = w;
      sw = createSweeper(w);
      stats.ready = true;
    })
    .catch((e: unknown) => {
      stats.error = String(e);
      console.warn('phys: Jolt failed to load, hand collision stays', e);
    });

  return {
    stats,
    update(dt) {
      if (!sw) return;
      const g = game();
      sw.sweep(g, 'hero', g.state.player, dt);
      stats.bodies = sw.stats.bodies;
      stats.rebuilds = sw.stats.rebuilds;
      stats.stepUs = sw.stats.stepUs;
      stats.blockedM = sw.stats.blockedM;
    },
    dispose() {
      disposed = true;
      world?.dispose();
      world = null;
      sw = null;
    },
  };
}
