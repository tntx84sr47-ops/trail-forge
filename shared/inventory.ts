import type { ItemId } from './data.ts';
import type { InvStack } from './types.ts';

export function addItem(inv: InvStack[], id: ItemId, qty: number) {
  const row = inv.find((r) => r.id === id && r.g === undefined && r.dur === undefined);
  if (row) row.qty += qty;
  else inv.push({ id, qty });
}

export function takeItem(inv: InvStack[], id: ItemId, qty: number): boolean {
  const row = inv.find((r) => r.id === id && r.g === undefined && r.dur === undefined);
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) inv.splice(inv.indexOf(row), 1);
  return true;
}

export function itemQty(inv: InvStack[], id: ItemId): number {
  return inv.find((r) => r.id === id && r.g === undefined && r.dur === undefined)?.qty ?? 0;
}

/** T-18: graded / durable rows. Plain add/take/itemQty above only see plain rows (no g, no dur), so old code never mixes grades. */
export function addGraded(inv: InvStack[], id: ItemId, g: 0 | 1 | 2 | 3 | 4, dur?: number) {
  if (dur !== undefined) {
    inv.push({ id, qty: 1, g, dur }); // durable items are unique rows, never merged
    return;
  }
  const row = inv.find((r) => r.id === id && (r.g ?? 0) === g && r.dur === undefined);
  if (row) row.qty += 1;
  else inv.push({ id, qty: 1, g });
}
