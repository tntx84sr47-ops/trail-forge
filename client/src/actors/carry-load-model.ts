/**
 * GFX-9 (ITEMS/GFX): what the player carries shows on the back. The heaviest plain goods in the bag (by kg, weight.ts) are
 * strapped behind the backpack, or straight on the back without one: logs across the shoulders, planks/ingots/bricks as a
 * stack, sacks of food or fibre, stones. 0–6 pieces on a log curve of the kg; the second-heaviest kind tops the bundle.
 * Tools, gear and graded or durable rows never show. Pure model, without three: socket-local positions in the hero's
 * torso space (the `gear-bag` socket: +y up from the hip, −z behind the back).
 */
import { unitWeight } from '@shared/weight.ts';
import { lookOf, type GoodsShape } from '../world/store-goods-model.ts';

/** `sv` = per-axis scale (crate parts of a trade pack); when absent, the uniform `s`. */
export type LoadPiece = { shape: GoodsShape; color: number; x: number; y: number; z: number; ry: number; rz: number; s: number; sv?: [number, number, number] };
type Row = { id: string; qty: number; g?: number; dur?: number; uid?: string };

/** Pieces for a kind that weighs `kg`: none under 4 kg, 3 at 10 kg, 6 from 40 kg on. */
export function loadPiecesFor(kg: number): number {
  if (!(kg >= 4)) return 0;
  return Math.max(1, Math.min(6, Math.round(1 + 1.6 * Math.log2(kg / 4))));
}

export const MAX_LOAD_PIECES = 6;

/** Plain goods with a look, heaviest first (ties by id), as [id, kg]. */
export function loadKinds(inv: ReadonlyArray<Row>): [string, number][] {
  const kg = new Map<string, number>();
  for (const r of inv) {
    if (r.uid !== undefined || r.g !== undefined || r.dur !== undefined || !lookOf(r.id)) continue;
    kg.set(r.id, (kg.get(r.id) ?? 0) + unitWeight(r.id) * r.qty);
  }
  return [...kg].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

/** Size of a piece on the back: logs reach past the pack's 0.34 m width, sacks are full sacks. */
const SCALE: Record<GoodsShape, number> = { log: 1.35, block: 1.2, sack: 1.25, stone: 1.3 };
/** Height step of one piece in the bundle. */
const STEP: Record<GoodsShape, number> = { log: 0.115, block: 0.11, sack: 0.16, stone: 0.11 };
/** The bundle stops at the shoulders (torso space): above it, it would hide the head from the play camera. */
export const LOAD_TOP = 0.92;

/**
 * The bundle: the heaviest kind fills from the bottom (up to 5 pieces when a second kind is there), the second kind on
 * top. `bag` = a backpack is worn (the bundle sits behind it, z −0.5; without one it rests on the back, z −0.3).
 */
export function loadLayout(inv: ReadonlyArray<Row>, bag: boolean): LoadPiece[] {
  const kinds = loadKinds(inv).slice(0, 2);
  const want = kinds.map(([, kg]) => loadPiecesFor(kg));
  if (want.length === 2 && want[0]! + want[1]! > MAX_LOAD_PIECES) {
    want[1] = Math.min(want[1]!, Math.max(1, MAX_LOAD_PIECES - Math.min(want[0]!, 5)));
    want[0] = MAX_LOAD_PIECES - want[1]!;
  }
  const out: LoadPiece[] = [];
  const z0 = bag ? -0.5 : -0.3;
  let y = bag ? 0.2 : 0.26;
  if (want.length === 2 && want[1]! > 0) {
    // Keep room under LOAD_TOP for at least one piece of the second kind on top.
    const second = lookOf(kinds[1]![0])![0];
    const first = lookOf(kinds[0]![0])![0];
    const rows = Math.floor((LOAD_TOP - y - STEP[second] + 1e-9) / STEP[first]);
    const perRow = first === 'sack' || first === 'stone' ? 2 : 1;
    want[0] = Math.min(want[0]!, Math.max(1, rows * perRow));
  }
  for (const [k, [id]] of kinds.entries()) {
    const [shape, color] = lookOf(id)!;
    for (let i = 0; i < want[k]! && y + STEP[shape] <= LOAD_TOP; i++) {
      const j = (((out.length + 1) * 7919) % 13) / 13 - 0.5; // fixed jitter per slot
      const side = shape === 'sack' || shape === 'stone' ? (out.length % 2 ? 0.09 : -0.09) : 0;
      out.push({
        shape,
        color,
        x: side + j * 0.02,
        y: y + STEP[shape] / 2,
        z: z0 - (shape === 'sack' ? 0.04 : 0) + j * 0.015,
        ry: shape === 'log' ? j * 0.12 : j * 0.8,
        rz: shape === 'log' ? j * 0.1 : 0,
        s: SCALE[shape],
      });
      if (!side || out.length % 2 === 0) y += STEP[shape];
    }
  }
  return out;
}

/** Same bundle → same key (the view rebuilds its one merged mesh only when the key changes). */
export function loadKey(inv: ReadonlyArray<Row>, bag: boolean): string {
  return (bag ? 'B|' : '-|') + loadKinds(inv).slice(0, 2).map(([id, kg]) => `${id}:${loadPiecesFor(kg)}`).join(',');
}
