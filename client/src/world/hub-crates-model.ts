/**
 * GFX-28 (ITEMS/GFX): your goods wait at the hub. What a member bought on the exchange, or got back from a cancelled or
 * expired order (book.box[pid][hub]), and the gear waiting in their hub gear box (lotBox[pid][hub]: bought or returned
 * lots) are theirs only once claimed at that hub, but nothing showed it. Now a crate per member stands at the other end
 * of the GFX-26 table with a cloth tag in that member's colour and their goods heaped on it; gear waits wrapped in
 * canvas. Gone once claimed. Pure model, without three: who has what waiting where, and the tag colour.
 */
import type { GameState } from '@shared/types.ts';
import { layoutKey } from './store-goods-model.ts';

type Stack = { id: string; qty: number };
type Row = { id?: string; uid?: string };
type BoxBook = { box?: Record<string, Record<string, Record<string, number>>>; lotBox?: Record<string, Record<string, Row[]>> };

/** Crates beside one table (members with the most waiting first). */
export const CRATES_MAX = 4;
/** Gear rows wait wrapped in canvas (the goods look of a canvas bundle). */
export const GEAR_WRAP = 'canvas';
/** Cloth tag colours (one per member, by id): red, blue, green, yellow, purple, orange. */
export const TAG_COLORS: readonly number[] = [0xc23b2e, 0x2f62b8, 0x3f8f3a, 0xd9b52c, 0x7b4fa8, 0xd9772a];

export type Waiting = { pid: string; goods: Stack[]; color: number };

/** A stable colour per member id (the same on every phone). */
export function tagColor(pid: string): number {
  let h = 0;
  for (let i = 0; i < pid.length; i++) h = (h * 31 + pid.charCodeAt(i)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length];
}

/** Village and caravan accounts keep their stock elsewhere: only members' boxes are drawn. */
const isMember = (state: GameState, pid: string): boolean => pid === state.activeId || !!state.players?.[pid];

/** Members with something waiting at this hub, most waiting first, at most CRATES_MAX. */
export function waitingAt(state: GameState, hub: string): Waiting[] {
  const book = (state as { market?: { book?: BoxBook } }).market?.book;
  if (!book) return [];
  const by = new Map<string, Map<string, number>>();
  const add = (pid: string, id: string, q: number) => {
    if (!(q > 0) || !isMember(state, pid)) return;
    let m = by.get(pid);
    if (!m) by.set(pid, (m = new Map()));
    m.set(id, (m.get(id) ?? 0) + q);
  };
  for (const [pid, hubs] of Object.entries(book.box ?? {})) for (const [id, q] of Object.entries(hubs?.[hub] ?? {})) add(pid, id, Number(q));
  for (const [pid, hubs] of Object.entries(book.lotBox ?? {})) {
    const rows = hubs?.[hub];
    if (Array.isArray(rows) && rows.length) add(pid, GEAR_WRAP, rows.length);
  }
  const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  return [...by]
    .sort((a, b) => total(b[1]) - total(a[1]) || (a[0] < b[0] ? -1 : 1))
    .slice(0, CRATES_MAX)
    .map(([pid, m]) => ({
      pid,
      color: tagColor(pid),
      goods: [...m].map(([id, qty]) => ({ id, qty })).sort((a, b) => b.qty - a.qty || (a.id < b.id ? -1 : 1)),
    }));
}

/** Crate k's place along the table's long axis (table-local x), past the end opposite the GFX-27 rack. */
export function crateX(k: number, tableW: number): number {
  return -(tableW / 2 + 0.55 + k * 0.72);
}

/** Change key: who waits and what their goods look like. */
export function cratesKey(hub: string, ws: ReadonlyArray<Waiting>): string {
  return `${hub}:` + ws.map((w) => `${w.pid}<${layoutKey(w.goods)}>`).join('|');
}
