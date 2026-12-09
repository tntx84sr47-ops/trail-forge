/**
 * ITEMS I-D8 (S-5806a62) — «🔎 find an item»: type a few letters of an item's name and see which family member holds it
 * and where — in the bag (graded pieces one by one with grade / wear), in the saddlebag, waiting in a village box (with the
 * village and the distance), or on sale at an exchange. Read-only: built on storageView and the member accounts, nothing is
 * stored and nothing moves (the world hash does not change). Names come from the caller so this file stays free of i18n.
 */
import type { GameState, InvStack } from './types.ts';
import { ITEMS } from './data.ts';
import { acct } from './market.ts';
import { storageView } from './storage-view.ts';

export type FindWhere = 'bag' | 'saddlebag' | 'box' | 'sale';
export interface FindHit {
  pid: string;
  where: FindWhere;
  /** Village id for `box` / `sale`. */
  village?: string;
  /** Metres from the member to that village (null = unknown). */
  dist?: number | null;
  qty: number;
  /** Quality grade / wear of one unique piece (qty is then 1). */
  g?: number;
  dur?: number;
}
export interface FindGroup {
  item: string;
  hits: FindHit[];
  /** Everything the family holds of it (bag + saddlebag + boxes; goods on sale are listed but counted separately). */
  total: number;
}

export const FIND_MIN_CHARS = 2;
export const FIND_MAX_ITEMS = 6;

const norm = (s: string): string => s.toLowerCase().replace(/ё/g, 'е').replace(/[_\s]+/g, ' ').trim();

/** Item ids whose id or any given name contains the query (exact-name matches first, then by id). */
export function matchItems(query: string, names: (id: string) => string[]): string[] {
  const q = norm(query);
  if (q.length < FIND_MIN_CHARS) return [];
  const out: Array<{ id: string; rank: number }> = [];
  for (const id of Object.keys(ITEMS)) {
    const hay = [id, ...names(id)].map(norm);
    if (hay.some((h) => h === q)) out.push({ id, rank: 0 });
    else if (hay.some((h) => h.startsWith(q))) out.push({ id, rank: 1 });
    else if (hay.some((h) => h.includes(q))) out.push({ id, rank: 2 });
  }
  out.sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
  return out.slice(0, FIND_MAX_ITEMS).map((x) => x.id);
}

/** Who holds what matches `query`, per matching item. Members are the active player plus everyone in `state.players`. */
export function findItems(state: GameState, query: string, names: (id: string) => string[]): FindGroup[] {
  const ids = matchItems(query, names);
  if (!ids.length) return [];
  const want = new Set(ids);
  const members = Object.keys(state.players ?? {});
  if (!members.includes(state.activeId)) members.unshift(state.activeId);
  const groups = new Map<string, FindGroup>(ids.map((id) => [id, { item: id, hits: [], total: 0 }]));
  const add = (item: string, hit: FindHit, counts: boolean) => {
    const g = groups.get(item);
    if (!g) return;
    g.hits.push(hit);
    if (counts) g.total += hit.qty;
  };
  for (const pid of members) {
    const a = acct(state, pid);
    if (!a) continue;
    // bag: unique pieces one by one, plain units summed
    const plain = new Map<string, number>();
    for (const r of (a.inventory ?? []) as InvStack[]) {
      if (!want.has(r.id) || r.qty <= 0) continue;
      if (r.uid !== undefined) add(r.id, { pid, where: 'bag', qty: 1, g: r.g ?? 0, dur: r.dur }, true);
      else plain.set(r.id, (plain.get(r.id) ?? 0) + r.qty);
    }
    for (const [item, qty] of plain) add(item, { pid, where: 'bag', qty }, true);
    const v = storageView(state, pid);
    for (const x of v.saddlebag?.items ?? []) if (want.has(x.item) && x.qty > 0) add(x.item, { pid, where: 'saddlebag', qty: x.qty }, true);
    for (const r of v.villages) {
      const sum = new Map<string, FindHit>();
      for (const l of r.waiting) {
        if (!want.has(l.item) || l.qty <= 0) continue;
        if (l.g !== undefined) add(l.item, { pid, where: 'box', village: r.v, dist: r.dist, qty: l.qty, g: l.g, dur: l.dur }, true);
        else {
          const h = sum.get(l.item) ?? { pid, where: 'box' as const, village: r.v, dist: r.dist, qty: 0 };
          h.qty += l.qty;
          sum.set(l.item, h);
        }
      }
      for (const [item, h] of sum) add(item, h, true);
      for (const o of r.onSale) if (want.has(o.item) && o.qty > 0) add(o.item, { pid, where: 'sale', village: r.v, dist: r.dist, qty: o.qty, g: o.g }, false);
    }
  }
  return ids.map((id) => groups.get(id)!);
}
