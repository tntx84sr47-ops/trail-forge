/**
 * G05 pure helpers: row identity, mass and rows, categories, filter and sort, and the transfer simulation that drives the
 * capacity preview. The server answer to `transfer` always wins; a test keeps the preview and the lab authority aligned.
 */
import { unitWeight } from '../../../shared/weight.ts';
import itemsJson from '../../../data/items.json';
import en from '../i18n/en.json';
import ru from '../i18n/ru.json';
import type { Lang, StLeft, StMove, StPlace, StReason, StRow } from './dto.ts';

const ITEM_DEFS = (itemsJson as unknown as { items: Record<string, { icon?: string; tool?: boolean; stack?: number }> }).items;

export const isUnique = (r: { uid?: string; dur?: number }): boolean => r.uid !== undefined || r.dur !== undefined;
export const rowKey = (r: { itemId: string; g?: number; uid?: string; dur?: number }): string => (r.uid !== undefined ? `u:${r.uid}` : `${r.itemId}|${r.g ?? 0}`);
export const moveKey = (m: StMove): string => (m.uid !== undefined ? `u:${m.uid}` : `${m.itemId}|${m.g ?? 0}`);
export const rowMove = (r: StRow, qty = r.qty): StMove => ({ itemId: r.itemId, ...(r.g !== undefined ? { g: r.g } : {}), ...(r.uid !== undefined ? { uid: r.uid } : {}), qty: r.uid !== undefined ? 1 : qty });

export const rowKg = (r: StRow): number => unitWeight(r.itemId) * r.qty;
export const massOf = (rows: readonly StRow[]): number => rows.reduce((n, r) => n + rowKg(r), 0);
export const unitsOf = (rows: readonly StRow[]): number => rows.reduce((n, r) => n + r.qty, 0);

export type Category = 'all' | 'materials' | 'tools' | 'gear' | 'food';
export const CATEGORIES: Category[] = ['all', 'materials', 'tools', 'gear', 'food'];
const FOOD = new Set(['meat', 'bread', 'flour', 'jerky', 'feed', 'water_skin', 'bandage', 'vegetables']);
const GEAR = new Set(['cloth_hat', 'hide_vest', 'hide_pants', 'leather_gloves', 'trail_boots', 'ranger_bag']);
export function categoryOf(itemId: string): Exclude<Category, 'all'> {
  if (ITEM_DEFS[itemId]?.tool) return 'tools';
  if (GEAR.has(itemId)) return 'gear';
  if (FOOD.has(itemId)) return 'food';
  return 'materials';
}

export const itemIcon = (id: string): string => ITEM_DEFS[id]?.icon ?? '▫';
export const itemName = (id: string, lang: Lang): string => {
  const d = (lang === 'ru' ? ru : en) as Record<string, string>;
  return d[`item.${id}`] ?? d[`cart.item.${id}`] ?? id;
};

export type SortKey = 'name' | 'qty' | 'mass';
export interface Filter {
  q: string;
  cat: Category;
  sort: SortKey;
}
export function visibleRows(rows: readonly StRow[], f: Filter, lang: Lang, nameOf: (id: string, l: Lang) => string = itemName): StRow[] {
  const q = f.q.trim().toLowerCase();
  const out = rows.filter((r) => (f.cat === 'all' || categoryOf(r.itemId) === f.cat) && (!q || nameOf(r.itemId, lang).toLowerCase().includes(q) || nameOf(r.itemId, lang === 'ru' ? 'en' : 'ru').toLowerCase().includes(q) || r.itemId.includes(q) || (r.uid ?? '').toLowerCase().includes(q)));
  const cmp: Record<SortKey, (a: StRow, b: StRow) => number> = {
    name: (a, b) => nameOf(a.itemId, lang).localeCompare(nameOf(b.itemId, lang), lang) || (b.g ?? 0) - (a.g ?? 0) || (a.uid ?? '').localeCompare(b.uid ?? ''),
    qty: (a, b) => b.qty - a.qty || a.itemId.localeCompare(b.itemId),
    mass: (a, b) => rowKg(b) - rowKg(a) || a.itemId.localeCompare(b.itemId),
  };
  return [...out].sort(cmp[f.sort]);
}

export interface PlaceUse {
  rows: number;
  rowsCap: number;
  kg: number;
  massCap?: number;
  units: number;
}
export const useOf = (p: Pick<StPlace, 'rows' | 'rowsCap' | 'massCap'>): PlaceUse => ({ rows: p.rows.length, rowsCap: p.rowsCap, kg: massOf(p.rows), ...(p.massCap !== undefined ? { massCap: p.massCap } : {}), units: unitsOf(p.rows) });

const clone = (rows: readonly StRow[]): StRow[] => rows.map((r) => ({ ...r }));
const findRow = (rows: StRow[], m: StMove): StRow | undefined => rows.find((r) => (m.uid !== undefined ? r.uid === m.uid : r.uid === undefined && r.dur === undefined && r.itemId === m.itemId && (r.g ?? 0) === (m.g ?? 0)));

export interface TransferPlan {
  moved: StMove[];
  retained: StLeft[];
  fromRows: StRow[];
  toRows: StRow[];
}

/** Applies the moves in order. Units that do not fit stay in the source; nothing is lost; unique rows move whole. */
export function planTransfer(from: Pick<StPlace, 'rows' | 'canTake'>, to: Pick<StPlace, 'rows' | 'canPut' | 'rowsCap' | 'stackMax'>, moves: readonly StMove[]): TransferPlan {
  const src = clone(from.rows);
  const dst = clone(to.rows);
  const moved: StMove[] = [];
  const retained: StLeft[] = [];
  for (const m of moves) {
    const want = m.uid !== undefined ? 1 : Math.floor(m.qty);
    if (!(want > 0)) continue;
    const keep = (qty: number, reason: StReason): void => void retained.push({ move: { ...m, qty: want }, qty, reason });
    const row = findRow(src, m);
    if (!from.canTake) { keep(want, 'denied_take'); continue; }
    if (!row || row.qty <= 0) { keep(want, 'missing'); continue; }
    if (!to.canPut) { keep(want, 'denied_put'); continue; }
    const have = Math.min(want, row.qty);
    let take = 0;
    let why: StReason | null = null;
    if (m.uid !== undefined) {
      if (dst.length >= to.rowsCap) why = 'full_rows';
      else take = 1;
    } else {
      const into = findRow(dst, m);
      if (into) {
        take = Math.max(0, Math.min(have, to.stackMax - into.qty));
        if (take < have) why = 'stack_max';
      } else if (dst.length >= to.rowsCap) why = 'full_rows';
      else {
        take = Math.min(have, to.stackMax);
        if (take < have) why = 'stack_max';
      }
    }
    if (take > 0) {
      if (m.uid !== undefined) dst.push({ ...row });
      else {
        const into = findRow(dst, m);
        if (into) into.qty += take;
        else dst.push({ itemId: row.itemId, qty: take, ...(row.g !== undefined ? { g: row.g } : {}) });
      }
      row.qty -= take;
      if (row.qty <= 0) src.splice(src.indexOf(row), 1);
      moved.push({ ...m, qty: take });
    }
    const missing = want - have;
    if (missing > 0 && !why) why = 'missing';
    if (why && want - take > 0) keep(want - take, why);
  }
  return { moved, retained, fromRows: src, toRows: dst };
}

/** Largest quantity of ONE row that fits into the destination right now. */
export function fitsOf(from: Pick<StPlace, 'rows' | 'canTake'>, to: Pick<StPlace, 'rows' | 'canPut' | 'rowsCap' | 'stackMax'>, m: StMove): number {
  return planTransfer(from, to, [m]).moved.reduce((n, x) => n + x.qty, 0);
}

export const fmtN = (n: number, lang: Lang): string => Math.round(n).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');
export const fmtKg = (n: number, lang: Lang): string => n.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 1 });
