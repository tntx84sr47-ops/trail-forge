/**
 * G08 LAB ONLY. Fixture-backed stand-in for the exchange server: it exists so the component can be developed and
 * reviewed before ITEMS E2 lands. Nothing outside client/src/labs may import this file (tests/g08-exchange.test.ts checks),
 * and the lab page labels every screen MOCK. The quote maths here mirrors ECONOMY-2 (price-time levels, 1% fee, partial fill)
 * but is NOT a client price authority for production.
 */
import type { ExBook, ExFill, ExItem, ExLevel, ExOrderRow, ExQuote, ExQuoteReq, ExRegion, ExResult, ExWallet, ExchangeSource } from '../exchange/dto.ts';
import { QTY_MAX } from '../exchange/dto.ts';

export type ScenarioId = 'normal' | 'zero_depth' | 'deep' | 'one_sided' | 'no_fills' | 'stale';
export const SCENARIOS: ScenarioId[] = ['normal', 'zero_depth', 'deep', 'one_sided', 'no_fills', 'stale'];

export const FEE_BP = 100;

export const REGIONS: ExRegion[] = [
  { marketId: 'lakeside', name: { ru: 'Озёрный берег', en: 'Lakeside' } },
  { marketId: 'coast', name: { ru: 'Побережье', en: 'Coast' } },
  { marketId: 'forest', name: { ru: 'Лесной посёлок', en: 'Forest village' } },
  { marketId: 'pass', name: { ru: 'Горный перевал', en: 'Mountain pass' } },
  { marketId: 'camp', name: { ru: 'Старый лагерь', en: 'Old camp' } },
];

export const ITEMS: ExItem[] = [
  { itemId: 'wood', name: { ru: 'Дерево', en: 'Wood' } },
  { itemId: 'plank', name: { ru: 'Доски', en: 'Planks' } },
  { itemId: 'ingot', name: { ru: 'Слиток железа', en: 'Iron ingot' } },
  { itemId: 'resin', name: { ru: 'Смола северного побережья, выдержанная в дубовых бочках, сорт А', en: 'Northern-coast pine resin, oak-barrel aged, grade A' }, grade: 'A' },
  { itemId: 'axe_a7f3', name: { ru: 'Топор охотника (экземпляр a7f3, состояние 82%)', en: "Hunter's axe (unit a7f3, condition 82%)" }, uid: 'a7f3' },
];

const BASE: Record<string, number> = { wood: 300, plank: 260, ingot: 1240, resin: 2150, axe_a7f3: 18500 };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MockOptions {
  scenario: ScenarioId;
  now: () => number;
  quoteTtlMs?: number;
  submitDelayMs?: number;
}

export interface MockSource extends ExchangeSource {
  setScenario(s: ScenarioId): void;
  /** Move every price of the selected book by a few percent and bump its revision, like a competing fill would. */
  tickPrice(marketId: string, itemId: string): void;
  scenario: ScenarioId;
}

export function createMockSource(opts: MockOptions): MockSource {
  const books = new Map<string, ExBook>();
  const quotes = new Map<string, ExQuote>();
  const orders: ExOrderRow[] = [
    { orderId: 'o1', marketId: 'lakeside', itemId: 'wood', side: 'buy', price: 280, qty: 400, filled: 120 },
    { orderId: 'o2', marketId: 'lakeside', itemId: 'plank', side: 'sell', price: 310, qty: 90, filled: 0 },
  ];
  const wallet = { cash: 1_250_000, stock: { wood: 4200, plank: 140, ingot: 12, resin: 2, axe_a7f3: 1 } as Record<string, number> };
  let qid = 0;
  let fid = 0;
  const ttl = opts.quoteTtlMs ?? 20_000;

  const key = (m: string, i: string): string => `${m}/${i}`;

  function generate(m: string, i: string, scenario: ScenarioId): ExBook {
    const r = rng(hash(key(m, i)));
    const mid = Math.max(20, Math.round((BASE[i] ?? 500) * (0.9 + r() * 0.25)));
    const tick = Math.max(1, Math.round(mid * 0.01));
    const deep = scenario === 'deep';
    const lvl = (side: 1 | -1, n: number): ExLevel[] => {
      const out: ExLevel[] = [];
      let p = mid + side * Math.max(1, Math.round(mid * 0.01));
      for (let k = 0; k < n; k++) {
        out.push({ price: p, qty: deep ? 1200 + Math.floor(r() * 18000) : i === 'axe_a7f3' ? 1 : 20 + Math.floor(r() * 480) });
        p += side * tick * (1 + Math.floor(r() * 2));
      }
      return out;
    };
    let asks = lvl(1, 6);
    let bids = lvl(-1, 6);
    if (i === 'wood' && scenario === 'normal') {
      asks = [{ price: 430, qty: 480 }, { price: 435, qty: 1500 }, ...asks.slice(2).map((l, k) => ({ price: 440 + k * 5, qty: l.qty }))];
      bids = [{ price: 425, qty: 300 }, ...bids.slice(1).map((l, k) => ({ price: 420 - k * 5, qty: l.qty }))];
    }
    if (scenario === 'zero_depth') {
      asks = [];
      bids = [];
    }
    if (scenario === 'one_sided') bids = [];
    const fills: ExFill[] = [];
    if (scenario !== 'no_fills' && scenario !== 'zero_depth') {
      let p = mid;
      for (let k = 0; k < 24; k++) {
        p = Math.max(1, p + Math.round((r() - 0.5) * mid * 0.04));
        fills.push({ fillId: `f${++fid}`, tick: opts.now() - (24 - k) * 600_000, price: p, qty: 1 + Math.floor(r() * (deep ? 9000 : 300)), side: r() < 0.5 ? 'buy' : 'sell' });
      }
    }
    return {
      marketId: m,
      itemId: i,
      grade: ITEMS.find((x) => x.itemId === i)?.grade,
      uid: ITEMS.find((x) => x.itemId === i)?.uid,
      revision: 1,
      asOf: scenario === 'stale' ? opts.now() - 10 * 60_000 : opts.now(),
      staleAfterMs: 120_000,
      bids,
      asks,
      fills,
      volume24h: fills.reduce((a, f) => a + f.qty, 0),
    };
  }

  const get = (m: string, i: string): ExBook => {
    let b = books.get(key(m, i));
    if (!b) {
      b = generate(m, i, src.scenario);
      books.set(key(m, i), b);
    }
    return b;
  };

  function price(req: ExQuoteReq): ExQuote {
    const b = get(req.marketId, req.itemId);
    const rows = req.side === 'buy' ? b.asks : b.bids;
    const bad = !Number.isSafeInteger(req.qty) || req.qty <= 0 || req.qty > QTY_MAX;
    let left = bad ? 0 : req.qty;
    let gross = 0;
    let filled = 0;
    const levels: ExLevel[] = [];
    for (const l of rows) {
      if (left <= 0) break;
      const take = Math.min(left, l.qty);
      levels.push({ price: l.price, qty: take });
      gross += take * l.price;
      filled += take;
      left -= take;
    }
    const fee = Math.ceil((gross * FEE_BP) / 10_000);
    const total = req.side === 'buy' ? gross + fee : gross - fee;
    const avg = filled ? Math.round(gross / filled) : 0;
    const best = rows[0]?.price ?? 0;
    let reason: ExQuote['reason'];
    if (bad) reason = 'bad_qty';
    else if (!filled) reason = 'no_depth';
    else if (req.side === 'buy' && total > wallet.cash) reason = 'funds';
    else if (req.side === 'sell' && req.qty > (wallet.stock[req.itemId] ?? 0)) reason = 'stock';
    return {
      ...req,
      quoteId: `q${++qid}`,
      revision: b.revision,
      expiresAt: opts.now() + ttl,
      filled,
      unfilled: Math.max(0, (bad ? 0 : req.qty) - filled),
      avgPrice: avg,
      gross,
      fee,
      total,
      slippageBp: best ? Math.round((Math.abs(avg - best) * 10_000) / best) : 0,
      levels,
      ok: !reason,
      reason,
    };
  }

  const src: MockSource = {
    scenario: opts.scenario,
    setScenario(s) {
      src.scenario = s;
      books.clear();
      quotes.clear();
    },
    regions: () => REGIONS,
    items: () => ITEMS,
    async book(m, i) {
      const b = get(m, i);
      if (src.scenario !== 'stale') b.asOf = opts.now();
      return structuredClone(b);
    },
    async wallet(m) {
      const escrowCash = orders.filter((o) => o.side === 'buy').reduce((a, o) => a + (o.qty - o.filled) * o.price, 0);
      const escrowItems: Record<string, number> = {};
      for (const o of orders) if (o.side === 'sell') escrowItems[o.itemId] = (escrowItems[o.itemId] ?? 0) + o.qty - o.filled;
      return { cash: wallet.cash, escrowCash, escrowItems, stock: { ...wallet.stock }, orders: orders.filter((o) => o.marketId === m).map((o) => ({ ...o })) } satisfies ExWallet;
    },
    async quote(req) {
      const q = price(req);
      quotes.set(q.quoteId, q);
      return structuredClone(q);
    },
    async submit(id) {
      await new Promise((r) => setTimeout(r, opts.submitDelayMs ?? 700));
      const q = quotes.get(id);
      if (!q) return { quoteId: id, status: 'rejected', filled: 0, money: 0, fee: 0 } satisfies ExResult;
      quotes.delete(id);
      const b = get(q.marketId, q.itemId);
      if (opts.now() >= q.expiresAt) return { quoteId: id, status: 'stale', filled: 0, money: 0, fee: 0, reason: 'expired' };
      if (b.revision !== q.revision) return { quoteId: id, status: 'stale', filled: 0, money: 0, fee: 0, reason: 'revision' };
      if (!q.ok) return { quoteId: id, status: 'rejected', filled: 0, money: 0, fee: 0, reason: q.reason };
      const rows = q.side === 'buy' ? b.asks : b.bids;
      let left = q.filled;
      for (const l of rows) {
        const t = Math.min(left, l.qty);
        l.qty -= t;
        left -= t;
        b.fills.push({ fillId: `f${++fid}`, tick: opts.now(), price: l.price, qty: t, side: q.side });
        if (!left) break;
      }
      const keep = rows.filter((l) => l.qty > 0);
      rows.length = 0;
      rows.push(...keep);
      b.revision++;
      b.volume24h += q.filled;
      wallet.cash += q.side === 'buy' ? -q.total : q.total;
      wallet.stock[q.itemId] = (wallet.stock[q.itemId] ?? 0) + (q.side === 'buy' ? q.filled : -q.filled);
      return { quoteId: id, status: q.unfilled > 0 ? 'partial' : 'filled', filled: q.filled, money: q.total, fee: q.fee };
    },
    tickPrice(m, i) {
      const b = get(m, i);
      const f = (n: number): number => Math.max(1, Math.round(n * (b.revision % 2 ? 1.03 : 0.97)));
      for (const l of b.asks) l.price = f(l.price);
      for (const l of b.bids) l.price = f(l.price);
      b.revision++;
      b.asOf = opts.now();
    },
  };
  return src;
}
