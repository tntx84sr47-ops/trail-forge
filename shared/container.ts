/**
 * W1 — ONE container type for chests/crates (and the adapter the family store and village stores use).
 * A container is a list of stacks `{id, qty}` (the same shape as the bag, so a `q` quality field can be added later
 * without touching call sites) with a cap on distinct stacks. Every move goes through `moveIn` / `moveOut`:
 * rights (`can`), reach, txId idempotency, change log. No other code touches `store.slots` directly.
 */
import type { GameState, InvStack, PlacedBuild } from './types.ts';
import { ITEMS, type ItemId } from './data.ts';
import { addGradedStack, addItem, findUid, gradedTotal, isGrade, itemQty, putUnique, takeGradedStack, takeItem, takeUid } from './inventory.ts';
import { can, logChange, type Act } from './rights.ts';
import { claimTx, txSeen } from './market.ts';
import { nativeStoreOf } from './npc-storage.ts';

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
// ==== LEAD begin ==== G-5 shop tiers: an upgraded stall has more shelves (+4 per tier, kept on the build after the stall closes)
export const SHELF_EXTRA = [0, 4, 8] as const;
export const slotsOf = (b: PlacedBuild): number => CONTAINER_SLOTS + (SHELF_EXTRA[Math.max(0, Math.min(2, Math.floor(Number((b as { shopLvl?: number }).shopLvl) || 0)))] ?? 0);
// ==== LEAD end ====

export function storeOf(b: PlacedBuild): Container {
  const s = (b.store ??= { slots: [] });
  return s;
}

export function contentsOf(b: PlacedBuild): InvStack[] {
  return b.store?.slots ?? [];
}

const plainRow = (r: InvStack) => r.uid === undefined && r.g === undefined && r.dur === undefined;

function put(c: Container, id: ItemId, qty: number, cap: number = CONTAINER_SLOTS): boolean {
  const row = c.slots.find((r) => r.id === id && plainRow(r));
  if (row) {
    if (row.qty + qty > CONTAINER_STACK_MAX) return false;
    row.qty += qty;
    return true;
  }
  if (c.slots.length >= cap || qty > CONTAINER_STACK_MAX) return false;
  c.slots.push({ id, qty });
  return true;
}

function take(c: Container, id: ItemId, qty: number): boolean {
  const row = c.slots.find((r) => r.id === id && plainRow(r));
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
  if (b.native) b.store = nativeStoreOf(state, b) ?? b.store; // I-C2: a village crate keeps its contents on the village building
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
  if (!put(probe, item as ItemId, n, slotsOf(r.b))) return { ok: false, reason: 'full' }; // ==== LEAD ==== G-5 cap
  claimTx(state, txId);
  takeItem(state.inventory, item as ItemId, n);
  put(c, item as ItemId, n, slotsOf(r.b));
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
  if ((c.slots.find((s) => s.id === item && plainRow(s))?.qty ?? 0) < n) return { ok: false, reason: 'missing' };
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
        const key = s ? (s.uid !== undefined ? `u:${s.uid}` : `${s.id}|${s.g ?? ''}|${s.dur ?? ''}`) : '';
        const ok = s && s.id in ITEMS && Number.isFinite(s.qty) && s.qty > 0 && !seen.has(key);
        if (ok) {
          seen.add(key);
          s.qty = s.uid !== undefined ? 1 : Math.min(CONTAINER_STACK_MAX, Math.floor(s.qty));
        }
        return ok;
      }).slice(0, slotsOf(b)); // ==== LEAD ==== G-5 an upgraded shelf keeps its extra rows on load
      if (!isContainer(b) && !b.store.slots.length) delete b.store;
    }
  }
}

/** A piece is demolished: whatever was inside goes to whoever tore it down (never vanishes). */
export function spillTo(inv: InvStack[], b: PlacedBuild): void {
  for (const s of b.store?.slots ?? []) {
    if (s.uid !== undefined) putUnique(inv, s);
    else if (s.g !== undefined || s.dur !== undefined) inv.push({ ...s });
    else addItem(inv, s.id, s.qty);
  }
  if (b.store) b.store.slots = [];
}

// ---------------------------------------------------------------------------------------------------------------- T-18 unique items

/** Bag → container for ONE unique item (uid, grade, durability, maker kept; own slot, never merged). Idempotent by txId. */
export function moveInUid(state: GameState, uid: string, itemUid: string, txId?: string): MoveResult {
  const r = check(state, uid, 'store_put');
  if ('fail' in r) return r.fail;
  if (txSeen(state, txId)) return { ok: false, reason: 'dup' };
  const row = findUid(state.inventory, itemUid);
  if (!row) return { ok: false, reason: 'missing' };
  const c = storeOf(r.b);
  if (c.slots.length >= slotsOf(r.b)) return { ok: false, reason: 'full' }; // ==== LEAD ==== G-5 cap
  if (c.slots.some((s) => s.uid === itemUid)) return { ok: false, reason: 'dup' };
  claimTx(state, txId);
  const moved = takeUid(state.inventory, itemUid)!;
  delete moved.eq;
  c.slots.push(moved);
  if (r.b.owner && r.b.owner !== state.activeId) logChange(state, state.activeId, 'put', r.b.id, `${moved.id}#${itemUid}`);
  return { ok: true };
}

/** Container → bag for ONE unique item. */
export function moveOutUid(state: GameState, uid: string, itemUid: string, txId?: string): MoveResult {
  const r = check(state, uid, 'store_take');
  if ('fail' in r) return r.fail;
  if (txSeen(state, txId)) return { ok: false, reason: 'dup' };
  const c = storeOf(r.b);
  if (!c.slots.some((s) => s.uid === itemUid)) return { ok: false, reason: 'missing' };
  if (findUid(state.inventory, itemUid)) return { ok: false, reason: 'dup' };
  claimTx(state, txId);
  const moved = takeUid(c.slots, itemUid)!;
  putUnique(state.inventory, moved);
  if (r.b.owner && r.b.owner !== state.activeId) logChange(state, state.activeId, 'take', r.b.id, `${moved.id}#${itemUid}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------- I9b graded stacks

/** Bag → container for a graded stack (crops): the grade travels with it; merges only with the same id and grade. */
export function moveInGraded(state: GameState, uid: string, item: string, g: unknown, qty: number, txId?: string): MoveResult {
  const n = Math.floor(qty);
  if (!(item in ITEMS) || !(n > 0) || !isGrade(g)) return { ok: false, reason: 'bad_item' };
  const r = check(state, uid, 'store_put');
  if ('fail' in r) return r.fail;
  if (txSeen(state, txId)) return { ok: false, reason: 'dup' };
  if (gradedTotal(state.inventory, item, g) < n) return { ok: false, reason: 'missing' };
  const c = storeOf(r.b);
  const have = gradedTotal(c.slots, item, g);
  if (have + n > CONTAINER_STACK_MAX || (!have && c.slots.length >= slotsOf(r.b))) return { ok: false, reason: 'full' }; // ==== LEAD ==== G-5 cap
  claimTx(state, txId);
  takeGradedStack(state.inventory, item, g, n);
  addGradedStack(c.slots, item, g, n);
  if (r.b.owner && r.b.owner !== state.activeId) logChange(state, state.activeId, 'put', r.b.id, `${item}@${g}×${n}`);
  return { ok: true };
}

/** Container → bag for a graded stack. */
export function moveOutGraded(state: GameState, uid: string, item: string, g: unknown, qty: number, txId?: string): MoveResult {
  const n = Math.floor(qty);
  if (!(item in ITEMS) || !(n > 0) || !isGrade(g)) return { ok: false, reason: 'bad_item' };
  const r = check(state, uid, 'store_take');
  if ('fail' in r) return r.fail;
  if (txSeen(state, txId)) return { ok: false, reason: 'dup' };
  const c = storeOf(r.b);
  if (gradedTotal(c.slots, item, g) < n) return { ok: false, reason: 'missing' };
  claimTx(state, txId);
  takeGradedStack(c.slots, item, g, n);
  addGradedStack(state.inventory, item, g, n);
  if (r.b.owner && r.b.owner !== state.activeId) logChange(state, state.activeId, 'take', r.b.id, `${item}@${g}×${n}`);
  return { ok: true };
}
