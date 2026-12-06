/**
 * ITEMS I-A2 — the LITE (touch-only phone) trade window: one buy price and one sell price per item, no depth.
 * It is a read of the same order book (shared/orderbook.ts) and sends the same commands — an IOC order bound to the quote
 * plus a claim of the hub box — so the economy rules are exactly the FULL ones (escrow, fee, caravans, villages, invariants).
 */
import { exchangeView, orderFromQuote, type BookItem, type ExchangeView } from './orderbook.ts';
import type { GameState } from './types.ts';

type Side = 'buy' | 'sell';

export interface LiteSide {
  side: Side;
  /** Units the player asked for and units the book can fill now. */
  qty: number;
  filled: number;
  /** Price of one unit at the top of the book, and what the whole fill costs / pays after the fee (whole coins). */
  unit: number;
  total: number;
  /** Can this player do it now (coins / goods / near the hub)? If not, why (a short code the UI translates). */
  ok: boolean;
  why: '' | 'empty' | 'coins' | 'goods' | 'far' | 'hub';
}

export interface LiteQuote {
  hub: string;
  item: BookItem;
  near: boolean;
  coins: number;
  have: number;
  restockSec: number | null;
  buy: LiteSide;
  sell: LiteSide;
}

function side(view: ExchangeView, s: Side, qty: number): LiteSide {
  const q = view.quote!;
  const filled = q.filled;
  const unit = Math.round(filled ? (s === 'buy' ? view.depth.asks[0]?.price ?? 0 : view.depth.bids[0]?.price ?? 0) : 0);
  const total = Math.round(q.net);
  let why: LiteSide['why'] = '';
  if (!view.hub.isHub) why = 'hub';
  else if (!view.hub.near) why = 'far';
  else if (filled <= 0) why = 'empty';
  else if (s === 'buy' && view.me.coins < q.gross + q.fee) why = 'coins';
  else if (s === 'sell' && view.me.have < filled) why = 'goods';
  return { side: s, qty, filled, unit, total, ok: why === '', why };
}

/** Both sides for `qty` units of `item` at `hub`, as the player `pid` sees them now. */
export function liteQuote(state: GameState, pid: string, hub: string, item: BookItem, qty: number): LiteQuote {
  const n = Math.max(1, Math.floor(qty));
  const vb = exchangeView(state, pid, hub, item, { side: 'buy', qty: n });
  const vs = exchangeView(state, pid, hub, item, { side: 'sell', qty: n });
  return {
    hub,
    item,
    near: vb.hub.near,
    coins: vb.me.coins,
    have: vb.me.have,
    restockSec: vb.restock.inSec,
    buy: side(vb, 'buy', n),
    sell: side(vs, 'sell', n),
  };
}

/**
 * The commands one LITE tap sends: an IOC order at the worst price level the quote needs (never better for the player than the
 * quote, refused as 'stale' if the book moved), then a claim so bought goods / sale coins land in the bag at once.
 */
export function liteTradeCmds(state: GameState, pid: string, hub: string, item: BookItem, s: Side, qty: number, tx: () => string) {
  const n = Math.max(1, Math.floor(qty));
  const view = exchangeView(state, pid, hub, item, { side: s, qty: n });
  const q = view.quote;
  if (!q || q.noLiquidity || q.filled <= 0) return null;
  // the deepest level the fill reaches: walk the book like quoteMarket
  const levels = s === 'buy' ? view.depth.asks : view.depth.bids;
  let left = q.filled;
  let limit = levels[0]?.price ?? 0;
  for (const l of levels) {
    if (left <= 0) break;
    limit = l.price;
    left -= l.qty;
  }
  const place = orderFromQuote({ ...view, quote: { ...q, qty: q.filled } }, limit, tx());
  if (!place) return null;
  return [place, { type: 'orderClaim' as const, villageId: hub, txId: tx() }];
}
