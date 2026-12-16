/**
 * B1 K4 — dungeons as playable runs. Each of the 8 dungeons is a short script of rooms walked in order:
 * wave (calm / fight a pack) → puzzle (light every station) → rescue (free every captive) → mini-boss → boss.
 *
 * - A run starts when a member steps into the door circle; while it runs, the dungeon's boss arena is held
 *   (`combat.holds`, read by arenas.ts) until the party reaches the boss room. Without a run the arena behaves as
 *   before (walking straight up to the boss still meets it).
 * - Puzzles emit `puzzle:<key>` and captives `rescue:<key>` (data/quests.json) through emitSignal. A solved puzzle or
 *   a freed captive is remembered; it pays the quest step that asks for it when that step is active (now or later),
 *   once per quest step, never twice.
 * - Checkpoints: Family keeps every cleared room (never loses progress); Hardcore falls back to the last puzzle /
 *   rescue / mini-boss room when the whole party leaves or is knocked out.
 * - Co-op scaling: adults count 1, children 0.75, Jacqueline (AI companion) 0.5: more mobs per wave, a longer
 *   mini-boss bar. The boss keeps its own rematch rules (arenas.ts).
 * Deterministic: no Math.random, no clocks (audit A); timers run on dt.
 */
import type { GameState } from '../types.ts';
import { emitSignal, currentStep, ensureQuests } from '../quests.ts';
import { MAX_MOBS, ensureCombat, playersOf, spawnMob, type CombatEnv, type CombatState, type Pl } from './mobs.ts';
import type { Station } from './boss-kit.ts';
import { REMATCH_SEC } from './arenas.ts';
import { spaceProvider, toWorld, type DungeonSpace } from './space-provider.ts';
import { gentle } from './rules.ts';

export type RoomKind = 'wave' | 'puzzle' | 'rescue' | 'mini' | 'boss';
export interface RoomDef {
  kind: RoomKind;
  /** Metres from the boss room toward the door (space-provider local frame). */
  at: number;
  side?: number;
  /** wave: mob packs; mini: [[id, 1]] (the boosted one first). */
  mobs?: [string, number][];
  /** puzzle / rescue: quest signal (null: a puzzle no quest asks about). */
  signal?: string | null;
  /** puzzle / rescue: station kind for the client and the number of stations. */
  station?: string;
  n?: number;
}
export interface DungeonDef {
  id: string;
  rooms: RoomDef[];
}

export const DOOR_AT = 70;
export const DOOR_R = 6;
export const ROOM_R = 8;
/** Everyone farther than this from the boss room for AWAY_SEC: the run pauses (checkpoint rules apply). */
export const LEAVE_R = 110;
export const AWAY_SEC = 5;
export const STATION_R = 1.8;
export const PRESS_SEC = 1;
export const FREE_SEC = 2;
export const MINI_BAR = 2.5;

const W = (mobs: [string, number][], at = 62): RoomDef => ({ kind: 'wave', at, mobs });
const P = (signal: string | null, station: string, n: number, at = 54): RoomDef => ({ kind: 'puzzle', at, signal, station, n });
const R = (signal: string, n: number, at = 46): RoomDef => ({ kind: 'rescue', at, signal, station: 'captive', n });
const M = (id: string, guards: [string, number][] = [], at = 38): RoomDef => ({ kind: 'mini', at, mobs: [[id, 1], ...guards] });
const BOSS: RoomDef = { kind: 'boss', at: 0 };

/** Encounter scripts (ids match data/world-map.json dungeonEntrances). */
export const DUNGEONS: readonly DungeonDef[] = [
  { id: 'flooded_shrine', rooms: [W([['murk_slug', 1], ['mist_wisp', 2]]), P('puzzle:moon_plates', 'moon_plate', 3), M('touched_pike', [['mist_wisp', 1]], 46), BOSS] },
  { id: 'root_caves', rooms: [W([['harvestman_spider', 2], ['cave_bat', 1]]), P('puzzle:roots_light', 'root_light', 4), M('touched_boar', [['cave_bat', 1]], 46), BOSS] },
  { id: 'old_mines', rooms: [W([['ore_beetle', 2], ['cave_bat', 1]]), P('puzzle:mine_carts', 'lever', 3), R('rescue:miner', 3), M('murk_mole', [['ore_beetle', 1]]), BOSS] },
  { id: 'mangrove_maze', rooms: [W([['touched_eel', 2], ['touched_raven', 1]]), P(null, 'reed_mark', 3), M('touched_gator', [], 46), BOSS] },
  { id: 'sunken_galleon', rooms: [W([['touched_eel', 2], ['touched_pike', 1]]), P(null, 'bell', 2), M('touched_pike', [['touched_eel', 1]], 46), BOSS] },
  { id: 'soot_fort', rooms: [W([['artel_scout', 2], ['artel_thug', 1]]), R('rescue:prisoner', 3, 54), M('artel_drover', [['artel_archer', 1]], 46), BOSS] },
  { id: 'the_sink', rooms: [W([['murk_slug', 2], ['mist_wisp', 1]]), P('puzzle:river_light', 'river_light', 4), M('light_eater', [['murk_swarm', 1]], 46), BOSS] },
  { id: 'moon_glade', rooms: [W([['mist_wisp', 2], ['shadow_leaper', 1]]), P(null, 'moon_stone', 3), M('shadow_leaper', [['mist_wisp', 1]], 46), BOSS] },
];
export const DUNGEON_DEFS: Record<string, DungeonDef> = Object.fromEntries(DUNGEONS.map((d) => [d.id, d]));

export interface DungeonRec {
  /** Room index of the current room. */
  room: number;
  /** Checkpoint: the room a paused run resumes from. */
  cp: number;
  run: boolean;
  wins: number;
  /** Current room: wave spawned? */
  waved?: boolean;
  /** Current room: uids of its mobs. */
  live: string[];
  /** Current room: station charge (>= 1 lit / freed). */
  st: number[];
  /** Signals earned, waiting for (or already paid to) the quest step that wants them. */
  owed: Record<string, number>;
  /** questId:stepId:signal → how many were paid to that step. */
  paid: Record<string, number>;
  away?: number;
}
type DState = CombatState & { dungeons?: Record<string, DungeonRec>; holds?: Record<string, true>; arenas?: Record<string, { doneAt?: number }>; clock?: number };

export function dungeonRecords(state: GameState): Record<string, DungeonRec> {
  return ((ensureCombat(state) as DState).dungeons ??= {});
}
const recOf = (state: GameState, id: string): DungeonRec => (dungeonRecords(state)[id] ??= { room: 0, cp: 0, run: false, wins: 0, live: [], st: [], owed: {}, paid: {} });

/** World centre of a room (the boss room is the arena centre). */
export function roomAt(d: DungeonSpace, r: RoomDef): { x: number; z: number } {
  return toWorld(d, r.at, r.side ?? 0);
}
export function doorAt(d: DungeonSpace): { x: number; z: number } {
  return toWorld(d, DOOR_AT);
}
/** Station i of a puzzle / rescue room: a ring of radius 3.5 around the room centre. */
export function stationAt(d: DungeonSpace, r: RoomDef, i: number): { x: number; z: number } {
  const n = r.n ?? 1;
  const a = (i / n) * Math.PI * 2 + 0.4;
  return toWorld(d, r.at + Math.cos(a) * 3.5, (r.side ?? 0) + Math.sin(a) * 3.5);
}

const near = (p: { x: number; z: number }, q: { x: number; z: number }, r: number) => Math.hypot(p.x - q.x, p.z - q.z) <= r;
const weightOf = (state: GameState, p: Pl) => (state.players?.[p.id]?.profile === 'child' ? 0.75 : 1);

/** Party size for scaling: members near the dungeon (+ Jacqueline as an AI companion). */
export function partySize(state: GameState, d: DungeonSpace, party: readonly Pl[]): number {
  let n = party.reduce((s, p) => s + weightOf(state, p), 0);
  const j = state.companions?.jacqueline;
  if (j && j.controller !== 'player' && j.firstLoginAt !== null && near(j, d, LEAVE_R)) n += 0.5;
  return Math.max(1, n);
}
/** Pack size at a party size: 1 member = as written, every extra member +40 %. */
export const scaledCount = (n: number, size: number) => Math.max(1, Math.round(n * (1 + 0.4 * (size - 1))));

const fx = (env: CombatEnv, at: { x: number; z: number }, name: string) =>
  env.events.push({ type: 'fx', name, x: at.x, y: 0, z: at.z });

function resetRoom(rec: DungeonRec): void {
  rec.waved = false;
  rec.live = [];
  rec.st = [];
}

function pause(state: GameState, rec: DungeonRec, holds: Record<string, true>, d: DungeonSpace): void {
  rec.run = false;
  rec.away = 0;
  // Family never loses progress; Hardcore goes back to the last checkpoint room.
  if (gentle(state)) rec.cp = rec.room;
  else rec.room = rec.cp;
  resetRoom(rec);
  for (const a of d.holds) delete holds[a];
}

function owe(rec: DungeonRec, signal: string | null | undefined, n = 1): void {
  if (signal) rec.owed[signal] = (rec.owed[signal] ?? 0) + n;
}

/** Pays earned signals to the active quest steps that ask for them (each step once, up to what was earned). */
function payOwed(state: GameState, rec: DungeonRec, env: CombatEnv): void {
  const q = ensureQuests(state);
  for (const [sig, n] of Object.entries(rec.owed)) {
    for (const qid of Object.keys(q.active)) {
      const cur = currentStep(state, qid);
      if (!cur) continue;
      const goals = cur.step.goals ?? (cur.step.goal ? [cur.step.goal] : []);
      if (!goals.some((g) => g.signal === sig)) continue;
      const key = `${qid}:${cur.step.id}:${sig}`;
      const due = n - (rec.paid[key] ?? 0);
      if (due <= 0) continue;
      rec.paid[key] = n;
      emitSignal(state, sig, { events: env.events }, due);
    }
  }
}

/** The world mob cap is 12 (iPhone budget): wild animals and idle Murk that belong to no dungeon room (farthest
 *  first; anything idle or 30 m+ away) wander off to make space for the room's pack. */
function makeRoom(c: DState, at: { x: number; z: number }, need: number, env: CombatEnv): void {
  let free = MAX_MOBS - c.mobs.length;
  if (free >= need) return;
  const mine = new Set(Object.values(c.dungeons ?? {}).flatMap((r) => r.live));
  const far = c.mobs
    .filter((m) => !mine.has(m.uid) && (m.zone || m.mode === 'idle' || !near(m, at, 30)))
    .sort((a, b) => Math.hypot(b.x - at.x, b.z - at.z) - Math.hypot(a.x - at.x, a.z - at.z));
  for (const m of far) {
    if (free >= need) break;
    c.mobs.splice(c.mobs.indexOf(m), 1);
    env.events.push({ type: 'mob', name: 'gone', uid: m.uid, mob: m.id, x: m.x, z: m.z, yaw: m.yaw });
    free++;
  }
}

function roomCleared(c: DState, rec: DungeonRec, room: RoomDef, d: DungeonSpace): boolean {
  if (room.kind === 'wave' || room.kind === 'mini') {
    if (!rec.waved) return false;
    return !rec.live.some((uid) => c.mobs.some((m) => m.uid === uid && m.mode !== 'calmed' && m.mode !== 'dissolve'));
  }
  if (room.kind === 'puzzle' || room.kind === 'rescue') return rec.st.length === (room.n ?? 1) && rec.st.every((v) => v >= 1);
  // Boss room: the boss finished (or met very recently: the arena will not bring it back before the rematch time).
  if (!d.boss) return true;
  if ((c.bosses ?? []).some((b) => b.id === d.boss && (b.mode === 'calmed' || b.mode === 'defeated'))) return true;
  const a = c.arenas?.[d.boss];
  return !(c.bosses ?? []).some((b) => b.id === d.boss) && a?.doneAt !== undefined && (c.clock ?? 0) - a.doneAt < REMATCH_SEC;
}

function stepRoom(state: GameState, c: DState, rec: DungeonRec, room: RoomDef, d: DungeonSpace, party: Pl[], dt: number, env: CombatEnv): void {
  const at = roomAt(d, room);
  const inRoom = party.filter((p) => near(p.pos, at, ROOM_R));
  if ((room.kind === 'wave' || room.kind === 'mini') && !rec.waved && inRoom.length) {
    rec.waved = true;
    const size = partySize(state, d, party);
    makeRoom(c, at, room.mobs!.reduce((s, [, n], j) => s + (room.kind === 'mini' && j === 0 ? 1 : scaledCount(n, size)), 0), env);
    let k = 0;
    room.mobs!.forEach(([id, n], j) => {
      const count = room.kind === 'mini' && j === 0 ? 1 : scaledCount(n, size);
      for (let i = 0; i < count; i++, k++) {
        const a = k * 2.399; // golden angle: spread without randomness
        const r = 3 + (k % 3);
        const p = toWorld(d, room.at + Math.cos(a) * r, (room.side ?? 0) + Math.sin(a) * r);
        const m = spawnMob(state, id, p.x, p.z, env);
        if (!m) continue;
        (m.k ??= {}).dg = 1; // indoors: the Murk does not melt in daylight here (mobs.ts)
        if (room.kind === 'mini' && j === 0) {
          m.bar = m.barMax = Math.round(m.barMax * MINI_BAR * (1 + 0.5 * (size - 1)));
          m.k.mini = 1;
        }
        rec.live.push(m.uid);
      }
    });
  }
  if (room.kind === 'puzzle' || room.kind === 'rescue') {
    const n = room.n ?? 1;
    while (rec.st.length < n) rec.st.push(0);
    const sec = room.kind === 'puzzle' ? PRESS_SEC : FREE_SEC;
    for (let i = 0; i < n; i++) {
      if (rec.st[i]! >= 1) continue;
      const s = stationAt(d, room, i);
      if (!party.some((p) => near(p.pos, s, STATION_R))) continue;
      rec.st[i] = Math.min(1, rec.st[i]! + dt / sec);
      if (rec.st[i]! >= 1) {
        if (room.kind === 'rescue') owe(rec, room.signal);
        fx(env, s, `dungeon:${d.id}:${room.kind === 'rescue' ? 'freed' : 'lit'}`);
      }
    }
  }
}

/** One world step for every dungeon. Call once per tick (after arenas, before bosses is fine). */
export function tickDungeons(state: GameState, dt: number, env: CombatEnv): void {
  const c = ensureCombat(state) as DState;
  const holds = (c.holds ??= {});
  const players = playersOf(state);
  for (const d of spaceProvider().dungeons(state)) {
    const def = DUNGEON_DEFS[d.id];
    if (!def) continue;
    const rec = recOf(state, d.id);
    if (Object.keys(rec.owed).length) payOwed(state, rec, env);
    if (!rec.run) {
      const door = doorAt(d);
      if (!players.some((p) => near(p.pos, door, DOOR_R))) continue;
      rec.run = true;
      rec.away = 0;
      if (rec.room >= def.rooms.length) rec.room = rec.cp = 0;
      resetRoom(rec);
      fx(env, door, `dungeon:${d.id}:start:${rec.room}`);
    }
    const party = players.filter((p) => near(p.pos, d, LEAVE_R) && !(p.vitals.hp <= 0));
    if (!party.length) {
      rec.away = (rec.away ?? 0) + dt;
      if (rec.away >= AWAY_SEC) pause(state, rec, holds, d);
      continue;
    }
    rec.away = 0;
    const room = def.rooms[rec.room]!;
    for (const a of d.holds) {
      if (room.kind === 'boss') delete holds[a];
      else holds[a] = true;
    }
    stepRoom(state, c, rec, room, d, party, dt, env);
    if (!roomCleared(c, rec, room, d)) continue;
    if (room.kind === 'puzzle') owe(rec, room.signal);
    if (room.kind === 'puzzle' || room.kind === 'rescue') payOwed(state, rec, env);
    rec.room++;
    resetRoom(rec);
    if (gentle(state) || room.kind === 'puzzle' || room.kind === 'rescue' || room.kind === 'mini') rec.cp = rec.room;
    if (rec.room >= def.rooms.length) {
      rec.wins++;
      rec.run = false;
      rec.room = rec.cp = 0;
      for (const a of d.holds) delete holds[a];
      fx(env, d, `dungeon:${d.id}:done`);
    } else fx(env, roomAt(d, def.rooms[rec.room]!), `dungeon:${d.id}:room:${rec.room}:${def.rooms[rec.room]!.kind}`);
  }
}

/** Stations for the client (state-driven, works on a guest replica): doors near `viewer` + the current room's stations. */
export function dungeonStations(state: GameState, viewer?: { x: number; z: number }, max = 16): Station[] {
  const out: Station[] = [];
  const recs = (state.combat as DState | undefined)?.dungeons ?? {};
  for (const d of spaceProvider().dungeons(state)) {
    const def = DUNGEON_DEFS[d.id];
    if (!def) continue;
    const rec = recs[d.id];
    const door = doorAt(d);
    if (!viewer || near(viewer, door, 90)) out.push({ kind: 'door', x: door.x, z: door.z, q: rec?.run ? 1 : 0, on: !!rec?.run });
    if (!rec?.run) continue;
    const room = def.rooms[rec.room];
    if (!room || (room.kind !== 'puzzle' && room.kind !== 'rescue')) continue;
    for (let i = 0; i < (room.n ?? 1); i++) {
      const s = stationAt(d, room, i);
      const q = Math.min(1, rec.st?.[i] ?? 0);
      out.push({ kind: room.station ?? 'plate', x: s.x, z: s.z, q, on: q >= 1 });
    }
  }
  return out.slice(0, max);
}

/** Every quest signal some dungeon produces (tests / docs). */
export function dungeonSignals(): string[] {
  return [...new Set(DUNGEONS.flatMap((d) => d.rooms.map((r) => r.signal).filter((s): s is string => !!s)))];
}

/** Save: checkpoints, wins and earned signals only (a reload resumes at the checkpoint; nothing live is saved).
 * Undefined when no dungeon was ever entered, so older saves stay byte-identical. */
type Extra = { practice?: Record<string, Record<string, number>>; grounded?: boolean; shots?: number; arenas?: Record<string, { w: number; cd?: number; b?: number; by?: string[] }> };
type ArenaRec = { wins: number; doneAt?: number; best?: number; by?: string[] };
/** CQ2b: the small combat records outside dungeons that a reload must keep (old saves: none). */
function saveCombatExtra(state: GameState): Extra | undefined {
  const c = state.combat as Extra | undefined;
  const out: Extra = {};
  if (c?.practice && Object.keys(c.practice).length) out.practice = c.practice;
  if (c?.grounded) out.grounded = true;
  if (c?.shots) out.shots = c.shots;
  // CQ4: boss finishes (the reward index: first finish = trophy, later = rematch coins) and the rematch wait survive a
  // reload — before, a reload reset them and the next finish paid the first-finish trophy again
  const cc = state.combat as (Extra & { arenas?: Record<string, ArenaRec>; clock?: number }) | undefined;
  const ar: Record<string, { w: number; cd?: number; b?: number; by?: string[] }> = {};
  for (const [id, r] of Object.entries(cc?.arenas ?? {})) {
    if (!r?.wins) continue;
    const cd = r.doneAt === undefined ? 0 : Math.max(0, REMATCH_SEC - ((cc?.clock ?? 0) - r.doneAt));
    ar[id] = cd > 0 ? { w: r.wins, cd: Math.round(cd) } : { w: r.wins };
    if (r.best !== undefined) ar[id]!.b = r.best; // CQ4-7 arena best time
    if (r.by?.length) ar[id]!.by = r.by.slice(0, 6); // FIGHT-SITES-KID: who calmed it
  }
  if (Object.keys(ar).length) out.arenas = ar;
  return Object.keys(out).length ? out : undefined;
}
function loadCombatExtra(state: GameState, saved: unknown): void {
  const s = saved as Extra | undefined;
  if (!s || typeof s !== 'object') return;
  const into = ensureCombat(state) as CombatState & Extra;
  if (s.practice && typeof s.practice === 'object') {
    const t: Record<string, Record<string, number>> = {};
    for (const [pid, row] of Object.entries(s.practice).slice(0, 16)) {
      if (!row || typeof row !== 'object') continue;
      for (const [tool, v] of Object.entries(row).slice(0, 16)) if (Number(v) > 0) (t[pid] ??= {})[tool] = Math.min(1e6, Number(v));
    }
    into.practice = t;
  }
  if (s.grounded === true) into.grounded = true;
  if (Number(s.shots) > 0) into.shots = Math.floor(Number(s.shots));
  if (s.arenas && typeof s.arenas === 'object') {
    const c = into as unknown as CombatState & { arenas?: Record<string, ArenaRec>; clock?: number };
    const recs = (c.arenas ??= {});
    for (const [id, r] of Object.entries(s.arenas).slice(0, 64)) {
      const w = Math.floor(Number(r?.w));
      if (!(w > 0)) continue;
      const cd = Math.max(0, Math.min(REMATCH_SEC, Number(r?.cd) || 0));
      // still waiting: doneAt in the past of the (restarted) combat clock so that the wait left is `cd`
      recs[id] = cd > 0 ? { wins: Math.min(1e6, w), doneAt: (c.clock ?? 0) - (REMATCH_SEC - cd) } : { wins: Math.min(1e6, w) };
      const best = Number(r?.b);
      if (Number.isFinite(best) && best >= 0) recs[id]!.best = Math.min(1e6, Math.round(best)); // CQ4-7
      if (Array.isArray(r?.by)) { const by = r.by.filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 64).slice(0, 6); if (by.length) recs[id]!.by = by; } // FIGHT-SITES-KID
    }
  }
}

export function saveDungeons(state: GameState): GameState['combat'] {
  const c = state.combat as (DState & { pen?: { kind: string; n: number }[] }) | undefined;
  const recs = c?.dungeons;
  const pen = c?.pen?.length ? c.pen.map((p) => ({ kind: p.kind, n: p.n })) : undefined; // K6/K7: caught animals survive a reload
  const extra = saveCombatExtra(state); // CQ2b: ranged practice (R1) and the grounded-spawns flag survive a reload
  if ((!recs || !Object.keys(recs).length) && !pen && !extra) return undefined;
  const out: Record<string, Pick<DungeonRec, 'cp' | 'wins' | 'owed' | 'paid'>> = {};
  for (const [id, r] of Object.entries(recs ?? {})) out[id] = { cp: gentle(state) && r.run ? r.room : r.cp, wins: r.wins, owed: r.owed, paid: r.paid };
  return { dungeons: out, ...(pen ? { pen } : {}), ...(extra ?? {}) } as unknown as GameState['combat'];
}
export function loadDungeons(state: GameState, saved: unknown): void {
  loadCombatExtra(state, saved);
  const pen = (saved as { pen?: unknown } | undefined)?.pen;
  if (Array.isArray(pen)) {
    const into = ensureCombat(state) as CombatState & { pen?: { kind: string; n: number }[] };
    into.pen = pen
      .filter((p): p is { kind: string; n: number } => !!p && typeof p.kind === 'string' && Number(p.n) > 0)
      .slice(0, 24)
      .map((p) => ({ kind: p.kind, n: Math.floor(Number(p.n)) }));
  }
  const recs = (saved as { dungeons?: Record<string, Partial<DungeonRec>> } | undefined)?.dungeons;
  if (!recs || typeof recs !== 'object') return;
  const into = dungeonRecords(state);
  for (const [id, r] of Object.entries(recs)) {
    if (!DUNGEON_DEFS[id] || !r) continue;
    const cp = Math.max(0, Math.min(DUNGEON_DEFS[id]!.rooms.length - 1, Math.floor(Number(r.cp) || 0)));
    into[id] = { room: cp, cp, run: false, wins: Math.max(0, Math.floor(Number(r.wins) || 0)), live: [], st: [], owed: { ...(r.owed ?? {}) }, paid: { ...(r.paid ?? {}) } };
  }
}
