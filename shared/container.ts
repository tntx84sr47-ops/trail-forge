/**
 * W1 — ONE container type for chests/crates (and the adapter the family store and village stores use).
 * A container is a list of stacks `{id, qty}` (the same shape as the bag, so a `q` quality field can be added later
 * without touching call sites) with a cap on distinct stacks. Every move goes through `moveIn` / `moveOut`:
 * rights (`can`), reach, txId idempotency, change log. No other code touches `store.slots` directly.
 */
import type { GameState, InvStack, PlacedBuild } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addItem, itemQty, takeItem } from './inventory.ts';
import { can, logChange, type Act } from './rights.ts';
import { claimTx, txSeen } from './market.ts';

export interface Container {
  slots: InvStack[];
}
export const CONTAINER_SLOTS = 12;
export const CONTAINER_STACK_MAX = 999;
export const CONTAINER_REACH = 4.5;
/** Pieces that hold things. */
export const CONTAINER_IDS: ReadonlySet<string> = new Set(['crate']);

export type MoveResult = { ok: true } | { ok: false; reason: 'no_container' | 'far' | 'denied' | 'bad_item' | 'missing' | 'full' | 'dup' };

export const isContainer = (b: PlacedBuild): boolean => CONTAINER_IDS.has(b.id);

export function storeOf(b: PlacedBuild): Container {
  const s = (b.store ??= { slots: [] });
  return s;
}

export function contentsOf(b: PlacedBuild): InvStack[] {
  return b.store?.slots ?? [];
}

function put(c: Container, id: ItemId, qty: number): boolean {
  const row = c.slots.find((r) => r.id === id);
  if (row) {
    if (row.qty + qty > CONTAINER_STACK_MAX) return false;
    row.qty += qty;
    return true;
  }
  if (c.slots.length >= CONTAINER_SLOTS || qty > CONTAINER_STACK_MAX) return false;
  c.slots.push({ id, qty });
  return true;
}

function take(c: Container, id: ItemId, qty: number): boolean {
  const row = c.slots.find((r) => r.id === id);
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) c.slots.splice(c.slots.indexOf(row), 1);
  return true;
}

function check(state: GameState, uid: string, act: Act): { b: PlacedBuild } | { fail: MoveResult } {
  const b = state.builds.find((x) => x.uid === uid);
  if (!b || !isContainer(b)) return { fail: { ok: false, reason: 'no_container' } };
  const p = state.player.position;
  if (Math.hypot(b.x - p.x, b.z - p.z) > CONTAINER_REACH) return { fail: { ok: false, reason: 'far' } };
  if (!can(state, state.activeId, act, b)) return { fail: { ok: false, reason: 'denied' } };
  return { b };
}

/** Active player's bag → container. */
export function moveIn(state: GameState, uid: string, item: string, qty: number, txId?: string): MoveResult {
  const n = Math.floor(qty);
  if (!(item in ITEMS) || !(n > 0)) return { ok: false, reason: 'bad_item' };
  const r = check(state, uid, 'store_put');
  if ('fail' in r) return r.fail;
  if (txSeen(state, txId)) return { ok: false, reason: 'dup' };
  if (itemQty(state.inventory, item as ItemId) < n) return { ok: false, reason: 'missing' };
  const c = storeOf(r.b);
  // Dry run so a full container never loses the items.
  const probe: Container = { slots: c.slots.map((s) => ({ ...s })) };
  if (!put(probe, item as ItemId, n)) return { ok: false, reason: 'full' };
  claimTx(state, txId);
  takeItem(state.inventory, item as ItemId, n);
  put(c, item as ItemId, n);
  if (r.b.owner && r.b.owner !== state.activeId) logChange(state, state.activeId, 'put', r.b.id, `${item}×${n}`);
  return { ok: true };
}

/** Container → active player's bag. */
export function moveOut(state: GameState, uid: string, item: string, qty: number, txId?: string): MoveResult {
  const n = Math.floor(qty);
  if (!(item in ITEMS) || !(n > 0)) return { ok: false, reason: 'bad_item' };
  const r = check(state, uid, 'store_take');
  if ('fail' in r) return r.fail;
  if (txSeen(state, txId)) return { ok: false, reason: 'dup' };
  const c = storeOf(r.b);
  if ((c.slots.find((s) => s.id === item)?.qty ?? 0) < n) return { ok: false, reason: 'missing' };
  claimTx(state, txId);
  take(c, item as ItemId, n);
  addItem(state.inventory, item as ItemId, n);
  if (r.b.owner && r.b.owner !== state.activeId) logChange(state, state.activeId, 'take', r.b.id, `${item}×${n}`);
  return { ok: true };
}

/** Old or damaged saves: drop unknown access levels and broken stacks so every later rule can trust the shape. */
export function migrateBuilds(state: GameState): void {
  for (const b of state.builds) {
    if (b.access !== undefined && b.access !== 'personal' && b.access !== 'family' && b.access !== 'public') delete b.access;
    if (b.store) {
      const seen = new Set<string>();
      b.store.slots = (Array.isArray(b.store.slots) ? b.store.slots : []).filter((s) => {
        const ok = s && s.id in ITEMS && Number.isFinite(s.qty) && s.qty > 0 && !seen.has(s.id);
        if (ok) {
          seen.add(s.id);
          s.qty = Math.min(CONTAINER_STACK_MAX, Math.floor(s.qty));
        }
        return ok;
      }).slice(0, CONTAINER_SLOTS);
      if (!isContainer(b) && !b.store.slots.length) delete b.store;
    }
  }
}

/** A piece is demolished: whatever was inside goes to whoever tore it down (never vanishes). */
export function spillTo(inv: InvStack[], b: PlacedBuild): void {
  for (const s of b.store?.slots ?? []) addItem(inv, s.id, s.qty);
  if (b.store) b.store.slots = [];
}
