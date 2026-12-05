import type { ItemId } from './data.ts';
import type { InvStack } from './types.ts';

/** A plain stack row: no grade, no durability, no uid. Only these rows merge by id. */
const plain = (r: InvStack) => r.g === undefined && r.dur === undefined && r.uid === undefined;

export function addItem(inv: InvStack[], id: ItemId, qty: number) {
  const row = inv.find((r) => r.id === id && plain(r));
  if (row) row.qty += qty;
  else inv.push({ id, qty });
}

export function takeItem(inv: InvStack[], id: ItemId, qty: number): boolean {
  const row = inv.find((r) => r.id === id && plain(r));
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) inv.splice(inv.indexOf(row), 1);
  return true;
}

/** ITEMS E11: all plain units of `id` across every plain row (takeItem / itemQty see only the first row). */
export function plainTotal(inv: readonly InvStack[], id: string): number {
  let n = 0;
  for (const r of inv) if (r.id === id && plain(r)) n += r.qty;
  return n;
}

/** ITEMS E11: take `qty` plain units across ALL plain rows; all or nothing. (A bag can hold two plain rows of one item, e.g.
 *  after moving items between slots; checking the total and then takeItem from the first row duplicated goods.) */
export function takePlain(inv: InvStack[], id: string, qty: number): boolean {
  if (!(qty > 0) || plainTotal(inv, id) < qty) return false;
  let left = qty;
  for (let i = 0; i < inv.length && left > 0; ) {
    const r = inv[i]!;
    if (r.id === id && plain(r)) {
      const k = Math.min(r.qty, left);
      r.qty -= k;
      left -= k;
      if (r.qty <= 0) {
        inv.splice(i, 1);
        continue;
      }
    }
    i++;
  }
  return true;
}

export function itemQty(inv: InvStack[], id: ItemId): number {
  return inv.find((r) => r.id === id && plain(r))?.qty ?? 0;
}

/** T-18: graded / durable rows. Plain add/take/itemQty above only see plain rows (no g, no dur), so old code never mixes grades. */
export function addGraded(inv: InvStack[], id: ItemId, g: 0 | 1 | 2 | 3 | 4, dur?: number, uid?: string) {
  if (dur !== undefined || uid !== undefined) {
    const row: InvStack = { id, qty: 1, g };
    if (dur !== undefined) row.dur = dur;
    if (uid !== undefined) row.uid = uid;
    inv.push(row); // durable items are unique rows, never merged
    return;
  }
  const row = inv.find((r) => r.id === id && (r.g ?? 0) === g && r.dur === undefined && r.uid === undefined);
  if (row) row.qty += 1;
  else inv.push({ id, qty: 1, g });
}

/** I9b: a graded STACK row (crops): has a grade, no uid, no durability. Merges only with the same id and grade. */
const stackRow = (r: InvStack, id: string, g: number) => r.id === id && r.g === g && r.uid === undefined && r.dur === undefined;
export const isGrade = (g: unknown): g is 0 | 1 | 2 | 3 | 4 => typeof g === 'number' && Number.isInteger(g) && g >= 0 && g <= 4;
export function gradedTotal(inv: readonly InvStack[], id: string, g: number): number {
  let n = 0;
  for (const r of inv) if (stackRow(r, id, g)) n += r.qty;
  return n;
}
/** Take `qty` of the graded stack (id, g) across rows; all or nothing. */
export function takeGradedStack(inv: InvStack[], id: string, g: number, qty: number): boolean {
  if (!(qty > 0) || gradedTotal(inv, id, g) < qty) return false;
  let left = qty;
  for (let i = 0; i < inv.length && left > 0; ) {
    const r = inv[i]!;
    if (stackRow(r, id, g)) {
      const k = Math.min(r.qty, left);
      r.qty -= k;
      left -= k;
      if (r.qty <= 0) {
        inv.splice(i, 1);
        continue;
      }
    }
    i++;
  }
  return true;
}
export function addGradedStack(inv: InvStack[], id: string, g: 0 | 1 | 2 | 3 | 4, qty: number): void {
  const row = inv.find((r) => stackRow(r, id, g));
  if (row) row.qty += qty;
  else inv.push({ id: id as ItemId, qty, g });
}

// ---- T-18 unique instances (uid) ---------------------------------------------------------------------------------

export const isUnique = (r: InvStack): boolean => r.uid !== undefined;
export const findUid = (inv: readonly InvStack[], uid: string): InvStack | undefined => inv.find((r) => r.uid === uid);

/** Remove the row with this uid and return it whole (uid, grade, durability, maker all kept), or null. */
export function takeUid(inv: InvStack[], uid: string): InvStack | null {
  const i = inv.findIndex((r) => r.uid === uid);
  if (i < 0) return null;
  return inv.splice(i, 1)[0]!;
}

/** Put a unique row back exactly as it was (never merged). Refuses a duplicate uid: no dupes even on a replayed message. */
export function putUnique(inv: InvStack[], row: InvStack): boolean {
  if (row.uid === undefined || inv.some((r) => r.uid === row.uid)) return false;
  inv.push({ ...row, qty: 1 });
  return true;
}

/** Copy of a row that keeps every metadata field (deep enough for InvStack). */
export const cloneRow = (r: InvStack): InvStack => ({ ...r });

/** Bag rows after a transfer: unique rows always take their own slot. */
export function rowsAfter(inv: readonly InvStack[], addIds: readonly string[], removeIds: Record<string, number>, addUniq = 0, removeUniq: readonly string[] = []): number {
  const ids = new Set<string>(inv.filter((r) => !isUnique(r) && r.qty - (removeIds[r.id] ?? 0) > 0).map((r) => r.id));
  for (const id of addIds) ids.add(id);
  const uniq = inv.filter((r) => isUnique(r) && !removeUniq.includes(r.uid!)).length;
  return ids.size + uniq + addUniq;
}

/** All units of an id, whatever their grade/uid (plain + graded + unique rows). */
export const countItem = (inv: readonly InvStack[], id: string): number => inv.reduce((n, r) => (r.id === id ? n + r.qty : n), 0);
