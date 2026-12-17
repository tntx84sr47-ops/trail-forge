/**
 * GFX-31 (ITEMS/GFX): an open stall looks like a shop. A player stall (LEAD G-3, shared/shops.ts) is a built crate opened
 * for business (`b.shop`), but in the world it looked like any other crate. Now an open stall stands under a canvas
 * awning on poles, and it grows with the G-5 tier the owner paid for:
 *  - Stall (0): plain undyed canvas on two back poles, a lean-to;
 *  - Shop (1): four poles, the canvas striped in the owner's colour, a hanging board at the front;
 *  - Emporium (2): wider and deeper, with a row of pennants along the front edge.
 * Closed (no `shop`): just the crate again. The GFX-7 goods heap on the crate stays as it is.
 * Pure model, without three: which builds are open stalls and the awning's pieces (crate-local boxes, origin on the
 * ground under the crate's centre, +z = front), read-only.
 */
import type { GameState, PlacedBuild } from '@shared/types.ts';
import { isContainer } from '@shared/container.ts';
import { tierOf } from '@shared/shops.ts';
import { tagColor } from './hub-crates-model.ts';

export type AwnPiece = { kind: 'post' | 'canvas' | 'stripe' | 'board' | 'flag'; x: number; y: number; z: number; w: number; h: number; d: number; rx?: number };
export type OpenStall = { uid: string; x: number; y: number; z: number; rot: number; tier: number; color: number };

/** Undyed canvas for a plain stall. */
export const CANVAS = 0xd9ccae;
/** Awning size per tier: width, depth (front to back), back and front heights (m above the ground). */
export const AWNING: readonly { w: number; d: number; back: number; front: number }[] = [
  { w: 1.5, d: 1.25, back: 2.05, front: 1.75 },
  { w: 1.9, d: 1.45, back: 2.25, front: 1.95 },
  { w: 2.5, d: 1.75, back: 2.45, front: 2.1 },
];
const POST = 0.07;

/** Open stalls within `near.r` of the focus (finished, open for business). */
export function openStalls(state: GameState, near?: { x: number; z: number; r: number }): OpenStall[] {
  const out: OpenStall[] = [];
  for (const b of state.builds ?? []) {
    const s = b as PlacedBuild & { shop?: unknown };
    if (!s.shop || !isContainer(b) || (b.stage && b.stage !== 'done')) continue;
    if (near && Math.hypot(b.x - near.x, b.z - near.z) > near.r) continue;
    out.push({ uid: b.uid, x: b.x, y: b.y, z: b.z, rot: b.rot ?? 0, tier: tierOf(b), color: tagColor(b.owner ?? b.uid) });
  }
  return out;
}

/** The awning's pieces for a tier (crate-local, +z front). */
export function awningPieces(tier: number): AwnPiece[] {
  const t = Math.max(0, Math.min(AWNING.length - 1, Math.floor(tier)));
  const { w, d, back, front } = AWNING[t];
  const p: AwnPiece[] = [];
  const zb = -d / 2;
  const zf = d / 2;
  for (const sx of [-1, 1]) p.push({ kind: 'post', x: (sx * w) / 2, y: back / 2, z: zb, w: POST, h: back, d: POST });
  if (t >= 1) for (const sx of [-1, 1]) p.push({ kind: 'post', x: (sx * w) / 2, y: front / 2, z: zf, w: POST, h: front, d: POST });
  // The canvas: one sloped sheet from the back top down to the front edge (a lean-to on two poles hangs a little lower).
  const drop = back - front;
  const rx = Math.atan2(drop, d);
  const len = Math.hypot(d, drop) + 0.12;
  p.push({ kind: 'canvas', x: 0, y: (back + front) / 2 + 0.03, z: 0, w: w + 0.16, h: 0.02, d: len, rx });
  if (t >= 1) {
    // Stripes in the owner's colour, laid on the canvas along the slope.
    const n = t >= 2 ? 5 : 3;
    const sw = (w + 0.16) / (2 * n + 1);
    for (let i = 0; i < n; i++) p.push({ kind: 'stripe', x: -(w + 0.16) / 2 + sw * (2 * i + 1.5), y: (back + front) / 2 + 0.045, z: 0, w: sw, h: 0.012, d: len, rx });
    // A board hanging under the front edge (the shop's sign).
    p.push({ kind: 'board', x: 0, y: front - 0.24, z: zf + 0.02, w: Math.min(0.9, w * 0.45), h: 0.26, d: 0.04 });
  }
  if (t >= 2) {
    // Pennants along the front edge.
    const k = 7;
    for (let i = 0; i < k; i++) p.push({ kind: 'flag', x: -w / 2 + (w * (i + 0.5)) / k, y: front - 0.08, z: zf + 0.06, w: 0.16, h: 0.2, d: 0.01 });
  }
  return p;
}

/** Change key: which stalls, where, at what tier and colour. */
export function awningKey(ss: ReadonlyArray<OpenStall>): string {
  return ss.map((s) => `${s.uid}@${s.x.toFixed(2)},${s.y.toFixed(2)},${s.z.toFixed(2)},${s.rot.toFixed(2)}:${s.tier}:${s.color}`).join('|');
}
