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
import { earthCircles, earthworkCommit, earthworkQuote, type EarthCommand, type EarthCtx } from '../earthworks-bill.ts';
import { createHeightContext, type HeightContext } from '../terrain.ts';
import type { Game, GameEvent, GameState } from '../types.ts';
import { questSitesV2 } from '../quest-sites.ts';
import { DELTA_MAX_BYTES, DELTA_TILE, DELTA_POSTS, deltaBytes, deltaMaxAbs, footprintProtection, relaxDelta, sanitizeDelta, type ProtectCircle, type ProtectWorld, type TerrainDelta } from './terrain-delta.ts';
import { regroundInTiles, type LiveTerrain } from './terrain-live.ts';
import { regionFinds } from './region-packs.ts';
import { regionProps } from './region-props.ts';

/**
 * W16 (EARTHWORKS-RULES.md section 3): authored places the world model does not list. Quest sites keep radius + 8 m,
 * region finds 3 m beyond their claim reach, region props (village and find clusters) 3 m (S-5d0d5d9). Decorative trees
 * are not here: they are drawn per phone (count by graphics quality), so no server can know them; choppable trees are
 * resource nodes and are protected by the bill's circles. Signposts stand inside the camp and village zones already.
 * Cached per base context (the base is memoised per seed / map).
 */
const placesCache = new WeakMap<HeightContext, ProtectCircle[]>();
export const PLACE_KEEP = { quest: 8, find: 3, prop: 3 } as const;
export function earthPlaces(base: HeightContext, seed: number, mapId: GameState['mapId']): ProtectCircle[] {
  let out = placesCache.get(base);
  if (out) return out;
  out = [];
  if (base.world2) {
    for (const q of questSitesV2(seed, mapId)) out.push({ x: q.x, z: q.z, r: q.radius + PLACE_KEEP.quest, why: 'quest' });
    for (const f of regionFinds(base)) out.push({ x: f.x, z: f.z, r: 6 + PLACE_KEEP.find, why: 'find' });
    for (const p of regionProps(base)) out.push({ x: p.x, z: p.z, r: PLACE_KEEP.prop, why: 'prop' });
  }
  placesCache.set(base, out);
  return out;
}

function protectOf(base: HeightContext, heightAt: (x: number, z: number) => number, places: readonly ProtectCircle[]): ProtectWorld {
  return { model: base.world2!, heightAt, waterLevel: base.waterLevel, lake: base.lake, lakeRadius: base.lakeRadius, camp: base.camp, places };
}
function ctxOf(base: HeightContext, heightAt: (x: number, z: number) => number, places: readonly ProtectCircle[]): EarthCtx {
  return { baseHeightAt: base.heightAt, protect: protectOf(base, heightAt, places) };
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
    ...ctxOf(base, live.ctx.heightAt, earthPlaces(base, state.seed, state.mapId)),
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
  return base.world2 ? ctxOf(base, (x, z) => game.heightAt(x, z), earthPlaces(base, s.seed, s.mapId)) : null;
}

/**
 * Guest phones: a room frame replaces `state.terrainDelta` (online-sim's linkReplica) but nothing told the game's live
 * terrain, so the guest walked, built and placed nodes on the old ground until a reload. Called once per tick: when the
 * state holds a delta with a higher rev than the live one, sanitize it (frames are untrusted input; a damaged one is refused whole), apply it and
 * re-ground what stands in the changed tiles. A lower rev is ignored here (a whole-world snapshot goes through `load`).
 * Cheap when nothing changed: two property reads. Returns the changed tile keys (empty when nothing moved).
 */
export function syncLiveTerrain(state: GameState, live: LiveTerrain): string[] {
  const g = guardLoadedGround(state, live);
  if (g.length) return g;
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

/** Is the 1 m post at (x, z) inside an authored keep-out zone (no waterline, no people: those move, places do not)? */
function postProtected(w: ProtectWorld, x: number, z: number): boolean {
  return footprintProtection({ x, z, yaw: 0, length: 0, width: 0, startY: 0, grade: 0, crossfall: 0 }, w, 0, [], false) !== null;
}

const guardSeen = new WeakMap<LiveTerrain, string>();
/**
 * W16 (EARTHWORKS-RULES.md section 7): an update may add or move an authored place (a quest site, a find) onto ground a
 * family reshaped earlier. Once per loaded layer, the posts that now lie inside a keep-out zone go back to the authored
 * ground, with a 2 m ramp so no cliff is left; the rest of the family's work stays. Writes the cleaned layer to the state
 * (rev + 1) so the save and the live ground agree. Never raises or digs. A tile whose offset box touches no zone is
 * skipped whole, so a normal world costs a few box tests per load. Returns the changed tiles.
 */
export function guardLoadedGround(state: GameState, live: LiveTerrain): string[] {
  const d = (state as { terrainDelta?: TerrainDelta | null }).terrainDelta;
  if (state.worldV !== 2 || !d || !d.tiles) return [];
  const sig = `${d.rev}|${Object.keys(d.tiles).length}`;
  if (guardSeen.get(live) === sig) return [];
  guardSeen.set(live, sig);
  const base = createHeightContext(state.seed, state.mapId, 2);
  if (!base.world2) return [];
  const w = protectOf(base, base.heightAt, earthPlaces(base, state.seed, state.mapId));
  const flagged = new Set<string>();
  for (const key of Object.keys(d.tiles)) {
    const [tx, tz] = key.split(',').map(Number) as [number, number];
    // the whole tile as a box: clean means every post in it is clean
    const box = { x: tx * DELTA_TILE + DELTA_TILE / 2, z: tz * DELTA_TILE, yaw: 0, length: DELTA_TILE, width: DELTA_TILE, startY: 0, grade: 0, crossfall: 0 };
    if (footprintProtection(box, w, 0, [], false)) flagged.add(key);
  }
  if (!flagged.size) return [];
  const inFlagged = (x: number, z: number) => {
    const tx = Math.floor(x / DELTA_TILE);
    const tz = Math.floor(z / DELTA_TILE);
    return flagged.has(`${tx},${tz}`) || (x % DELTA_TILE === 0 && flagged.has(`${tx - 1},${tz}`)) || (z % DELTA_TILE === 0 && flagged.has(`${tx},${tz - 1}`)) || (x % DELTA_TILE === 0 && z % DELTA_TILE === 0 && flagged.has(`${tx - 1},${tz - 1}`));
  };
  const rel = relaxDelta(sanitizeDelta(d) ?? d, (x, z) => inFlagged(x, z) && postProtected(w, x, z));
  if (!rel) return [];
  (state as { terrainDelta?: TerrainDelta | null }).terrainDelta = rel.delta;
  guardSeen.set(live, `${rel.delta.rev}|${Object.keys(rel.delta.tiles).length}`);
  const keys = live.apply(rel.delta) ?? [];
  regroundInTiles(state.resources, live.ctx.heightAt, keys);
  return keys;
}

/** W16: "restore ground here" (a rectangle) or "restore the whole world's ground"; adults only, free, nothing refunded. */
export type EarthRestoreCommand = { type: 'earthRestore'; area: { x: number; z: number; yaw: number; length: number; width: number } | 'all' };
export const RESTORE_MAX = 48;

export function runEarthRestore(state: GameState, live: LiveTerrain, cmd: EarthRestoreCommand, events: GameEvent[]): { ok: boolean; reason?: string } {
  const say = (key: string): void => void events.push({ type: 'toast', key, pid: state.activeId } as GameEvent);
  const no = (reason: string, key = 'toast.earth_blocked') => (say(key), { ok: false, reason });
  if (state.worldV !== 2) return { ok: false, reason: 'v1' };
  if (!earthOn) return no('off');
  if (state.players?.[state.activeId]?.profile === 'child') return no('child', 'toast.earth_child');
  const d = (state as { terrainDelta?: TerrainDelta | null }).terrainDelta;
  if (!d || !Object.keys(d.tiles).length) return { ok: false, reason: 'none' };
  let zero: (x: number, z: number) => boolean;
  const a = cmd.area;
  if (a === 'all') zero = () => true;
  else {
    const nums = [a?.x, a?.z, a?.yaw, a?.length, a?.width];
    if (!a || nums.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return no('bad');
    if (a.length < 1 || a.width < 1 || a.length > RESTORE_MAX || a.width > RESTORE_MAX) return no('size');
    const sy = Math.sin(a.yaw);
    const cy = Math.cos(a.yaw);
    zero = (x, z) => {
      const s = (x - a.x) * sy + (z - a.z) * cy;
      const t = (x - a.x) * cy - (z - a.z) * sy;
      return s >= 0 && s <= a.length && Math.abs(t) <= a.width / 2;
    };
  }
  const rel = relaxDelta(d, zero);
  if (!rel) return { ok: false, reason: 'none' };
  // nobody and no build may stand where the ground moves (offline members are never moved; nodes are re-grounded)
  for (const c of earthCircles(state)) {
    if (c.why === 'node') continue;
    for (const key of rel.tiles) {
      const [tx, tz] = key.split(',').map(Number) as [number, number];
      const x0 = tx * DELTA_TILE - c.r;
      const z0 = tz * DELTA_TILE - c.r;
      if (c.x >= x0 && c.x <= x0 + DELTA_POSTS - 1 + 2 * c.r && c.z >= z0 && c.z <= z0 + DELTA_POSTS - 1 + 2 * c.r) return no(c.why);
    }
  }
  (state as { terrainDelta?: TerrainDelta | null }).terrainDelta = rel.delta;
  const keys = live.apply(rel.delta) ?? [];
  regroundInTiles(state.resources, live.ctx.heightAt, keys);
  say('toast.earth_done');
  return { ok: true };
}
