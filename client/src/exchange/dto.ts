/**
 * G08 exchange DTO proposal (client view of ECONOMY-2). Every number is an integer: prices and money in minor coin units
 * (1/100 coin), quantities in whole units. The server is the only price authority: the client displays books, quotes and
 * results, it never computes a tradable price. No three.js / DOM imports, so root tests can use this file.
 */
export type Side = 'buy' | 'sell';
export type Lang = 'ru' | 'en';
export interface Bi {
  ru: string;
  en: string;
}

export const PRICE_MAX = 100_000_000;
export const QTY_MAX = 1_000_000_000;

export interface ExRegion {
  marketId: string;
  name: Bi;
}
export interface ExItem {
  itemId: string;
  name: Bi;
  /** Grade band for stackables; durable gear is listed by uid with its exact condition. */
  grade?: string;
  uid?: string;
}
export interface ExLevel {
  price: number;
  qty: number;
}
export interface ExFill {
  fillId: string;
  /** Server tick or epoch ms of the fill; the chart is drawn from fills only. */
  tick: number;
  price: number;
  qty: number;
  /** Side of the taker. */
  side: Side;
}
export interface ExBook {
  marketId: string;
  itemId: string;
  grade?: string;
  uid?: string;
  revision: number;
  asOf: number;
  staleAfterMs: number;
  /** Best first: bids descending, asks ascending. */
  bids: ExLevel[];
  asks: ExLevel[];
  fills: ExFill[];
  volume24h: number;
}
export interface ExOrderRow {
  orderId: string;
  marketId: string;
  itemId: string;
  side: Side;
  price: number;
  qty: number;
  filled: number;
}
export interface ExWallet {
  cash: number;
  /** Cash reserved by open buy orders (price × qty + max fee). */
  escrowCash: number;
  /** Items reserved by open sell orders, by item id. */
  escrowItems: Record<string, number>;
  /** Stock at the selected region's warehouse, by item id. */
  stock: Record<string, number>;
  orders: ExOrderRow[];
}
export type QuoteReason = 'no_depth' | 'funds' | 'stock' | 'bad_qty';
export interface ExQuoteReq {
  marketId: string;
  itemId: string;
  side: Side;
  qty: number;
}
export interface ExQuote extends ExQuoteReq {
  quoteId: string;
  /** Book revision the quote was priced on; a newer book makes it stale. */
  revision: number;
  expiresAt: number;
  filled: number;
  unfilled: number;
  avgPrice: number;
  gross: number;
  fee: number;
  /** Buy: gross + fee, sell: gross - fee. */
  total: number;
  /** Basis points between the best price and the average fill price. */
  slippageBp: number;
  levels: ExLevel[];
  ok: boolean;
  reason?: QuoteReason;
}
export interface ExResult {
  quoteId: string;
  status: 'filled' | 'partial' | 'rejected' | 'stale';
  filled: number;
  money: number;
  fee: number;
  reason?: QuoteReason | 'revision' | 'expired';
}
export interface ExchangeSource {
  regions(): ExRegion[];
  items(marketId: string): ExItem[];
  book(marketId: string, itemId: string): Promise<ExBook>;
  wallet(marketId: string): Promise<ExWallet>;
  quote(req: ExQuoteReq): Promise<ExQuote>;
  submit(quoteId: string): Promise<ExResult>;
}

const isInt = (n: unknown, max: number): boolean => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max;

/** Bounds and ordering checks a client must apply to server data before drawing it. Empty array = valid. */
export function validateBook(b: ExBook): string[] {
  const e: string[] = [];
  if (!isInt(b.revision, 2 ** 53 - 1)) e.push('revision');
  if (!isInt(b.asOf, 2 ** 53 - 1)) e.push('asOf');
  if (!isInt(b.volume24h, QTY_MAX * 1000)) e.push('volume24h');
  const side = (name: string, rows: ExLevel[], dir: 1 | -1): void => {
    rows.forEach((r, i) => {
      if (!isInt(r.price, PRICE_MAX) || r.price <= 0) e.push(`${name}[${i}].price`);
      if (!isInt(r.qty, QTY_MAX) || r.qty <= 0) e.push(`${name}[${i}].qty`);
      const p = rows[i - 1];
      if (p && (r.price - p.price) * dir < 0) e.push(`${name}[${i}].order`);
      if (p && r.price === p.price) e.push(`${name}[${i}].dup`);
    });
  };
  side('bids', b.bids, -1);
  side('asks', b.asks, 1);
  if (b.bids[0] && b.asks[0] && b.bids[0].price >= b.asks[0].price) e.push('crossed');
  b.fills.forEach((f, i) => {
    if (!isInt(f.price, PRICE_MAX) || f.price <= 0 || !isInt(f.qty, QTY_MAX) || f.qty <= 0) e.push(`fills[${i}]`);
  });
  return e;
}
