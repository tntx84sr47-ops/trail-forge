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
  /**
   * The room's Jolt world once ready (null before, after dispose or after a Jolt failure). COMBAT request: one world
   * per room shared by players and mobs — Jolt fits only ~11 worlds in one process (measured, both wasm builds).
   */
  readonly world: PhysWorld | null;
  /** Runs `cb` with the world as soon as it is ready (at once if it already is). */
  onReady(cb: (w: PhysWorld) => void): void;
  /** Call right after each game.step() (dt = the fixed step). */
  afterStep(dt: number): void;
  dispose(): void;
}

/** Loads Jolt now so the next createRoomPhys is live from its first step. */
export function preloadRoomPhys(): Promise<void> {
  return loadJolt().then(() => undefined);
}

/**
 * `opts.world`: use a world someone else owns (e.g. the room's mob physics) instead of creating one; this pass then
 * never disposes it. Otherwise it creates (and owns) one.
 */
export function createRoomPhys(game: () => Game, opts: { world?: PhysWorld } = {}): RoomPhys {
  const stats: RoomPhysStats = { ready: false, members: 0, error: null, bodies: 0, rebuilds: 0, stepUs: 0, blockedM: 0 };
  let world: PhysWorld | null = null;
  let sw: Sweeper | null = null;
  let disposed = false;
  const owned = !opts.world;
  const waiting: ((w: PhysWorld) => void)[] = [];
  const fail = (e: unknown) => {
    stats.error = String(e);
    stats.ready = false;
    sw = null;
    const w = world;
    world = null;
    if (owned && w)
      try {
        w.dispose();
      } catch {
        /* a dead Jolt module may throw again; the room goes on without physics */
      }
  };
  const take = (w: PhysWorld) => {
    if (disposed) return owned ? w.dispose() : undefined;
    try {
      world = w;
      sw = createSweeper(w);
      stats.ready = true;
      for (const cb of waiting.splice(0)) cb(w);
    } catch (e) {
      fail(e);
    }
  };
  if (opts.world) take(opts.world);
  else if (joltLoaded()) {
    try {
      take(createPhysWorldSync());
    } catch (e) {
      fail(e);
    }
  } else createPhysWorld().then(take).catch(fail);

  return {
    stats,
    get world() {
      return world;
    },
    onReady(cb) {
      if (world) cb(world);
      else if (!disposed && !stats.error) waiting.push(cb);
    },
    afterStep(dt) {
      if (!sw) return;
      try {
        sweepAll(dt);
      } catch (e) {
        // COMBAT request: a Jolt throw (OOM, a dead module) must never break the room's tick — physics turns off
        fail(e);
      }
    },
    dispose() {
      disposed = true;
      waiting.length = 0;
      const w = world;
      world = null;
      sw = null;
      if (owned && w)
        try {
          w.dispose();
        } catch {
          /* already dead */
        }
    },
  };

  function sweepAll(dt: number) {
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
  }
}
