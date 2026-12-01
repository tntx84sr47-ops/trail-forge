import type { ItemId } from './data.ts';
import type { InvStack } from './types.ts';

export function addItem(inv: InvStack[], id: ItemId, qty: number) {
  const row = inv.find((r) => r.id === id);
  if (row) row.qty += qty;
  else inv.push({ id, qty });
}

export function takeItem(inv: InvStack[], id: ItemId, qty: number): boolean {
  const row = inv.find((r) => r.id === id);
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) inv.splice(inv.indexOf(row), 1);
  return true;
}

export function itemQty(inv: InvStack[], id: ItemId): number {
  return inv.find((r) => r.id === id)?.qty ?? 0;
}