/**
 * ITEMS E15 — the bill, escrow and atomic commit for player earthworks (WE10c; design: docs/world/WE10-EARTHWORKS-FEASIBILITY.md
 * sections 5–6, WORLD's pure delta engine in shared/world/terrain-delta.ts + terrain-live.ts).
 *
 * Pure and NOT wired yet: the game calls nothing here until a hook passes an `EarthCtx` (the live terrain of the game).
 * What it does, all deterministic:
 *  - `edgeSurvey`: metres of footprint edge where the new level stands more than 0.5 m from the ground around it (those
 *    need a retaining wall / edge stones — the common case per the WORLD survey: 66 % of terraces);
 *  - `earthworkBill`: what a project costs. Moving earth costs labor (no item appears from digging: spare soil is spread,
 *    never turned into stone); extra fill beyond what was cut needs stone; every metre of high edge needs stone + plank;
 *    a pick must be in the bag (it is not used up). No coins are created or destroyed;
 *  - `earthworkQuote`: bake on the current ground + protection (WORLD's set plus every member online or offline, builds,
 *    farms, resource nodes) + size and tile limits + the bill vs the bag → `ok/reason`, the bill and a `hash` that binds
 *    world revision, footprint and bill;
 *  - `earthworkCommit`: the one transaction. Recomputes the quote; a different hash (ground changed, someone else
 *    committed first, a player walked in) is `stale` and moves nothing; then takes the items and labor, writes
 *    `state.terrainDelta` (rev + 1) and calls `ctx.apply(next)` (WORLD re-grounding / nav reset). No undo: a reversal is a
 *    new funded project (EARTHWORKS-1 rule), so dig + undo can never mint materials.
 * Owner-facing rules decided here (the owner asked lanes to decide): only world v2; only an adult member (a child profile
 * gets a gentle "ask a grown-up" refusal); offline members are protected circles, never lifted or buried.
 * Open for Viktor / Lead at wiring time: whether existing family worlds get it or only new ones (the hook can gate it).
 */
import type { GameEvent, GameState } from './types.ts';
import { plainTotal, takePlain } from './inventory.ts';
import { claimTx, txSeen } from './market.ts';
import { bakeProject, DELTA_MAX_TILES, footprintProtection, type Footprint, type ProtectCircle, type ProtectWorld, type TerrainDelta } from './world/terrain-delta.ts';

export const EW = {
  /** Height step at an edge that needs a retaining wall (m). */
  edgeLimit: 0.5,
  /** m³ of imported fill per stone (rubble core under the soil). */
  fillPerStone: 2,
  /** Deepest cut / highest fill step at the edge (m): WORLD's 3 m survey limit. */
  maxStep: 3,
  /** Per metre of high edge. */
  wallStone: 2,
  wallPlank: 1,
  /** Labor points per m³ of earth moved (cut + fill). */
  laborPerM3: 0.25,
  tool: 'pick',
  /** First slice: gardens, terraces and yards (WORLD shapes), gentle slopes only. */
  maxLength: 24,
  maxWidth: 16,
  maxGrade: 0.12,
  maxCrossfall: 0.05,
  blend: 2,
} as const;

export interface EarthBill {
  cut: number;
  fill: number;
  /** m³ of fill that the cut did not cover. */
  imported: number;
  /** Metres of edge that need a wall. */
  wall: number;
  maxStep: number;
  items: Record<string, number>;
  labor: number;
  tiles: number;
}
export type EarthReason = 'v1' | 'child' | 'size' | 'deep' | 'tiles' | 'tool' | 'need' | 'labor' | 'stale' | 'dup' | 'bad' | string;

/** Target plane height of the footprint at along / across (s, t). */
const plane = (p: Footprint, s: number, t: number) =>
  p.startY + p.grade * Math.min(p.length, Math.max(0, s)) + p.crossfall * Math.min(p.width / 2, Math.max(-p.width / 2, t));
const toW = (p: Footprint, s: number, t: number): [number, number] => [p.x + Math.sin(p.yaw) * s + Math.cos(p.yaw) * t, p.z + Math.cos(p.yaw) * s - Math.sin(p.yaw) * t];

/** Walk the footprint edge every metre: where the new level differs from the ground just outside the blend band. */
export function edgeSurvey(heightAt: (x: number, z: number) => number, p: Footprint, blend: number = EW.blend): { wall: number; maxStep: number } {
  const hl = p.width / 2;
  let wall = 0;
  let maxStep = 0;
  const probe = (s: number, t: number, os: number, ot: number) => {
    const [x, z] = toW(p, s + os * blend, t + ot * blend);
    const step = Math.abs(plane(p, s, t) - heightAt(x, z));
    maxStep = Math.max(maxStep, step);
    if (step > EW.edgeLimit) wall += 1;
  };
  for (let s = 0.5; s < p.length; s += 1) {
    probe(s, -hl, 0, -1);
    probe(s, hl, 0, 1);
  }
  for (let t = -hl + 0.5; t < hl; t += 1) {
    probe(0, t, -1, 0);
    probe(p.length, t, 1, 0);
  }
  return { wall, maxStep: Math.round(maxStep * 100) / 100 };
}

export function earthworkBill(moved: { cut: number; fill: number }, edge: { wall: number; maxStep: number }, tiles: number): EarthBill {
  const cut = Math.max(0, moved.cut);
  const fill = Math.max(0, moved.fill);
  const imported = Math.max(0, fill - cut);
  const items: Record<string, number> = {};
  const stone = Math.ceil(imported / EW.fillPerStone - 1e-9) + edge.wall * EW.wallStone;
  const plank = edge.wall * EW.wallPlank;
  if (stone > 0) items.stone = stone;
  if (plank > 0) items.plank = plank;
  return {
    cut: Math.round(cut * 10) / 10,
    fill: Math.round(fill * 10) / 10,
    imported: Math.round(imported * 10) / 10,
    wall: edge.wall,
    maxStep: edge.maxStep,
    items,
    labor: Math.max(1, Math.ceil((cut + fill) * EW.laborPerM3 - 1e-9)),
    tiles,
  };
}

/** The live terrain of one game (the hook builds it from create-game's terrainLive). */
export interface EarthCtx {
  /** Base ground (no deltas) — what tiles are offsets from. */
  baseHeightAt: (x: number, z: number) => number;
  /** WORLD protection set, its heightAt = the live ground. */
  protect: ProtectWorld;
  /** Called after the state took the new delta: WORLD's live.apply + re-grounding. */
  apply?: (next: TerrainDelta) => void;
}

/** People and things a project must never touch: every member (online or offline), builds, farms, live resource nodes. */
export function earthCircles(state: GameState): ProtectCircle[] {
  const out: ProtectCircle[] = [];
  const me = state.player.position;
  out.push({ x: me.x, z: me.z, r: 4.1, why: 'player' });
  for (const sl of Object.values(state.slices ?? {}) as { player?: { position?: { x: number; z: number } } }[]) {
    const q = sl?.player?.position;
    if (q) out.push({ x: q.x, z: q.z, r: 4.1, why: 'player' });
  }
  for (const b of state.builds) out.push({ x: b.x, z: b.z, r: 3, why: 'build' });
  for (const f of state.farms) out.push({ x: f.x, z: f.z, r: 2, why: 'farm' });
  for (const r of state.resources) if (r.hp > 0) out.push({ x: r.x, z: r.z, r: 1.5, why: 'node' });
  return out;
}

const fnv = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
};
/** The member's own profile (the device-level parental profile starts as 'child' on every new phone, so it is not used). */
const isChild = (state: GameState) => state.players?.[state.activeId]?.profile === 'child';

export interface EarthQuote {
  ok: boolean;
  reason?: EarthReason;
  bill?: EarthBill;
  rev: number;
  hash: string;
  next?: TerrainDelta;
  /** Tiles the project writes (sorted keys). */
  tiles?: string[];
}

export function earthworkQuote(state: GameState, ctx: EarthCtx, p: Footprint): EarthQuote {
  const cur = (state as { terrainDelta?: TerrainDelta | null }).terrainDelta ?? { v: 1, base: 2, rev: 0, tiles: {} };
  const rev = cur.rev;
  const no = (reason: EarthReason, bill?: EarthBill): EarthQuote => ({ ok: false, reason, rev, hash: '', ...(bill ? { bill } : {}) });
  if ((state as { worldV?: number }).worldV !== 2) return no('v1');
  if (isChild(state)) return no('child');
  const nums = [p?.x, p?.z, p?.yaw, p?.length, p?.width, p?.startY, p?.grade, p?.crossfall];
  if (!p || nums.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return no('bad');
  if (p.length < 2 || p.width < 2 || p.length > EW.maxLength || p.width > EW.maxWidth || Math.abs(p.grade) > EW.maxGrade || Math.abs(p.crossfall) > EW.maxCrossfall) return no('size');
  const why = footprintProtection(p, ctx.protect, EW.blend, earthCircles(state));
  if (why) return no(why);
  const bake = bakeProject(ctx.baseHeightAt, cur, p, EW.blend);
  if (Object.keys(bake.delta.tiles).length > DELTA_MAX_TILES) return no('tiles');
  const edge = edgeSurvey(ctx.protect.heightAt, p);
  if (edge.maxStep > EW.maxStep) return no('deep');
  const bill = earthworkBill(bake, edge, bake.tiles.length);
  const hash = fnv(JSON.stringify([rev, p.x, p.z, p.yaw, p.length, p.width, p.startY, p.grade, p.crossfall, bill]));
  // the tool is only needed in the bag (graded tools are uid rows, so not plainTotal); it is not used up
  if (!state.inventory.some((r) => r.id === EW.tool && r.qty > 0)) return { ...no('tool', bill), hash };
  if (Object.entries(bill.items).some(([id, n]) => plainTotal(state.inventory, id) < n)) return { ...no('need', bill), hash };
  if ((state.labor?.points ?? 0) < bill.labor) return { ...no('labor', bill), hash };
  return { ok: true, bill, rev, hash, next: bake.delta, tiles: bake.tiles };
}

export type EarthCommand = { type: 'earthwork'; p: Footprint; hash: string; txId?: string };

/** The only writer of `state.terrainDelta` for player projects. Atomic: every check first, then every change. */
export function earthworkCommit(state: GameState, ctx: EarthCtx, cmd: EarthCommand, events: GameEvent[]): { ok: boolean; reason?: EarthReason; tiles?: string[] } {
  const say = (key: string) => events.push({ type: 'toast', key, pid: state.activeId } as GameEvent);
  if (txSeen(state, cmd.txId)) return { ok: false, reason: 'dup' };
  const q = earthworkQuote(state, ctx, cmd.p);
  if (q.hash && q.hash !== cmd.hash) {
    say('toast.earth_stale');
    return { ok: false, reason: 'stale' };
  }
  if (!q.ok || !q.next || !q.bill) {
    say(q.reason === 'child' ? 'toast.earth_child' : q.reason === 'need' || q.reason === 'labor' || q.reason === 'tool' ? 'toast.need' : 'toast.earth_blocked');
    return { ok: false, reason: q.reason ?? 'bad' };
  }
  claimTx(state, cmd.txId);
  for (const [id, n] of Object.entries(q.bill.items)) takePlain(state.inventory, id as never, n);
  state.labor.points -= q.bill.labor;
  (state as { terrainDelta?: TerrainDelta | null }).terrainDelta = q.next;
  ctx.apply?.(q.next);
  say('toast.earth_done');
  return { ok: true, tiles: q.tiles };
}
