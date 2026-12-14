/**
 * GFX-10 (ITEMS/GFX): the trade pack shows. A player hauling an ArcheAge-style trade pack (`state.market.packs[id]`,
 * market.ts) carries a wooden pack crate on a frame with shoulder straps, the goods of its key heaped on top. While a pack
 * is carried it replaces the GFX-9 bundle (one thing on the back). Pure model, without three: pieces in the hero's torso
 * space (`gear-bag` socket), built from GFX-7's four shapes (the block box is 0.22 × 0.09 × 0.13 m before scaling).
 */
import type { LoadPiece } from './carry-load-model.ts';
import { lookOf, YARD_LOOK } from '../world/store-goods-model.ts';

/** Trade key → the item whose look tops the pack: as the market names it (food = meat, STOCK_ITEM), tools as iron bars. */
export const PACK_LOOK: Readonly<Record<string, string>> = { ...YARD_LOOK, food: 'meat', tools: 'iron_rod' };

const WOOD = 0x8f6436;
const FRAME = 0x4b3421;
const STRAP = 0x3a2717;
const BLOCK = [0.22, 0.09, 0.13] as const;

/** Box of size w×h×d (m) from the block shape. */
function box(color: number, x: number, y: number, z: number, w: number, h: number, d: number): LoadPiece {
  return { shape: 'block', color, x, y, z, ry: 0, rz: 0, s: 1, sv: [w / BLOCK[0], h / BLOCK[1], d / BLOCK[2]] };
}

/** The crate's size (m) and where it sits: centre y and its back face (most negative z). */
export const PACK_CRATE = { w: 0.46, h: 0.5, d: 0.3, y: 0.47 } as const;

/**
 * Pieces of a carried pack: crate (body + two darker bands), frame posts, shoulder straps, and 2–3 pieces of the goods on
 * top. `bag` = a backpack is worn (the crate rides behind it, as the GFX-9 bundle does).
 */
export function packLayout(key: string, bag: boolean): LoadPiece[] {
  const { w, h, d, y } = PACK_CRATE;
  const zc = (bag ? -0.5 : -0.3) - 0.04;
  const out: LoadPiece[] = [
    box(WOOD, 0, y, zc, w, h, d),
    box(FRAME, 0, y - h * 0.32, zc, w + 0.02, 0.05, d + 0.02),
    box(FRAME, 0, y + h * 0.32, zc, w + 0.02, 0.05, d + 0.02),
    box(FRAME, -w / 2 - 0.02, y + 0.02, zc + d / 2 - 0.02, 0.04, h + 0.12, 0.04),
    box(FRAME, w / 2 + 0.02, y + 0.02, zc + d / 2 - 0.02, 0.04, h + 0.12, 0.04),
    // Straps run from the frame over the shoulders to the chest side of the back.
    box(STRAP, -0.12, y + 0.06, -0.2, 0.045, h * 0.85, 0.03),
    box(STRAP, 0.12, y + 0.06, -0.2, 0.045, h * 0.85, 0.03),
  ];
  const look = lookOf(PACK_LOOK[key] ?? '');
  if (look) {
    const [shape, color] = look;
    const top = y + h / 2;
    const n = shape === 'log' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const x = shape === 'log' ? 0 : (i - 1) * 0.13;
      const lift = shape === 'log' ? 0.075 + i * 0.13 : shape === 'sack' ? 0.09 : 0.07;
      out.push({ shape, color, x, y: top + lift, z: zc + (shape === 'log' ? (i ? 0.05 : -0.05) : 0), ry: i * 0.4, rz: 0, s: shape === 'sack' ? 1.0 : 1.1 });
    }
  }
  return out;
}

/** Key of the pack view (rebuild only on a change). */
export const packKey = (key: string, bag: boolean): string => `P|${bag ? 'B' : '-'}|${key}`;
