/**
 * T-36 WE10c — wires ITEMS' earthworks bill (shared/earthworks-bill.ts) to the game's live terrain (create-game's
 * `terrainLive`). The hook in create-game is one `case 'earthwork'` that calls `runEarthwork`.
 *
 * Owner rule (decided by the lanes, as Viktor asked): earthworks exist only in world v2. Every family world created
 * before v2 is v1 forever (A4), so no existing family world is ever reshaped; ITEMS' quote refuses v1 ('v1').
 *
 * `earthCtxForGame(game)` gives a UI (Grok's preview) the same context for `earthworkQuote(state, ctx, p)`: base ground
 * from the seed, protection on the game's live heightAt. It has no `apply`: only the command changes the ground.
 */
import { earthworkCommit, type EarthCommand, type EarthCtx } from '../earthworks-bill.ts';
import { createHeightContext, type HeightContext } from '../terrain.ts';
import type { Game, GameEvent, GameState } from '../types.ts';
import { sanitizeDelta, type TerrainDelta } from './terrain-delta.ts';
import { regroundInTiles, type LiveTerrain } from './terrain-live.ts';

function ctxOf(base: HeightContext, heightAt: (x: number, z: number) => number): EarthCtx {
  return {
    baseHeightAt: base.heightAt,
    protect: { model: base.world2!, heightAt, waterLevel: base.waterLevel, lake: base.lake, lakeRadius: base.lakeRadius, camp: base.camp },
  };
}

/** The game's earthwork command: quote again, take the bill, write the delta, re-ground what stands in the changed tiles. */
export function runEarthwork(state: GameState, base: HeightContext, live: LiveTerrain, cmd: EarthCommand, events: GameEvent[]): void {
  if (state.worldV !== 2 || !base.world2) return;
  const ctx: EarthCtx = {
    ...ctxOf(base, live.ctx.heightAt),
    apply: (next) => {
      const keys = live.apply(next);
      if (!keys) return;
      // nodes, builds and farms are protected (never inside a project) but may share a changed tile's edge
      regroundInTiles(state.resources, live.ctx.heightAt, keys);
    },
  };
  earthworkCommit(state, ctx, cmd, events);
}

/** For a preview UI: `earthworkQuote(game.state, earthCtxForGame(game), footprint)`. Null outside world v2. */
export function earthCtxForGame(game: Game): EarthCtx | null {
  const s = game.state;
  if (s.worldV !== 2) return null;
  const base = createHeightContext(s.seed, s.mapId, 2);
  return base.world2 ? ctxOf(base, (x, z) => game.heightAt(x, z)) : null;
}

/**
 * Guest phones: a room frame replaces `state.terrainDelta` (online-sim's linkReplica) but nothing told the game's live
 * terrain, so the guest walked, built and placed nodes on the old ground until a reload. Called once per tick: when the
 * state holds a delta with a higher rev than the live one, sanitize it (frames are untrusted input; a damaged one is refused whole), apply it and
 * re-ground what stands in the changed tiles. A lower rev is ignored here (a whole-world snapshot goes through `load`).
 * Cheap when nothing changed: two property reads. Returns the changed tile keys (empty when nothing moved).
 */
export function syncLiveTerrain(state: GameState, live: LiveTerrain): string[] {
  const d = (state as { terrainDelta?: TerrainDelta | null }).terrainDelta;
  if (state.worldV !== 2 || !d || d === live.delta || !(d.rev > (live.delta?.rev ?? 0))) return [];
  const clean = sanitizeDelta(d);
  // a frame with a tile sanitize had to drop is refused whole: applying the rest would flatten the dropped tiles
  if (clean && Object.keys(clean.tiles).length !== Object.keys((d as { tiles?: object }).tiles ?? {}).length) return [];
  const keys = clean ? live.apply(clean) : null;
  if (!keys) return [];
  regroundInTiles(state.resources, live.ctx.heightAt, keys);
  return keys;
}
