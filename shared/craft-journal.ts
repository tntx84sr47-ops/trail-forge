/**
 * LEAD CRAFT-2 §6.2 — the CRAFTING JOURNAL: the first time a member makes each thing is written down with the world time, and the first
 * Legendary piece is remembered ("the child's first sling, first Legendary"). Read-only for gameplay: no XP, no coins, nothing changes
 * what a craft gives. Stored in `market.cj[pid]` (kept by ensureMarket), so no save schema change; old saves simply start an empty journal.
 *  - `r`  item id → sim seconds of the FIRST craft by this member (one line per thing, bounded by the recipe list);
 *  - `l`  the first Legendary: { item, t }.
 * Entries are never deleted or overwritten: the first one stays the first.
 */
import type { GameEvent, GameState } from './types.ts';

export interface JournalRec {
  r: Record<string, number>;
  l?: { item: string; t: number };
}
/** Hard cap so a damaged or hostile record cannot grow the save. */
export const JOURNAL_MAX = 400;

const all = (state: GameState): Record<string, JournalRec> | undefined => (state.market as { cj?: Record<string, JournalRec> } | undefined)?.cj;

/** Writes the first craft of `item` by `pid`; `grade` is the quality index (0..4) when the craft was a graded durable item. Returns what was new. */
export function journalCraft(state: GameState, events: GameEvent[], pid: string, item: string, grade?: number): { first: boolean; legendary: boolean } {
  const mk = state.market as ({ cj?: Record<string, JournalRec> } & object) | undefined;
  const out = { first: false, legendary: false };
  if (!mk || !pid || typeof item !== 'string' || !item) return out;
  const rec = ((mk.cj ??= {})[pid] ??= { r: {} });
  if (!rec.r || typeof rec.r !== 'object') rec.r = {};
  if (rec.r[item] === undefined && Object.keys(rec.r).length < JOURNAL_MAX) {
    rec.r[item] = Math.round(state.simTime);
    out.first = true;
  }
  if (grade === 4 && !rec.l) {
    // 4 = Legendary (shared/quality.ts GRADES)
    rec.l = { item, t: Math.round(state.simTime) };
    out.legendary = true;
    events.push({ type: 'toast', key: 'toast.journal_legend', args: { item }, pid });
  }
  return out;
}

/** Call right after a craft pushed its events: reads the grade of this very craft from the toast the quality system just wrote. */
export function journalCrafted(state: GameState, events: GameEvent[], pid: string, item: string): void {
  let grade: number | undefined;
  for (const e of events.slice(-6)) {
    if (e.type !== 'toast' || e.key !== 'toast.crafted_grade') continue;
    const a = e.args as { item?: unknown; grade?: unknown } | undefined;
    if (a?.item === item && typeof a.grade === 'number') grade = a.grade;
  }
  journalCraft(state, events, pid, item, grade);
}

export interface JournalRow {
  item: string;
  /** sim seconds of the first craft */
  t: number;
}
/** UI read model: first crafts newest first, plus the first Legendary. */
export function craftJournal(state: GameState, pid: string = state.activeId): { rows: JournalRow[]; legendary: { item: string; t: number } | null } {
  const rec = all(state)?.[pid];
  const rows = Object.entries(rec?.r ?? {})
    .filter(([, t]) => typeof t === 'number')
    .map(([item, t]) => ({ item, t }))
    .sort((a, b) => b.t - a.t);
  return { rows, legendary: rec?.l && typeof rec.l.item === 'string' ? rec.l : null };
}
