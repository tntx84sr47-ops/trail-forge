/**
 * GFX-34 (ITEMS/GFX): the market price slate. A village market's prices move with its stock (shared/market.ts: the same
 * trend as `marketRows().trend`, the mid price now against the mid at the long-run stock of 40), but that was only
 * visible in the trade window. Now an A-frame chalk slate stands by every village's market (its warehouse, hall or hearth
 * while it has none: every village trades): a row per trade good with a sample of it and a chalk mark — an arrow up in
 * red when it is dear here (scarce: a good place to sell), an arrow down in green when it is cheap (plenty: a good place
 * to buy), a white dash when it is near its usual price. Readable without words, for the children too.
 * Pure model, without three: which villages, each row's look and direction, read-only.
 */
import type { GameState } from '@shared/types.ts';
import { midAt, villageMarket, TRADE_KEYS, type TradeKey } from '@shared/market.ts';
import { lookOf } from './store-goods-model.ts';

type VB = { id: string; type: string; x: number; z: number; rot?: number };

/** The building the slate stands by: the market once the village has one; a young village trades at its warehouse / hearth. */
export const SLATE_AT = ['market', 'warehouse', 'hall', 'hearth'] as const;
/** Trend beyond which a price reads as dear / cheap (±15 % against the base). */
export const TREND_MARK = 0.15;
/** The good drawn for each trade key (a look the GFX-7 shapes have). */
export const SLATE_LOOK: Readonly<Record<TradeKey, string>> = { wood: 'wood', stone: 'stone', fiber: 'fiber', food: 'meat', hide: 'hide', tools: 'ingot', goods: 'cloth' };
/** The slate stands this far from the market building's centre. */
export const SLATE_OUT = 4.3;
/** A-frame: panel width and height, base depth (m). */
export const SLATE = { w: 0.78, h: 1.15, foot: 0.28, top: 0.06 } as const;

export type SlateRow = { key: TradeKey; item: string; dir: -1 | 0 | 1; trend: number };
export type SlateSpot = { v: string; id: string; x: number; z: number; rot: number; rows: SlateRow[] };

/** Up (dear), down (cheap) or steady. */
export function dirOf(trend: number): -1 | 0 | 1 {
  return trend > TREND_MARK ? 1 : trend < -TREND_MARK ? -1 : 0;
}

/** A slate per village (within `near`), by its market or the next trading building. */
export function slateSpots(state: GameState, near?: { x: number; z: number; r: number }): SlateSpot[] {
  const out: SlateSpot[] = [];
  for (const v of state.villages ?? []) {
    if (near && Math.hypot(v.center.x - near.x, v.center.z - near.z) > near.r + (v.radius ?? 0)) continue;
    const bs = v.buildings as unknown as VB[];
    let b: VB | undefined;
    for (const t of SLATE_AT) if ((b = bs.find((x) => x.type === t))) break;
    if (!b) continue;
    const m = villageMarket(state, v.id);
    if (!m) continue;
    const rows: SlateRow[] = [];
    for (const key of TRADE_KEYS) {
      const item = SLATE_LOOK[key];
      if (!lookOf(item)) continue;
      const base = midAt(m, key, 40);
      const trend = base > 0 ? Math.round((midAt(m, key, m.stock[key]) / base - 1) * 100) / 100 : 0;
      rows.push({ key, item, dir: dirOf(trend), trend });
    }
    out.push({ v: v.id, id: b.id, x: b.x, z: b.z, rot: b.rot ?? 0, rows });
  }
  return out;
}

/** Row k's height on the panel (from the ground, m): top row first. */
export function rowY(k: number, n: number): number {
  const top = SLATE.h - 0.14;
  const step = (SLATE.h - 0.3) / Math.max(1, n - 1);
  return top - k * Math.min(0.15, step);
}

/** Depth of the front panel's face at height y (it leans back from the foot to the top). */
export function faceZ(y: number): number {
  return SLATE.foot - (y / SLATE.h) * (SLATE.foot - SLATE.top);
}

/** Change key: the direction of every row. */
export function slateKey(ss: ReadonlyArray<SlateSpot>): string {
  return ss.map((s) => `${s.v}:` + s.rows.map((r) => `${r.key}${r.dir}`).join(',')).join('|');
}
