/* ==== LIVEOPS ==== S-06d3063 + S-d5d2fa3 + S-d9e4140 + S-893717a: hub vitals for the owner's /health.
   How long one pump (the 20 Hz server step of every live room) takes, how far apart pumps really run, which room is the
   slowest, and whether the room roster was opened from its copy at start. READ ONLY: never changes a room.
   Privacy: /health is public (CORS *), and a room code is the key to join a world, so /health carries numbers only.
   The slow-room log line (private: server logs) names the room, at most once per room per SLOW_LOG_EVERY_MS.
   Cloudflare note: in Workers the clock does not move while code runs (it advances on I/O), so the per-pump time there
   reads 0 — `pumpClock: 'frozen'` says so honestly instead of a fake "0 ms". The GAP between pumps (timer to timer)
   does move there and still shows a busy hub: a 50 ms timer that fires every 120 ms is a hub that cannot keep up. */

import { MAX_PHYS_WORLDS } from './phys-cap.ts';
import { ROOM_WORLD_V } from '../../shared/migrate/world-version.ts';

export const SLOW_ROOM_MS = 30;
export const SLOW_LOG_EVERY_MS = 10 * 60 * 1000;
export const MAX_WINDOW_MS = 10 * 60 * 1000;
/** S-159782a: stored copies per room — the live snapshot + 3 hourly backups (COMBAT room-backup.ts) + 1 daily copy (LEAD Q9). */
export const COPIES_PER_ROOM = 5;
/** One log line when a world snapshot passes this size (a world that keeps growing costs storage on every copy). */
export const SNAP_WARN_BYTES = 4 * 1024 * 1024;
/** A room's first steps build its world (tens of ms once): not counted as slow. */
export const WARMUP_STEPS = 5;
/** S-2e1101b: a step gap above this is a «busy» moment — the same threshold as the phones' «Сервер перегружен» line
 *  (client/src/net/server-busy.ts BUSY_GAP_MS). */
export const BUSY_GAP_MS = 150;
export const BUSY_WINDOW_MIN = 24 * 60;
/** Pumps with live rooms and exactly 0 ms measured before we call the clock frozen. */
const FROZEN_AFTER = 50;

/** S-e974f0b: the longest run of consecutive numbers in an ascending list of minute numbers (0 for none). */
export function longestRun(mins: readonly number[]): number {
  let best = 0;
  let run = 0;
  for (let i = 0; i < mins.length; i++) {
    run = i > 0 && mins[i] === mins[i - 1]! + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const defaultClock = (): number => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

export interface VitalsStats {
  pumps: number;
  pumpMs: number;
  pumpAvgMs: number;
  pumpMaxMs: number;
  pumpGapMs: number;
  pumpClock: 'ok' | 'frozen' | 'idle';
  slowPumps: number;
  slowRoomMs: number;
  slowRooms: number;
  /** S-2e1101b: minutes of the last 24 h (of this hub's life) in which a live room ran with a step gap > BUSY_GAP_MS. */
  busyMin24h: number;
  /** S-e974f0b: the longest run of back-to-back busy minutes among them — one long stall (busyMax24h ≈ busyMin24h) or
   *  many short blips (busyMax24h small). */
  busyMax24h: number;
  /** S-1271376: new worlds refused in the last 24 h because the player already hosts MAX_HOSTED_WORLDS (world-cap.ts). */
  worldCapRefusals24h: number;
  rosterRestored: boolean;
  snapRooms: number;
  snapMaxBytes: number;
  snapTotalBytes: number;
  estStoreBytes: number;
  clients: Record<Engine, number>;
}

export class HubVitals {
  private pumps = 0;
  private last = 0;
  private avg = 0;
  private max = 0;
  private maxAt = 0;
  private gap = 0;
  private prevStart = -1;
  private start = 0;
  private roomStart = 0;
  private roomsThisPump = 0;
  private livePumps = 0;
  private zeroLivePumps = 0;
  private slowPumps = 0;
  private slowRoomMs = 0;
  private slowRoomAt = 0;
  private slowLogged = new Map<string, number>();
  /** S-0d4f95d: the latest slow step of each room (code → when, ms) — only for the owner's /admin/vitals, never /health. */
  private slowLast = new Map<string, { at: number; ms: number }>();
  private steps = new Map<string, number>();
  private snaps = new Map<string, number>();
  private bigLogged = new Set<string>();
  /** S-94906cd: the engine each open connection said in its hello (absent = the web client). */
  private engines = new Map<object, Engine>();
  rosterRestored = false;
  /** S-2e1101b: wall-clock minute numbers that were busy, oldest first (at most BUSY_WINDOW_MIN). */
  private busyMins: number[] = [];
  /** S-1271376: wall times of world-cap refusals, oldest first (bounded). */
  private capRefusals: number[] = [];

  constructor(
    private clock: () => number = defaultClock,
    private warn: (msg: string) => void = (m) => console.warn(m),
    private wall: () => number = () => Date.now(),
  ) {}

  /** At the top of Hub.pump(). */
  begin(): void {
    const t = this.clock();
    if (this.prevStart >= 0) {
      const g = t - this.prevStart;
      this.gap = this.gap ? this.gap * 0.9 + g * 0.1 : g;
    }
    this.prevStart = t;
    this.start = t;
    this.roomStart = t;
    this.roomsThisPump = 0;
  }

  /** After one live room's step in Hub.pump(). */
  room(code: string): void {
    const t = this.clock();
    const ms = t - this.roomStart;
    this.roomStart = t;
    this.roomsThisPump++;
    const n = (this.steps.get(code) ?? 0) + 1;
    if (n <= WARMUP_STEPS) {
      this.steps.set(code, n);
      if (this.steps.size > 500) this.steps.delete(this.steps.keys().next().value as string);
      return;
    }
    const w = this.wall();
    if (ms >= this.slowRoomMs || w - this.slowRoomAt > MAX_WINDOW_MS) {
      this.slowRoomMs = ms;
      this.slowRoomAt = w;
    }
    if (ms >= SLOW_ROOM_MS) { // S-0d4f95d
      this.slowLast.delete(code); // re-insert: the Map keeps the newest last
      this.slowLast.set(code, { at: w, ms: r1(ms) });
      if (this.slowLast.size > 200) this.slowLast.delete(this.slowLast.keys().next().value as string);
    }
    if (ms >= SLOW_ROOM_MS && w - (this.slowLogged.get(code) ?? -Infinity) >= SLOW_LOG_EVERY_MS) {
      this.slowLogged.set(code, w);
      if (this.slowLogged.size > 200) this.slowLogged.delete(this.slowLogged.keys().next().value as string);
      this.warn(`[tf2] slow room ${code}: ${r1(ms)} ms in one step (>= ${SLOW_ROOM_MS})`);
    }
  }

  /** At the end of Hub.pump() (before the save). */
  end(): void {
    const ms = this.clock() - this.start;
    this.pumps++;
    this.last = ms;
    this.avg = this.avg ? this.avg * 0.95 + ms * 0.05 : ms;
    const w = this.wall();
    if (ms >= this.max || w - this.maxAt > MAX_WINDOW_MS) {
      this.max = ms;
      this.maxAt = w;
    }
    if (ms >= SLOW_ROOM_MS) this.slowPumps++;
    if (this.roomsThisPump > 0) {
      if (this.gap > BUSY_GAP_MS) this.markBusy(); // S-2e1101b
      this.livePumps++;
      if (ms === 0) this.zeroLivePumps++;
    }
  }

  /** S-159782a: after a room's snapshot is written — remember its size; returns the snapshot unchanged. */
  snap(code: string, raw: string): string {
    const bytes = raw.length; // UTF-16 code units: a close lower bound of the stored bytes (snapshots are mostly ASCII JSON)
    this.snaps.set(code, bytes);
    if (bytes >= SNAP_WARN_BYTES && !this.bigLogged.has(code)) {
      this.bigLogged.add(code);
      this.warn(`[tf2] big world ${code}: snapshot ${(bytes / 1048576).toFixed(1)} MB (x${COPIES_PER_ROOM} copies stored)`);
    }
    return raw;
  }

  /** S-94906cd: a hello on this connection; `client` is the hello field ('godot' for the Godot client, absent = web). */
  hello(conn: object, client: unknown): void {
    this.engines.set(conn, engineOf(client));
  }
  /** The connection closed. */
  bye(conn: object): void {
    this.engines.delete(conn);
  }

  /** A deleted room no longer counts. */
  forget(code: string): void {
    this.snaps.delete(code);
    this.steps.delete(code);
  }

  /** S-2e1101b: one busy minute (counted once however many pumps in it were slow). */
  private markBusy(): void {
    const m = Math.floor(this.wall() / 60_000);
    if (this.busyMins[this.busyMins.length - 1] === m) return;
    this.busyMins.push(m);
    if (this.busyMins.length > BUSY_WINDOW_MIN) this.busyMins.shift();
  }

  /** S-1271376: a createRoom was refused by the world cap. */
  capRefused(): void {
    this.capRefusals.push(this.wall());
    if (this.capRefusals.length > 1000) this.capRefusals.shift();
  }

  /** S-1271376: world-cap refusals within the last 24 h. */
  capRefusals24h(): number {
    const from = this.wall() - BUSY_WINDOW_MIN * 60_000;
    while (this.capRefusals.length && this.capRefusals[0]! <= from) this.capRefusals.shift();
    return this.capRefusals.length;
  }

  /** S-2e1101b: busy minutes within the last 24 h. */
  busyMinutes(): number {
    const from = Math.floor(this.wall() / 60_000) - BUSY_WINDOW_MIN;
    while (this.busyMins.length && this.busyMins[0]! <= from) this.busyMins.shift();
    return this.busyMins.length;
  }

  /** S-0d4f95d: rooms with a slow step in the last 24 h, newest first (at most 50): code, ms of that step, ISO time. */
  slowRoomsList(): { code: string; ms: number; at: string }[] {
    const from = this.wall() - BUSY_WINDOW_MIN * 60_000;
    const out: { code: string; ms: number; at: string }[] = [];
    for (const [code, v] of [...this.slowLast].reverse()) {
      if (v.at <= from) continue;
      out.push({ code, ms: v.ms, at: new Date(v.at).toISOString() });
      if (out.length >= 50) break;
    }
    return out;
  }

  /** S-c9aa539: the real time between pumps right now (ms, 0.1 ms steps); the phone hears it in every pong. */
  gapMs(): number {
    return r1(this.gap);
  }

  stats(): VitalsStats {
    const clock = this.livePumps === 0 ? 'idle' : this.livePumps >= FROZEN_AFTER && this.zeroLivePumps === this.livePumps ? 'frozen' : 'ok';
    return {
      pumps: this.pumps,
      pumpMs: r1(this.last),
      pumpAvgMs: r1(this.avg),
      pumpMaxMs: r1(this.max),
      pumpGapMs: r1(this.gap),
      pumpClock: clock,
      slowPumps: this.slowPumps,
      slowRoomMs: r1(this.slowRoomMs),
      slowRooms: this.slowLogged.size,
      busyMin24h: this.busyMinutes(),
      busyMax24h: longestRun(this.busyMins), // S-e974f0b (busyMinutes() above already dropped the old minutes)
      worldCapRefusals24h: this.capRefusals24h(),
      rosterRestored: this.rosterRestored,
      ...this.storage(),
      clients: this.clients(),
    };
  }

  private clients(): Record<Engine, number> {
    const n: Record<Engine, number> = { web: 0, godot: 0, other: 0 };
    for (const e of this.engines.values()) n[e]++;
    return n;
  }

  private storage() {
    let max = 0;
    let total = 0;
    for (const b of this.snaps.values()) {
      max = Math.max(max, b);
      total += b;
    }
    return { snapRooms: this.snaps.size, snapMaxBytes: max, snapTotalBytes: total, estStoreBytes: total * COPIES_PER_ROOM };
  }
}

/* ---- S-9d2a22f + S-a7e5db5 + S-4b24883: what the hub runs on (numbers and fixed lists only, no room codes) ---- */
export type Engine = 'web' | 'godot' | 'other';
export const engineOf = (v: unknown): Engine => (v === undefined || v === null || v === 'web' ? 'web' : v === 'godot' ? 'godot' : 'other');

interface ShapeSim {
  readonly physWorlds: number;
  readonly phys?: { readonly stats: { readonly error: string | null; readonly stepUs?: number } } | null;
}
/** S-5a9dd2c: a room whose Jolt character step averages above this (µs, over the last second) counts as slow. */
export const PHYS_SLOW_STEP_US = 2000;
export function hubShape(sims: Iterable<ShapeSim>, rooms: Record<string, { worldV?: 1 | 2 }>) {
  let physWorlds = 0;
  let physErrorRooms = 0;
  let physSlowSteps = 0;
  let physStepUsMax = 0;
  for (const s of sims) {
    physWorlds += s.physWorlds;
    if (s.phys?.stats.error) physErrorRooms++;
    const us = s.phys?.stats.stepUs ?? 0;
    if (us > PHYS_SLOW_STEP_US) physSlowSteps++;
    if (us > physStepUsMax) physStepUsMax = us;
  }
  let roomsV2 = 0;
  for (const code in rooms) if (rooms[code]!.worldV === 2) roomsV2++;
  return { physWorlds, physCap: MAX_PHYS_WORLDS, physErrorRooms, physSlowSteps, physStepUsMax, tiers: ['full', 'lite'], worldVs: [1, 2], worldVDefault: ROOM_WORLD_V, roomsV2 };
}

/* ---- S-0d4f95d: the owner's /admin/vitals (token only): WHICH rooms, for support. /health keeps numbers only. ---- */
export function physRoomsList(sims: Iterable<[string, ShapeSim]>): { code: string; stepUs: number; slow: boolean; error: string | null }[] {
  const out: { code: string; stepUs: number; slow: boolean; error: string | null }[] = [];
  for (const [code, s] of sims) {
    if (!s.phys) continue;
    const us = s.phys.stats.stepUs ?? 0;
    out.push({ code, stepUs: us, slow: us > PHYS_SLOW_STEP_US, error: s.phys.stats.error ?? null });
  }
  return out.sort((a, b) => Number(!!b.error) - Number(!!a.error) || b.stepUs - a.stepUs);
}
