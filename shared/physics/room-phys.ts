/**
 * WORLD W-A3 stage d: the same Jolt collision pass on the room server (server/world/room-sim.ts, opt `phys`).
 *
 * After every fixed room step, each online member's move is swept through Jolt (shared/physics/sweep.ts): walls of
 * finished buildings, tree trunks and rocks stop them on the server too, so every client (web, Godot) gets the same
 * authoritative answer. Offline members do not move and are skipped (they stay invulnerable where they are).
 *
 * Jolt loads asynchronously; until it is ready the room runs exactly as without physics. A room that must replay
 * bit-identically (K2 logs) should `await preloadRoomPhys()` before it is built, so the pass is live from tick 0.
 */
import type { Game } from '../index.ts';
import { createPhysWorld, createPhysWorldSync, joltLoaded, loadJolt, type PhysWorld } from './jolt-world.ts';
import { createSweeper, type SweepStats, type Sweeper } from './sweep.ts';

export interface RoomPhysStats extends SweepStats {
  ready: boolean;
  members: number;
  error: string | null;
}

export interface RoomPhys {
  readonly stats: RoomPhysStats;
  /** Call right after each game.step() (dt = the fixed step). */
  afterStep(dt: number): void;
  dispose(): void;
}

/** Loads Jolt now so the next createRoomPhys is live from its first step. */
export function preloadRoomPhys(): Promise<void> {
  return loadJolt().then(() => undefined);
}

export function createRoomPhys(game: () => Game): RoomPhys {
  const stats: RoomPhysStats = { ready: false, members: 0, error: null, bodies: 0, rebuilds: 0, stepUs: 0, blockedM: 0 };
  let world: PhysWorld | null = null;
  let sw: Sweeper | null = null;
  let disposed = false;
  const take = (w: PhysWorld) => {
    if (disposed) return w.dispose();
    world = w;
    sw = createSweeper(w);
    stats.ready = true;
  };
  if (joltLoaded()) take(createPhysWorldSync());
  else
    createPhysWorld()
      .then(take)
      .catch((e: unknown) => {
        stats.error = String(e);
      });

  return {
    stats,
    afterStep(dt) {
      if (!sw) return;
      const g = game();
      const st = g.state;
      let n = 0;
      for (const m of Object.values(st.players)) {
        if (!m.online) continue;
        const body = m.id === st.activeId ? st.player : st.slices[m.id]?.player;
        if (!body) continue;
        sw.sweep(g, m.id, body, dt);
        n++;
      }
      for (const id of sw.tracked) if (!st.players[id]?.online) sw.drop(id);
      stats.members = n;
      Object.assign(stats, sw.stats);
    },
    dispose() {
      disposed = true;
      world?.dispose();
      world = null;
      sw = null;
    },
  };
}
