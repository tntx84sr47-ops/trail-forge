/**
 * TF_TEST only (node-server `/tf-test/give`): put an item into a player's bag for hub e2e.
 * Without `uid`: a plain stack (as before). With `uid`: one unique graded row (`g`, optional `dur`, `by`), the same
 * shape ITEMS uses (shared/inventory.ts putUnique). A uid that already exists ANYWHERE in the world (any bag, crate,
 * parcel, order) is refused, so the I2 invariant checker never sees a duplicate made by a test.
 * Never reachable in production (node-server only calls it when TF_TEST=1).
 */
import { addItem, type ItemId } from '../../shared/index.ts';
import { putUnique } from '../../shared/inventory.ts';
import type { GameState, InvStack } from '../../shared/types.ts';

export type GiveResult = { ok: true } | { ok: false; reason: 'no_player' | 'bad_item' | 'dup' | 'bad_uid' };

export function testGive(st: GameState, id: string, q: URLSearchParams): GiveResult {
  if (!st.players[id]) return { ok: false, reason: 'no_player' };
  const inv = id === st.activeId ? st.inventory : st.slices[id]!.inventory;
  const item = q.get('item');
  if (!item) return { ok: false, reason: 'bad_item' };
  const uid = q.get('uid');
  if (uid === null) {
    addItem(inv, item as ItemId, +(q.get('qty') ?? 1));
    return { ok: true };
  }
  if (!/^[A-Za-z0-9_:-]{1,40}$/.test(uid)) return { ok: false, reason: 'bad_uid' };
  if (JSON.stringify(st).includes(`"uid":"${uid}"`)) return { ok: false, reason: 'dup' };
  const g = Math.max(0, Math.min(4, Math.round(+(q.get('g') ?? 0)) || 0)) as 0 | 1 | 2 | 3 | 4;
  const row: InvStack = { id: item as ItemId, qty: 1, uid, g };
  if (q.has('dur') && Number.isFinite(+q.get('dur')!)) row.dur = Math.max(0, +q.get('dur')!);
  if (q.get('by')) row.by = q.get('by')!.slice(0, 40);
  return putUnique(inv, row) ? { ok: true } : { ok: false, reason: 'dup' };
}
