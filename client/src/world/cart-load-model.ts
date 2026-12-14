/**
 * GFX-14 (ITEMS/GFX): the cart shows its load. The family cart (placed 'cart' build, size 2.2 × 1.2 × 1.4 m, the model
 * runs along its local x; `state.cart.cargo`, up to CART_CAPACITY items) always looked empty. Now its goods lie in the
 * bed: a grid of 3 cells along the bed × 3 across, up to 2 layers inside the side boards, then a heaped top row — logs
 * along the bed, plank / ingot / brick stacks, sacks, stones (same shapes and colours as every other goods view).
 * Pure model, without three: positions in the cart build's own space (origin = the build's centre, y up; the drawn cart
 * mesh sits at build y + 0.6, its bed top at local y 0.042 and the side boards' tops at 0.468).
 */
import { lookOf, type GoodsShape } from './store-goods-model.ts';
import { loadKinds, type LoadPiece } from '../actors/carry-load-model.ts';

type Cargo = Readonly<Partial<Record<string, number>>>;

/** Bed floor and side board top, in the build's local space (builds.ts makeBoxes 'cart', h = 1.2). */
export const BED_Y = 0.042;
export const BOARD_TOP = 0.468;
/** Cell centres: 3 along the bed (x), 3 across it (z). */
export const CELL_X = [-0.58, 0.02, 0.62] as const;
export const CELL_Z = [-0.23, 0, 0.23] as const;
/** Layers: two inside the boards, the third heaped just over them (only the middle row across). */
export const LAYER = 0.17;
export const MAX_CART_PIECES = 21;

const SCALE: Record<GoodsShape, number> = { log: 1.6, block: 1.5, sack: 1.2, stone: 1.35 };

/** Pieces for a kind that weighs `kg`: none under 4 kg, ~10 at 64 kg (a full cart of wood), at most 18. */
export function cartPiecesFor(kg: number): number {
  if (!(kg >= 4)) return 0;
  return Math.max(1, Math.min(18, Math.round(1 + 2.2 * Math.log2(kg / 4))));
}

/**
 * Slot order. One kind (`bySection` false): the bottom layer front to back and side to side, then the second layer,
 * then a heaped middle row — the load spreads over the bed. Several kinds (`bySection` true): section by section along
 * the bed, each section bottom then top, so every kind keeps its own part of the bed and shows from above (layer-first,
 * the heaviest kind would lie hidden under the others).
 */
export function cartSlots(bySection = false): { x: number; y: number; z: number; top: boolean }[] {
  const out: { x: number; y: number; z: number; top: boolean }[] = [];
  const at = (x: number, l: number, z: number) => out.push({ x, y: BED_Y + LAYER * (l + 0.5), z, top: false });
  if (bySection) {
    for (const x of CELL_X) {
      for (let l = 0; l < 2; l++) for (const z of CELL_Z) at(x, l, z);
      out.push({ x, y: BED_Y + LAYER * 2.4, z: 0, top: true });
    }
    return out;
  }
  for (let l = 0; l < 2; l++) for (const x of CELL_X) for (const z of CELL_Z) at(x, l, z);
  for (const x of CELL_X) out.push({ x, y: BED_Y + LAYER * 2.4, z: 0, top: true });
  return out;
}

/** The load: up to 3 kinds by weight, each taking its share of the 21 slots (heaviest first, at least 1 each). */
export function cartLoadLayout(cargo: Cargo | undefined): LoadPiece[] {
  const rows = Object.entries(cargo ?? {}).filter(([, q]) => (q ?? 0) > 0).map(([id, qty]) => ({ id, qty: qty as number }));
  const kinds = loadKinds(rows).slice(0, 3);
  const want = kinds.map(([, kg]) => cartPiecesFor(kg));
  let total = want.reduce((a, b) => a + b, 0);
  while (total > MAX_CART_PIECES) {
    const k = want.indexOf(Math.max(...want));
    want[k]!--;
    total--;
  }
  const slots = cartSlots(kinds.length > 1);
  const out: LoadPiece[] = [];
  let s = 0;
  for (const [k, [id]] of kinds.entries()) {
    const [shape, color] = lookOf(id)!;
    for (let i = 0; i < want[k]! && s < slots.length; i++, s++) {
      const p = slots[s]!;
      const j = (((s + 1) * 7919) % 13) / 13 - 0.5; // fixed jitter per slot
      out.push({
        shape,
        color,
        x: p.x + j * 0.06,
        y: p.y,
        z: p.z + j * 0.03,
        // logs and planks lie along the bed (their base shapes run along x); sacks and stones turn freely
        ry: shape === 'log' || shape === 'block' ? j * 0.1 : j * 1.2,
        rz: shape === 'log' ? j * 0.05 : 0,
        s: SCALE[shape],
      });
    }
  }
  return out;
}

/** Same load → same key (the view rebuilds its merged mesh only when the key changes). */
export function cartLoadKey(cargo: Cargo | undefined): string {
  const rows = Object.entries(cargo ?? {}).filter(([, q]) => (q ?? 0) > 0).map(([id, qty]) => ({ id, qty: qty as number }));
  return loadKinds(rows).slice(0, 3).map(([id, kg]) => `${id}:${cartPiecesFor(kg)}`).join(',');
}
