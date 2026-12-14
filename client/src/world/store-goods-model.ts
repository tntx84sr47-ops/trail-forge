/**
 * GFX-7 (ITEMS/GFX): a crate shows what it holds. The goods in it are drawn as a heap on its open top (logs, ingots,
 * sacks, stones), with as many pieces as the stock calls for. Pure model, without three: shape and colour per item,
 * a piece count that grows with the log of the quantity, and a fixed slot layout, so a box with the same contents
 * always looks the same.
 */
export type GoodsShape = 'log' | 'block' | 'sack' | 'stone';
/** `s` = uniform scale of the piece (1 on a crate; village yard piles are bigger, YARD_SCALE). */
export type Piece = { shape: GoodsShape; color: number; x: number; y: number; z: number; ry: number; s?: number };
type Stack = { id: string; qty: number; g?: number; dur?: number; uid?: string };

/** Item → shape and colour. An unlisted item uses its shape group's colour; tools and gear are not shown. */
const LOOK: Record<string, [GoodsShape, number]> = {
  wood: ['log', 0xa8743f],
  plank: ['block', 0xc79a5e],
  charcoal: ['stone', 0x2c2a28],
  resin: ['stone', 0xc98a2a],
  stone: ['stone', 0x9b968c],
  brick: ['block', 0xa4523a],
  slag: ['stone', 0x4f4a44],
  scrap: ['stone', 0x6d6a66],
  ingot: ['block', 0x9aa3a8],
  iron_rod: ['log', 0x7b8288],
  iron_sheet: ['block', 0x8f969b],
  rivet: ['stone', 0x80868a],
  horseshoe: ['stone', 0x6f767b],
  fiber: ['sack', 0xb9b07a],
  seed_fiber: ['sack', 0xa79a5c],
  hay: ['sack', 0xd6bf6a],
  feed: ['sack', 0xc6a85a],
  flour: ['sack', 0xe8e0cc],
  vegetables: ['sack', 0x7fa24a],
  bread: ['sack', 0xc28a48],
  meat: ['sack', 0xa64a3e],
  jerky: ['sack', 0x7a3a2a],
  hide: ['sack', 0x9a6e4a],
  leather: ['block', 0x7a4a2a],
  waxed_leather: ['block', 0x5e3a22],
  cloth: ['block', 0xd8d0bc],
  canvas: ['block', 0xcfc2a0],
  thread: ['sack', 0xe4dccb],
  rope: ['sack', 0xb89a62],
  strap: ['block', 0x6a4226],
  bone: ['log', 0xe6dfcc],
  sawdust: ['sack', 0xd9be8a],
};

export function lookOf(id: string): [GoodsShape, number] | null {
  return LOOK[id] ?? null;
}

/** Pieces for a stock of n: 1 at n=1, 4 at 5, 7 from 20 on (log curve, capped). */
export function piecesFor(qty: number): number {
  if (!(qty > 0)) return 0;
  return Math.max(1, Math.min(7, Math.round(1 + 1.35 * Math.log2(qty))));
}

/** At most 12 pieces on one crate: 3 columns × 2 rows × 2 layers. */
export const MAX_PIECES = 12;

/**
 * Pieces of a crate's contents, in crate-local space (origin = centre of the top, +y up). `half` = half the
 * crate's width. Only plain goods with a known look are shown: graded and durable rows (tools, gear) stay hidden.
 * The three largest stocks go first; each gets its share of the 12 slots (at least one piece).
 */
export function goodsLayout(slots: ReadonlyArray<Stack>, half = 0.41): Piece[] {
  const sums = new Map<string, number>();
  for (const s of slots) {
    if (s.uid !== undefined || s.g !== undefined || s.dur !== undefined || !lookOf(s.id)) continue;
    sums.set(s.id, (sums.get(s.id) ?? 0) + s.qty);
  }
  const top = [...sums].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3);
  const out: Piece[] = [];
  const cw = (half * 2) / 3;
  // Fair share: when the stocks need more than 12 slots, the biggest gives up pieces first, and each keeps ≥ 1.
  const want = top.map(([, q]) => piecesFor(q));
  while (want.reduce((a, b) => a + b, 0) > MAX_PIECES) want[want.indexOf(Math.max(...want))]!--;
  for (const [t, [id]] of top.entries()) {
    const [shape, color] = lookOf(id)!;
    for (let k = 0; k < want[t]!; k++) {
      const i = out.length;
      const layer = Math.floor(i / 6);
      const cell = i % 6;
      const col = cell % 3;
      const row = Math.floor(cell / 3);
      // Shift the upper layer by half a cell so it rests in the gaps, and add a fixed small jitter per slot.
      const j = ((i * 7919) % 13) / 13 - 0.5;
      out.push({
        shape,
        color,
        x: -half + cw * (col + 0.5) + (layer ? cw * 0.25 : 0) + j * 0.03,
        y: (shape === 'block' ? 0.05 : 0.07) + layer * 0.11,
        z: (row - 0.5) * half + j * 0.02,
        ry: (shape === 'log' ? 0 : j * 0.9) + (layer ? 0.35 : 0),
      });
    }
  }
  return out;
}

/** Same pieces → same key: lets the view skip rebuilding instance matrices when nothing changed. */
export function layoutKey(slots: ReadonlyArray<Stack>): string {
  return slots
    .filter((s) => s.uid === undefined && s.g === undefined && s.dur === undefined && lookOf(s.id))
    .map((s) => `${s.id}:${piecesFor(s.qty)}`)
    .sort()
    .join(',');
}

// ==== GFX-8: village yards ====

/** Village stock key → the item whose look shows it (tools and coins are not shown). */
export const YARD_LOOK: Readonly<Record<string, string>> = { wood: 'wood', stone: 'stone', fiber: 'fiber', food: 'vegetables', hide: 'hide', goods: 'cloth' };

/** A village's stock as plain rows (only shown kinds with a positive amount). */
export function yardSlots(stock: Readonly<Record<string, number | undefined>> | undefined): Stack[] {
  const out: Stack[] = [];
  for (const [k, id] of Object.entries(YARD_LOOK)) {
    const q = Math.floor(stock?.[k] ?? 0);
    if (q > 0) out.push({ id, qty: q });
  }
  return out;
}

/** Distance from a village building's centre to its yard pile (beside the long wall, outside the 4.8 m barn; beside the hearth stones while the village has no finished warehouse). */
export const YARD_SIDE: Readonly<Record<string, number>> = { warehouse: 3.4, market: 3.4, hearth: 2.9 };

/** Yard pieces are twice crate size: village grass is ~0.4 m tall, and a crate-sized heap vanished in it (GFX-8 first shot). */
export const YARD_SCALE = 2;

/** Plain stocks with a look, largest first (ties by id). */
function ranked(slots: ReadonlyArray<Stack>): [string, number][] {
  const sums = new Map<string, number>();
  for (const s of slots) {
    if (s.uid !== undefined || s.g !== undefined || s.dur !== undefined || !lookOf(s.id)) continue;
    sums.set(s.id, (sums.get(s.id) ?? 0) + s.qty);
  }
  return [...sums].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

/**
 * A yard pile beside a village store, in the building's local space (origin = building centre on the ground):
 * two pallets side by side at x = `side`, the three largest stocks on the first and the next three on the second,
 * each laid out like a crate top (wider: half = 0.5) and scaled by YARD_SCALE.
 */
export function yardLayout(slots: ReadonlyArray<Stack>, side: number): Piece[] {
  const r = ranked(slots);
  const out: Piece[] = [];
  for (const [k, part] of [r.slice(0, 3), r.slice(3, 6)].entries()) {
    if (!part.length) continue;
    const S = YARD_SCALE;
    for (const p of goodsLayout(part.map(([id, qty]) => ({ id, qty })), 0.5)) out.push({ ...p, x: p.x * 0.8 * S + side, y: p.y * S, z: p.z * S + (k ? 0.62 : -0.62) * S, s: S });
  }
  return out;
}

/**
 * Which side of a village building gets its yard pile: of the four sides (0, ¼, ½, ¾ turn from the building's +x), the one
 * whose lowest ground under the pile is highest. Water lies lowest, so a lakeside hearth keeps its pile on dry land.
 * A side whose pile centre another building stands on is used only when every side is taken.
 * Ties keep the first side (+x), so a flat village always looks the same.
 */
export function yardTurn(
  x: number,
  z: number,
  rot: number,
  side: number,
  heightAt: (x: number, z: number) => number,
  occupied: (x: number, z: number) => boolean = () => false,
): number {
  let best = 0;
  let bestH = -Infinity;
  for (let k = 0; k < 4; k++) {
    const a = rot + (k * Math.PI) / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    let low = Infinity;
    for (const [dx, dz] of [[side - 0.9, -1.4], [side - 0.9, 1.4], [side + 0.9, -1.4], [side + 0.9, 1.4], [side, 0]] as const) {
      low = Math.min(low, heightAt(x + dx * c + dz * s, z - dx * s + dz * c));
    }
    // A side another building stands on loses to any free side (and keeps its terrain rank among the blocked ones).
    if (occupied(x + side * c, z - side * s)) low -= 1000;
    if (low > bestH + 0.05) {
      bestH = low;
      best = (k * Math.PI) / 2;
    }
  }
  return best;
}
