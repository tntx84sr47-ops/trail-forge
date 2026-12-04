import type { ExBook, ExFill, ExLevel, ExQuote, Lang } from './dto.ts';

export type BookState = 'live' | 'stale' | 'empty' | 'one_sided';

export const bestBid = (b: ExBook): number | null => b.bids[0]?.price ?? null;
export const bestAsk = (b: ExBook): number | null => b.asks[0]?.price ?? null;

export function bookState(b: ExBook, now: number): BookState {
  if (now - b.asOf > b.staleAfterMs) return 'stale';
  if (!b.bids.length && !b.asks.length) return 'empty';
  if (!b.bids.length || !b.asks.length) return 'one_sided';
  return 'live';
}

export function totalQty(rows: ExLevel[]): number {
  return rows.reduce((a, r) => a + r.qty, 0);
}

export interface LadderRow extends ExLevel {
  cum: number;
  /** 0..1 against the deepest cumulative of the whole ladder, for the bar width. */
  share: number;
}

/** Cumulative depth rows, best price first. */
export function ladder(rows: ExLevel[], deepest: number): LadderRow[] {
  let cum = 0;
  return rows.map((r) => {
    cum += r.qty;
    return { ...r, cum, share: deepest > 0 ? Math.min(1, cum / deepest) : 0 };
  });
}

export interface Ohlc {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
export function ohlc(fills: ExFill[]): Ohlc | null {
  if (!fills.length) return null;
  const s = [...fills].sort((a, b) => a.tick - b.tick || (a.fillId < b.fillId ? -1 : 1));
  let high = 0;
  let low = Infinity;
  let volume = 0;
  for (const f of s) {
    high = Math.max(high, f.price);
    low = Math.min(low, f.price);
    volume += f.qty;
  }
  return { open: s[0]!.price, high, low, close: s[s.length - 1]!.price, volume };
}

/** Points in [0,1]² for an SVG polyline: x by fill order, y by price (1 = high). Needs at least two fills. */
export function chartPoints(fills: ExFill[]): { x: number; y: number }[] {
  const s = [...fills].sort((a, b) => a.tick - b.tick || (a.fillId < b.fillId ? -1 : 1));
  if (s.length < 2) return [];
  const lo = Math.min(...s.map((f) => f.price));
  const hi = Math.max(...s.map((f) => f.price));
  return s.map((f, i) => ({ x: i / (s.length - 1), y: hi === lo ? 0.5 : (f.price - lo) / (hi - lo) }));
}

export type QuoteHealth = 'ok' | 'expired' | 'revision' | 'bad';
export function quoteHealth(q: ExQuote, book: ExBook | null, now: number): QuoteHealth {
  if (!q.ok || q.filled <= 0) return 'bad';
  if (now >= q.expiresAt) return 'expired';
  if (!book || book.revision !== q.revision) return 'revision';
  return 'ok';
}

const grp = (n: number, sep: string): string => String(Math.trunc(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
const SEP = '\u202f';
export const fmtQty = (n: number): string => (n < 0 ? '-' : '') + grp(n, SEP);
export function fmtMoney(minor: number, lang: Lang): string {
  const sign = minor < 0 ? '-' : '';
  const a = Math.abs(minor);
  const whole = grp(Math.floor(a / 100), SEP);
  const frac = String(a % 100).padStart(2, '0');
  return `${sign}${whole}${lang === 'ru' ? ',' : '.'}${frac}`;
}
export function fmtAgo(ms: number, lang: Lang): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return lang === 'ru' ? `${s} с` : `${s}s`;
  const m = Math.floor(s / 60);
  return lang === 'ru' ? `${m} мин` : `${m}m`;
}
