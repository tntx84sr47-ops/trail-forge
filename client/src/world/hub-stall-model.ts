/**
 * GFX-26 (ITEMS/GFX): the exchange hub shows what is for sale. The Trail Exchange (shared/orderbook.ts) keeps real sell
 * orders whose goods are escrowed at the two hub villages, but the hubs looked empty. Now a trestle table stands by
 * the hub's market building with the goods on offer lying on it (players', villages' and the caravan's resting sells,
 * by item), growing and shrinking with the book; an empty table when nothing is offered.
 * Pure model, without three: which hubs, where the table stands, what lies on it (GFX-7 goods shapes), read-only.
 */
import type { GameState } from '@shared/types.ts';
import { exchangeHubs } from '@shared/orderbook.ts';
import { goodsLayout, layoutKey, type Piece } from './store-goods-model.ts';

type Stack = { id: string; qty: number };
type Order = { v?: string; item?: string; side?: string; qty?: number };
type VB = { id: string; type: string; x: number; z: number; rot: number };

/** The building the table stands by, in order of preference. */
export const STALL_AT = ['market', 'hall', 'warehouse', 'hearth'] as const;
/**
 * The table stands off a corner of the building (an eighth turn from its sides), STALL_OUT from its centre: the four
 * sides belong to the GFX-8 yard pile and the GFX-25 work piles, so the corners keep the stall clear of both.
 */
export const STALL_OUT = 4.4;
export const CORNERS: readonly number[] = [1, 3, 5, 7].map((k) => (k * Math.PI) / 4);
/** Trestle table: top size and height (m). */
export const TABLE = { w: 1.7, d: 0.75, h: 0.78, top: 0.05 } as const;

export type Stall = { v: string; id: string; type: string; x: number; z: number; rot: number; goods: Stack[] };

/** Goods on offer at each hub: the unfilled quantity of every resting sell order, by item (largest first). */
export function offeredAt(state: GameState): Map<string, Stack[]> {
  const book = (state as { market?: { book?: { orders?: Order[] } } }).market?.book;
  const by = new Map<string, Map<string, number>>();
  for (const o of book?.orders ?? []) {
    if (o?.side !== 'sell' || typeof o.v !== 'string' || typeof o.item !== 'string' || !(Number(o.qty) > 0)) continue;
    let m = by.get(o.v);
    if (!m) by.set(o.v, (m = new Map()));
    m.set(o.item, (m.get(o.item) ?? 0) + Number(o.qty));
  }
  const out = new Map<string, Stack[]>();
  for (const [v, m] of by) out.set(v, [...m].map(([id, qty]) => ({ id, qty })).sort((a, b) => b.qty - a.qty || (a.id < b.id ? -1 : 1)));
  return out;
}

/** One stall per hub village that has a building to stand by; `near` keeps hubs whose edge is within `r`. */
export function hubStalls(state: GameState, near?: { x: number; z: number; r: number }): Stall[] {
  const offered = offeredAt(state);
  const out: Stall[] = [];
  for (const vid of exchangeHubs(state)) {
    const v = state.villages?.find((x) => x.id === vid);
    if (!v) continue;
    if (near && Math.hypot(v.center.x - near.x, v.center.z - near.z) > near.r + (v.radius ?? 0)) continue;
    const bs = v.buildings as unknown as VB[];
    let b: VB | undefined;
    for (const t of STALL_AT) if ((b = bs.find((x) => x.type === t))) break;
    if (!b) continue;
    out.push({ v: vid, id: b.id, type: b.type, x: b.x, z: b.z, rot: b.rot ?? 0, goods: offered.get(vid) ?? [] });
  }
  return out;
}

/**
 * Goods on the table top, in table-local space (origin = centre of the top, +x along the table, +y up): the stacks are
 * split over the two halves of the table, each laid out as on a crate top.
 */
export function stallPieces(goods: ReadonlyArray<Stack>): Piece[] {
  const halves = [goods.filter((_, i) => i % 2 === 0), goods.filter((_, i) => i % 2 === 1)];
  const out: Piece[] = [];
  halves.forEach((part, k) => {
    if (!part.length) return;
    for (const p of goodsLayout(part, 0.36)) out.push({ ...p, x: p.x + (k ? 0.42 : -0.42) });
  });
  return out;
}

/** Change key: where the stalls stand and what their goods look like. */
export function stallKey(stalls: ReadonlyArray<Stall>): string {
  return stalls.map((s) => `${s.v}:${s.id}@${s.x.toFixed(1)},${s.z.toFixed(1)}<${layoutKey(s.goods)}>`).join(';');
}
