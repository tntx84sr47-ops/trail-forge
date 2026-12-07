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
import { earthworkCommit, earthworkQuote, type EarthCommand, type EarthCtx } from '../earthworks-bill.ts';
import { createHeightContext, type HeightContext } from '../terrain.ts';
import type { Game, GameEvent, GameState } from '../types.ts';
import { DELTA_MAX_BYTES, deltaBytes, deltaMaxAbs, sanitizeDelta, type TerrainDelta } from './terrain-delta.ts';
import { regroundInTiles, type LiveTerrain } from './terrain-live.ts';

function ctxOf(base: HeightContext, heightAt: (x: number, z: number) => number): EarthCtx {
  return {
    baseHeightAt: base.heightAt,
    protect: { model: base.world2!, heightAt, waterLevel: base.waterLevel, lake: base.lake, lakeRadius: base.lakeRadius, camp: base.camp },
  };
}

/**
 * Owner 2026-12-07 (DECISIONS, batch 1 Q2): earthworks are NOT enabled until Viktor approves the rules
 * (docs/world/EARTHWORKS-RULES.md). One switch, OFF by default everywhere (client, room server, tools); tests turn it on.
 * Off: the command changes nothing (a calm "not here" toast). Deltas already in a save or a room frame still load, so
 * turning it off never breaks a world.
 */
let earthOn = false;
export function setEarthworksFeature(v: boolean): void { earthOn = v; }
export function earthworksFeatureOn(): boolean { return earthOn; }

/** Rule R3 (EARTHWORKS-RULES.md): the ground may never end more than this far (m) below or above the authored ground. */
export const EARTH_ABS_MAX = 3;

/** The game's earthwork command: quote again, take the bill, write the delta, re-ground what stands in the changed tiles. */
export function runEarthwork(state: GameState, base: HeightContext, live: LiveTerrain, cmd: EarthCommand, events: GameEvent[]): void {
  if (state.worldV !== 2 || !base.world2) return;
  const say = (key: string): void => void events.push({ type: 'toast', key, pid: state.activeId } as GameEvent);
  if (!earthOn) return say('toast.earth_blocked');
  const ctx: EarthCtx = {
    ...ctxOf(base, live.ctx.heightAt),
    apply: (next) => {
      const keys = live.apply(next);
      if (!keys) return;
      // nodes, builds and farms are protected (never inside a project) but may share a changed tile's edge
      regroundInTiles(state.resources, live.ctx.heightAt, keys);
    },
  };
  // R3 + R6: stacked projects must not dig a pit or raise a tower step by step, and the save must stay small
  const q = earthworkQuote(state, ctx, cmd.p);
  if (q.ok && q.next && (deltaMaxAbs(q.next, q.tiles ?? []) > EARTH_ABS_MAX + 1e-6 || deltaBytes(q.next) > DELTA_MAX_BYTES)) return say('toast.earth_blocked');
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
