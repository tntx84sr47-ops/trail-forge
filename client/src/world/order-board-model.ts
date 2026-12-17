/**
 * GFX-33 (ITEMS/GFX): work orders on the village notice board. An E10 work order (shared/contracts.ts: "bring N <item> to
 * <village>, P coins each", the pay escrowed) lived only in the trade window. Now every village with open orders has a
 * roofed notice board by its hall (or hearth) with a parchment sheet pinned per order: a wax seal in the poster's colour,
 * a strip along the bottom that fills as units are delivered, and a sample of the wanted good on the ledge under it.
 * Filled, cancelled or expired: the sheet comes down; no orders: no board.
 * Pure model, without three: which orders hang where, sheet places and fill shares, read-only.
 */
import type { GameState } from '@shared/types.ts';
import { lookOf } from './store-goods-model.ts';
import { tagColor } from './hub-crates-model.ts';

type Wo = { id?: string; by?: string; v?: string; item?: string; qty?: number; filled?: number };
type VB = { id: string; type: string; x: number; z: number; rot?: number };

/** Sheets on one board (oldest first). */
export const SHEETS_MAX = 6;
/** The building the board stands by, in order of preference. */
export const BOARD_AT = ['hall', 'hearth', 'market', 'warehouse'] as const;
/** Board size (m): width, height of the board, height of its lower edge above the ground. */
export const BOARD = { w: 1.9, h: 0.95, low: 0.85 } as const;
/** How far from the building's centre the board stands. */
export const BOARD_OUT = 4.6;

export type Sheet = { id: string; item: string; share: number; color: number; sample: boolean };
export type BoardSpot = { v: string; id: string; type: string; x: number; z: number; rot: number; sheets: Sheet[] };

/** Open orders at each village (something still to bring), oldest first, at most SHEETS_MAX per board. */
export function boardSpots(state: GameState, near?: { x: number; z: number; r: number }): BoardSpot[] {
  const orders = ((state as { market?: { wo?: { orders?: Wo[] } } }).market?.wo?.orders ?? []).filter(
    (o) => typeof o?.id === 'string' && typeof o.v === 'string' && typeof o.item === 'string' && Number(o.qty) > 0 && Number(o.filled ?? 0) < Number(o.qty),
  );
  const byV = new Map<string, Wo[]>();
  for (const o of orders) {
    const l = byV.get(o.v!);
    if (l) l.push(o);
    else byV.set(o.v!, [o]);
  }
  const out: BoardSpot[] = [];
  for (const [vid, list] of byV) {
    const v = state.villages?.find((x) => x.id === vid);
    if (!v) continue;
    if (near && Math.hypot(v.center.x - near.x, v.center.z - near.z) > near.r + (v.radius ?? 0)) continue;
    const bs = v.buildings as unknown as VB[];
    let b: VB | undefined;
    for (const t of BOARD_AT) if ((b = bs.find((x) => x.type === t))) break;
    if (!b) continue;
    out.push({
      v: vid, id: b.id, type: b.type, x: b.x, z: b.z, rot: b.rot ?? 0,
      sheets: list.slice(0, SHEETS_MAX).map((o) => ({
        id: o.id!, item: o.item!, share: Math.max(0, Math.min(1, Number(o.filled ?? 0) / Number(o.qty))), color: tagColor(o.by ?? o.id!), sample: !!lookOf(o.item!),
      })),
    });
  }
  return out;
}

/** Sheet k of n on the board: board-local x of its centre (two rows of three when more than three). */
export function sheetAt(k: number, n: number): { x: number; row: number } {
  const per = n > 3 ? 3 : n;
  const row = n > 3 ? Math.floor(k / 3) : 0;
  const i = n > 3 ? k % 3 : k;
  const m = row === 1 ? n - 3 : per;
  return { x: (i - (m - 1) / 2) * 0.58, row };
}

/** Change key: which sheets, how far each is filled (in tenths), the poster colour. */
export function boardKey(ss: ReadonlyArray<BoardSpot>): string {
  return ss.map((s) => `${s.v}:` + s.sheets.map((x) => `${x.id}/${x.item}/${Math.round(x.share * 10)}/${x.color}`).join(',')).join('|');
}
