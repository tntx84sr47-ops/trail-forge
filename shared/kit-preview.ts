/**
 * Read-only preview of `placeKit` (shared/blueprints.ts): the same rules, per piece, without touching the state.
 * The client draws it (which block is red and why); the server still decides on `buildKit`. Parity with placeKit is a test.
 */
import { blueprintCost, piecesAt, BLUEPRINTS } from './blueprints.ts';
import { placementSupported } from './building.ts';
import type { BuildMat, ItemId } from './data.ts';
import { itemQty } from './inventory.ts';
import { nearLandmark } from './rights.ts';
import type { GameState, PlacedBuild } from './types.ts';

export type KitReason = 'unknown' | 'cost' | 'overlap' | 'water' | 'landmark' | 'no_support';

export interface KitPiecePreview {
  id: string;
  x: number;
  z: number;
  /** Absent when the piece is fine. */
  reason?: Exclude<KitReason, 'unknown' | 'cost'>;
}

export interface KitPreview {
  ok: boolean;
  /** What placeKit would answer: cost first, then the first failing piece in blueprint order. */
  reason?: KitReason;
  pieces: KitPiecePreview[];
  cost: Partial<Record<ItemId, number>>;
  /** Items the bag lacks (qty missing). */
  missing: Partial<Record<ItemId, number>>;
  /** Highest minus lowest ground under the pieces (m): a hint for "uneven". */
  relief: number;
}

export function previewKit(
  state: GameState,
  id: string,
  x: number,
  z: number,
  rot: number,
  mat: BuildMat,
  ctx: { heightAt: (x: number, z: number) => number; waterLevel: number },
): KitPreview {
  if (!BLUEPRINTS[id]) return { ok: false, reason: 'unknown', pieces: [], cost: {}, missing: {}, relief: 0 };
  const cost = blueprintCost(id, mat);
  const missing: Partial<Record<ItemId, number>> = {};
  for (const [k, v] of Object.entries(cost)) {
    const lack = (v ?? 0) - itemQty(state.inventory, k as ItemId);
    if (lack > 0) missing[k as ItemId] = lack;
  }
  const sx = Math.round(x / 2) * 2;
  const sz = Math.round(z / 2) * 2;
  const trial: PlacedBuild[] = [...state.builds];
  const pieces: KitPiecePreview[] = [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of piecesAt(id, sx, sz, rot)) {
    const y = ctx.heightAt(p.x, p.z);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
    let reason: KitPiecePreview['reason'];
    if (trial.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.2)) reason = 'overlap';
    else if (y < ctx.waterLevel + 0.5) reason = 'water';
    else if (nearLandmark(state, p.x, p.z)) reason = 'landmark';
    else if (!placementSupported(trial, p.id, p.x, y, p.z)) reason = 'no_support';
    pieces.push({ id: p.id, x: p.x, z: p.z, ...(reason ? { reason } : {}) });
    trial.push({ uid: `preview${pieces.length}`, id: p.id, mat, hp: 1, x: p.x, y, z: p.z, rot: p.rot } as PlacedBuild);
  }
  const bad = pieces.find((p) => p.reason);
  const reason: KitReason | undefined = Object.keys(missing).length ? 'cost' : bad?.reason;
  return { ok: !reason, ...(reason ? { reason } : {}), pieces, cost, missing, relief: pieces.length ? hi - lo : 0 };
}
