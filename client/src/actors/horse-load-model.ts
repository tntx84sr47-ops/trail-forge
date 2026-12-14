/**
 * GFX-12 (ITEMS/GFX): the horse carries its load. The heaviest plain goods in a horse's saddlebag stash
 * (`HorseState.bag`, G157) ride as a strapped bundle on the croup behind the saddle: logs across the croup, stacks of
 * planks / ingots / bricks, pairs of sacks, stones. Same shapes, colours and kg curve as the hero's back load (GFX-9),
 * so a player reads both the same way. Pure model, without three: positions in the horse body group's own space
 * (+x forward, y up, z sideways; the croup top is ~1.69 m at x −0.67 — render/gfx/horse-anatomy-model.ts).
 */
import { lookOf, type GoodsShape } from '../world/store-goods-model.ts';
import { loadKinds, loadPiecesFor, MAX_LOAD_PIECES, type LoadPiece } from './carry-load-model.ts';

type Row = { id: string; qty: number; g?: number; dur?: number; uid?: string };

/** Two columns on the croup, front then back (x in horse space). */
export const HORSE_LOAD_COLS = [-0.6, -0.82] as const;
/** The bundle stays this low above the croup: higher, it would hide the rider from the play camera. */
export const HORSE_LOAD_H = 0.42;
/** Top of the bedroll the tack art straps behind the saddle when saddlebags are worn (x −0.55, y 1.72, r 0.085). */
export const BEDROLL_TOP = 1.805;

/** Dark leather of the lashing straps. */
export const STRAP = 0x4a3020;

const SCALE: Record<GoodsShape, number> = { log: 1.35, block: 1.2, sack: 1.25, stone: 1.3 };
/** Height step of one row in a column (a little under the piece's height, so rows settle into each other). */
const STEP: Record<GoodsShape, number> = { log: 0.17, block: 0.1, sack: 0.16, stone: 0.12 };
/** Sacks and stones ride two to a row, one on each side of the spine. */
const PAIRED = (s: GoodsShape) => s === 'sack' || s === 'stone';

/** Croup top (y) at x, from the anatomy keys (−0.36 → 1.635, −0.67 → 1.69, −0.91 → 1.57); a bit inside the coat. */
export function croupTop(x: number): number {
  const k: [number, number][] = [
    [-0.36, 1.635],
    [-0.67, 1.69],
    [-0.91, 1.57],
  ];
  if (x >= k[0]![0]) return k[0]![1] - 0.02;
  for (let i = 1; i < k.length; i++) {
    const [x0, y0] = k[i - 1]!, [x1, y1] = k[i]!;
    if (x >= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0) - 0.02;
  }
  return k[k.length - 1]![1] - 0.02;
}

/**
 * The bundle: up to 6 pieces (2 kinds), filled row by row over both columns, the heaviest kind first. `saddlebags` = the
 * horse wears saddlebags (its bedroll lifts the front column).
 */
export function horseLoadLayout(bag: ReadonlyArray<Row> | undefined, saddlebags: boolean): LoadPiece[] {
  const kinds = loadKinds(bag ?? []).slice(0, 2);
  const want = kinds.map(([, kg]) => loadPiecesFor(kg));
  if (want.length === 2 && want[0]! + want[1]! > MAX_LOAD_PIECES) {
    want[1] = Math.min(want[1]!, Math.max(1, MAX_LOAD_PIECES - Math.min(want[0]!, 4)));
    want[0] = MAX_LOAD_PIECES - want[1]!;
  }
  if (want.length === 2 && want[1]! > 0) {
    // Keep a row under HORSE_LOAD_H in each column for the second kind on top.
    const first = lookOf(kinds[0]![0])![0], second = lookOf(kinds[1]![0])![0];
    const rows = Math.floor((HORSE_LOAD_H - STEP[second] + 1e-9) / STEP[first]);
    want[0] = Math.min(want[0]!, Math.max(1, rows * HORSE_LOAD_COLS.length * (PAIRED(first) ? 2 : 1)));
  }
  const base = HORSE_LOAD_COLS.map((x, c) => (c === 0 && saddlebags ? Math.max(croupTop(x), BEDROLL_TOP - 0.03) : croupTop(x)));
  const h = [0, 0];
  const out: LoadPiece[] = [];
  for (const [k, [id]] of kinds.entries()) {
    const [shape, color] = lookOf(id)!;
    let left = want[k]!;
    while (left > 0) {
      const c = h[0]! <= h[1]! ? 0 : 1;
      if (h[c]! + STEP[shape] > HORSE_LOAD_H + 1e-9) break;
      const pair = PAIRED(shape) ? Math.min(2, left) : 1;
      for (let p = 0; p < pair; p++) {
        const j = (((out.length + 1) * 7919) % 13) / 13 - 0.5; // fixed jitter per slot
        out.push({
          shape,
          color,
          x: HORSE_LOAD_COLS[c]! + j * 0.03,
          y: base[c]! + h[c]! + STEP[shape] / 2,
          z: pair === 2 ? (p ? 0.13 : -0.13) : j * 0.03,
          // Logs and planks lie across the horse (their long axis is x in the base shape → turn it onto z).
          ry: shape === 'log' || shape === 'block' ? Math.PI / 2 + j * 0.12 : j * 0.8,
          rz: shape === 'log' ? j * 0.08 : 0,
          s: SCALE[shape],
        });
      }
      left -= pair;
      h[c]! += STEP[shape];
    }
  }
  // Lashing: two dark leather straps over the top of each loaded column (without them the goods just "lie" on the horse).
  if (out.length) {
    for (const [c, x] of HORSE_LOAD_COLS.entries()) {
      if (!h[c]) continue;
      for (const z of [-0.15, 0.15]) {
        out.push({ shape: 'block', color: STRAP, x, y: base[c]! + h[c]! + 0.012, z, ry: 0, rz: 0, s: 1, sv: [1.15, 0.25, 0.3] });
      }
    }
  }
  return out;
}

/** Same bundle → same key (the view rebuilds its merged mesh only when the key changes). */
export function horseLoadKey(bag: ReadonlyArray<Row> | undefined, saddlebags: boolean): string {
  return (saddlebags ? 'S|' : '-|') + loadKinds(bag ?? []).slice(0, 2).map(([id, kg]) => `${id}:${loadPiecesFor(kg)}`).join(',');
}
