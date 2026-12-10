/**
 * I-G1 production journal: a short per-member log of what the village workshops did for them (a batch made, a standing
 * order waiting for inputs, storage full, tools worn down) and a «last looked» mark, so the 📋 Production board can say
 * «while you were away: 3 batches made, 1 waits for ingots». A read model plus one tiny command; it moves no goods.
 */
import type { GameState } from './types.ts';
import { SHARP, siteCond, type WearStore } from './site-upkeep.ts';

export type LogKind = 'done' | 'starved' | 'full' | 'worn' | 'fed'; // I-G7 fed: my food went into the village store
export interface LogEntry {
  /** Sim time of the event. */
  t: number;
  k: LogKind;
  site: string;
  /** Output item (done / starved). */
  item?: string;
  /** Items made (done), merged over consecutive batches of the same job output at the same site. */
  n?: number;
  /** Batches merged into this entry (done). */
  b?: number;
  /** Wage paid to the village for these batches (done). */
  w?: number;
}
export interface LogStore {
  /** pid → newest-last ring of events. */
  log?: Record<string, LogEntry[]>;
  /** pid → sim time the member last marked the journal as read. */
  seen?: Record<string, number>;
}
export const LOG_MAX = 40;
/** A merged «done» entry keeps growing only while the batches come within this many seconds of each other. */
export const MERGE_SEC = 600;

const okPid = (pid: unknown): pid is string => typeof pid === 'string' && pid.length > 0 && pid.length < 80;

/** Append one event for a member; consecutive batches of the same output at the same site merge into one line. */
export function logProd(p: LogStore, pid: string, e: LogEntry): void {
  if (!okPid(pid)) return;
  const seen = p.seen?.[pid] ?? -Infinity;
  const L = ((p.log ??= {})[pid] ??= []);
  const last = L[L.length - 1];
  if (
    (e.k === 'done' || e.k === 'fed') &&
    last &&
    last.k === e.k &&
    last.site === e.site &&
    last.item === e.item &&
    last.t > seen && // never merge into a line the member has already read
    e.t - last.t <= MERGE_SEC
  ) {
    last.t = e.t;
    last.n = (last.n ?? 0) + (e.n ?? 0);
    last.b = (last.b ?? 1) + (e.b ?? 1);
    last.w = (last.w ?? 0) + (e.w ?? 0);
    return;
  }
  // a waiting state is news once: repeating it while nothing was read adds no line
  if (e.k !== 'done' && e.k !== 'fed' && L.some((x) => x.k === e.k && x.site === e.site && x.item === e.item && x.t > seen)) return;
  L.push({ ...e, ...(e.k === 'done' || e.k === 'fed' ? { b: e.b ?? 1 } : {}) });
  if (L.length > LOG_MAX) L.splice(0, L.length - LOG_MAX);
}

/** The member marks the journal read (the board's «✓ Got it»). Pure bookkeeping: no goods, no coins. */
export function prodSeen(p: LogStore, pid: string, now: number): 'ok' | 'bad' {
  if (!okPid(pid) || !Number.isFinite(now)) return 'bad';
  (p.seen ??= {})[pid] = now;
  return 'ok';
}

export interface AwayReport {
  /** Sim time of the last «Got it» (0 = never). */
  since: number;
  /** Seconds of world time since then. */
  secs: number;
  /** Batches finished since then. */
  batches: number;
  /** Item → qty made since then (it waits in the workshop boxes until claimed). */
  made: Record<string, number>;
  /** Coins paid in wages since then. */
  wages: number;
  /** Unread waiting events that are still true now, newest first, one per site + kind. */
  waits: Array<{ site: string; k: Exclude<LogKind, 'done' | 'fed'>; item?: string; t: number }>;
  /** I-G7: item → qty my orders gave the village food store, and the coins it paid me. */
  fed: Record<string, number>;
  fedPay: number;
  /** Unread entries in all. */
  unread: number;
  /** I-G5: my keep-stocked orders paused right now (stock reached) — not news by itself, shown with the card. */
  stocked: number;
}

type JobLite = { pid: string; site: string; state: string };
/** Is a logged wait still the case now? A starved job restarted, storage cleared or tools repaired drop out of the report. */
function stillTrue(p: (LogStore & WearStore & { jobs?: JobLite[] }) | undefined, pid: string, e: LogEntry): boolean {
  if (e.k === 'worn') return siteCond(p, e.site) < SHARP;
  const want = e.k === 'starved' ? 'starved' : 'blocked';
  return (p?.jobs ?? []).some((j) => j.pid === pid && j.site === e.site && j.state === want);
}

/** What happened for this member since they last pressed «Got it». */
export function awayReport(state: GameState, pid: string): AwayReport {
  const p = (state.market as { prod?: LogStore & WearStore & { jobs?: JobLite[] } } | undefined)?.prod;
  const since = p?.seen?.[pid] ?? 0;
  const out: AwayReport = { since, secs: Math.max(0, state.simTime - since), batches: 0, made: {}, wages: 0, waits: [], fed: {}, fedPay: 0, unread: 0, stocked: (p?.jobs ?? []).filter((j) => j.pid === pid && j.state === 'stocked').length };
  const L = p?.log?.[pid] ?? [];
  const keys = new Set<string>();
  for (let i = L.length - 1; i >= 0; i--) {
    const e = L[i];
    if (!(e.t > since) && p?.seen?.[pid] !== undefined) break;
    out.unread++;
    if (e.k === 'done') {
      out.batches += e.b ?? 1;
      if (e.item) out.made[e.item] = (out.made[e.item] ?? 0) + (e.n ?? 0);
      out.wages += e.w ?? 0;
    } else if (e.k === 'fed') {
      if (e.item) out.fed[e.item] = (out.fed[e.item] ?? 0) + (e.n ?? 0);
      out.fedPay += e.w ?? 0;
    } else if (!keys.has(e.site + '|' + e.k) && stillTrue(p, pid, e)) {
      keys.add(e.site + '|' + e.k);
      out.waits.push({ site: e.site, k: e.k, ...(e.item ? { item: e.item } : {}), t: e.t });
    }
  }
  return out;
}
