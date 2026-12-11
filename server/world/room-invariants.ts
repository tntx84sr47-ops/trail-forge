/**
 * LIVEOPS S-b7e4cd5 (P0): the server watches every live world for broken item / coin invariants (shared/invariants.ts
 * checkInvariants: a unique item in two places, impossible durability, non-positive stacks, negative or non-finite
 * coins, worn gear out of step). Owner rule: family worlds are never broken by the game or by an update, so:
 *  - READ ONLY: a check never changes, repairs, closes or deletes a world, and never throws into the hub (a failing
 *    check is counted as `errors`, the room plays on);
 *  - every live room is checked at most every INV_EVERY_MS (after its autosave, so the check sees what was stored);
 *  - the first check after a room loads is its BASELINE (old saves may already carry an old issue); a room whose issue
 *    count grows past its baseline is WORSE: it is logged once per change and the hourly backup ring stops taking new
 *    copies of it, so the last good copies are not pushed out by a damaged world (room-backup.ts keeps 3) — the
 *    autosave itself is untouched and the ring resumes as soon as the count is back at or under the baseline;
 *  - bounded: one record per live room (dropped when the room unloads), a log of the last LOG_MAX changes, at most
 *    SAMPLE issues kept per room.
 * Public numbers go on /health (counts only); the details (member ids, item ids) need the owner token.
 */
import { checkInvariants, type Issue } from '../../shared/invariants.ts';
import type { GameState } from '../../shared/types.ts';

export const INV_EVERY_MS = 5 * 60 * 1000;
export const LOG_MAX = 50;
export const SAMPLE = 5;
export const INV_ROUTE = '/admin/invariants';

export type RoomMode = 'family' | 'hardcore';

export interface RoomInv {
  code: string;
  mode: RoomMode;
  /** Hub time of the last check. */
  at: number;
  count: number;
  kinds: Record<string, number>;
  sample: Issue[];
  /** Issue count at the first check after the room loaded. */
  base: number;
  worse: boolean;
  /** Time the check took (ms). */
  ms: number;
}

export interface InvLogLine {
  at: number;
  code: string;
  mode: RoomMode;
  msg: string;
}

export class RoomWatch {
  private rooms = new Map<string, RoomInv>();
  private log: InvLogLine[] = [];
  private runs = 0;
  private errors = 0;
  private maxMs = 0;

  constructor(
    private readonly now: () => number,
    private readonly every = INV_EVERY_MS,
    private readonly warn: (msg: string) => void = (m) => console.warn(m),
  ) {}

  /** Run the check when this room is due (or `force`). Returns the record when a check ran. Never throws. */
  maybe(code: string, state: GameState | undefined, mode: RoomMode, force = false): RoomInv | null {
    const prev = this.rooms.get(code);
    const t = this.now();
    if (!force && prev && t - prev.at < this.every) return null;
    if (!state) return null;
    let issues: Issue[];
    const t0 = performance.now();
    try {
      issues = checkInvariants(state);
    } catch (e) {
      this.errors++;
      this.note(code, mode, `check failed: ${(e as Error)?.message ?? e}`);
      return null;
    }
    const ms = performance.now() - t0;
    this.runs++;
    this.maxMs = Math.max(this.maxMs, ms);
    const kinds: Record<string, number> = {};
    for (const i of issues) kinds[i.kind] = (kinds[i.kind] ?? 0) + 1;
    const base = prev ? prev.base : issues.length;
    const rec: RoomInv = { code, mode, at: t, count: issues.length, kinds, sample: issues.slice(0, SAMPLE), base, worse: issues.length > base, ms: Math.round(ms * 100) / 100 };
    this.rooms.set(code, rec);
    if (!prev && issues.length) this.note(code, mode, `loaded with ${issues.length} issue(s) (baseline): ${fmt(kinds)}`);
    else if (prev && issues.length !== prev.count) {
      this.note(code, mode, issues.length > prev.count ? `${issues.length - prev.count} new issue(s), now ${issues.length}: ${fmt(kinds)}${rec.worse ? ' — WORSE than at load, backups paused' : ''}` : `issues down to ${issues.length}${prev.worse && !rec.worse ? ' — back at baseline, backups resume' : ''}`);
    }
    return rec;
  }

  /** May the hourly backup ring take a copy of this room now? Not while it is worse than when it loaded. */
  allowBackup(code: string): boolean {
    return !this.rooms.get(code)?.worse;
  }

  /** The room unloaded: drop its record (the next load sets a new baseline). */
  forget(code: string): void {
    this.rooms.delete(code);
  }

  /** Public counters for /health: numbers only. */
  stats(): { invChecks: number; invRooms: number; invIssueRooms: number; invWorseRooms: number; invErrors: number; invMaxMs: number } {
    const list = [...this.rooms.values()];
    return { invChecks: this.runs, invRooms: list.length, invIssueRooms: list.filter((r) => r.count > 0).length, invWorseRooms: list.filter((r) => r.worse).length, invErrors: this.errors, invMaxMs: Math.round(this.maxMs * 100) / 100 };
  }

  /** Details for the owner (token-protected route): every live room with issues, and the change log. */
  report(): { every: number; rooms: RoomInv[]; log: InvLogLine[]; stats: ReturnType<RoomWatch['stats']> } {
    return { every: this.every, rooms: [...this.rooms.values()].filter((r) => r.count > 0).sort((a, b) => Number(b.worse) - Number(a.worse) || b.count - a.count), log: [...this.log], stats: this.stats() };
  }

  private note(code: string, mode: RoomMode, msg: string) {
    const line = { at: this.now(), code, mode, msg };
    this.log.push(line);
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
    this.warn(`[tf2] invariants ${mode} room ${code}: ${msg}`);
  }
}

const fmt = (k: Record<string, number>) =>
  Object.entries(k)
    .map(([a, b]) => `${a}×${b}`)
    .join(', ');

/** Constant-time compare for the owner token. */
function same(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

/**
 * GET /admin/invariants (Node server; the Cloudflare Worker checks the same token in its LEAD Q9 /admin gate and asks the
 * hub object directly): the owner's view of live-world invariants. Needs `Authorization: Bearer <ADMIN_TOKEN>` — the
 * same secret as the Q9 world copies / restore; without a configured token the route answers 403.
 * Returns null for any other path.
 */
/** S-0d4f95d: GET /admin/vitals — which rooms were slow and each physics room's step (same token, same answers). */
export const VITALS_ROUTE = '/admin/vitals';
export function vitalsRoute(path: string, method: string, authorization: string | undefined, token: string | undefined, report: () => object): { status: number; body: string } | null {
  if (path.split('?')[0] !== VITALS_ROUTE) return null;
  return gate(method, authorization, token) ?? { status: 200, body: JSON.stringify({ ok: true, ...report() }) };
}
function gate(method: string, authorization: string | undefined, token: string | undefined): { status: number; body: string } | null {
  if (method !== 'GET') return { status: 405, body: '{"ok":false,"err":"method"}' };
  if (!token) return { status: 403, body: '{"ok":false,"err":"no_token_configured"}' };
  const got = (authorization ?? '').startsWith('Bearer ') ? authorization!.slice(7).trim() : '';
  if (!same(got, token)) return { status: 403, body: '{"ok":false,"err":"token"}' };
  return null;
}

export function invariantsRoute(path: string, method: string, authorization: string | undefined, token: string | undefined, watch: RoomWatch): { status: number; body: string } | null {
  if (path.split('?')[0] !== INV_ROUTE) return null;
  if (method !== 'GET') return { status: 405, body: '{"ok":false,"err":"method"}' };
  if (!token) return { status: 403, body: '{"ok":false,"err":"no_token_configured"}' };
  const got = (authorization ?? '').startsWith('Bearer ') ? authorization!.slice(7).trim() : '';
  if (!same(got, token)) return { status: 403, body: '{"ok":false,"err":"token"}' };
  return { status: 200, body: JSON.stringify({ ok: true, ...watch.report() }) };
}
