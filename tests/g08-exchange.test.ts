import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validateBook, type ExBook } from '../client/src/exchange/dto.ts';
import { bookState, chartPoints, fmtMoney, fmtQty, ladder, ohlc, quoteHealth } from '../client/src/exchange/derive.ts';
import { createMockSource } from '../client/src/labs/exchange-mock.ts';

const book = (p: Partial<ExBook> = {}): ExBook => ({ marketId: 'm', itemId: 'wood', revision: 1, asOf: 1000, staleAfterMs: 120_000, bids: [{ price: 425, qty: 300 }], asks: [{ price: 430, qty: 480 }, { price: 435, qty: 1500 }], fills: [], volume24h: 0, ...p });
const src = (scenario: Parameters<typeof createMockSource>[0]['scenario'] = 'normal', clock = { t: 1_000_000 }) => ({ s: createMockSource({ scenario, now: () => clock.t, submitDelayMs: 0 }), clock });

describe('G08 exchange DTO and derive', () => {
  it('validates ordering, bounds and crossed books', () => {
    expect(validateBook(book())).toEqual([]);
    expect(validateBook(book({ asks: [{ price: 435, qty: 1 }, { price: 430, qty: 1 }] }))).toContain('asks[1].order');
    expect(validateBook(book({ asks: [{ price: 430, qty: 0 }] }))).toContain('asks[0].qty');
    expect(validateBook(book({ bids: [{ price: 1.5, qty: 3 }] }))).toContain('bids[0].price');
    expect(validateBook(book({ bids: [{ price: 440, qty: 3 }] }))).toContain('crossed');
    expect(validateBook(book({ asks: [{ price: Number.NaN, qty: 3 }] }))).toContain('asks[0].price');
  });
  it('formats money and large quantities for both locales', () => {
    expect(fmtMoney(258600, 'en')).toBe('2\u202f586.00');
    expect(fmtMoney(5, 'ru')).toBe('0,05');
    expect(fmtMoney(-12345, 'en')).toBe('-123.45');
    expect(fmtQty(1_234_567)).toBe('1\u202f234\u202f567');
  });
  it('classifies books: live, stale, empty, one-sided', () => {
    expect(bookState(book(), 2000)).toBe('live');
    expect(bookState(book(), 1000 + 120_001)).toBe('stale');
    expect(bookState(book({ bids: [], asks: [] }), 2000)).toBe('empty');
    expect(bookState(book({ bids: [] }), 2000)).toBe('one_sided');
  });
  it('builds ladders and charts from real fills only', () => {
    const l = ladder(book().asks, 1980);
    expect(l.map((r) => r.cum)).toEqual([480, 1980]);
    expect(l[1]!.share).toBe(1);
    expect(chartPoints([])).toEqual([]);
    const f = [1, 2, 3].map((n) => ({ fillId: `f${n}`, tick: n, price: 100 + n * 10, qty: n, side: 'buy' as const }));
    expect(ohlc(f)).toEqual({ open: 110, high: 130, low: 110, close: 130, volume: 6 });
    expect(chartPoints(f).map((p) => p.y)).toEqual([0, 0.5, 1]);
    expect(chartPoints(f.slice(0, 1))).toEqual([]);
  });
});

describe('G08 mock source (lab fixture) behaves like the contract', () => {
  it('prices 600 wood across two levels: 480 x 4.30 + 120 x 4.35 + 1% fee', async () => {
    const { s } = src();
    const q = await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 600 });
    expect(q.levels).toEqual([{ price: 430, qty: 480 }, { price: 435, qty: 120 }]);
    expect(q.gross).toBe(258_600);
    expect(q.fee).toBe(2586);
    expect(q.total).toBe(261_186);
    expect(q.filled).toBe(600);
    expect(q.ok).toBe(true);
  });
  it('partial fill when depth is short, zero depth, bad quantity, funds and stock', async () => {
    const { s } = src();
    const big = await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 5000 });
    expect(big.filled).toBeLessThan(5000);
    expect(big.unfilled).toBe(5000 - big.filled);
    const z = src('zero_depth').s;
    expect((await z.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 10 })).reason).toBe('no_depth');
    expect((await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 0 })).reason).toBe('bad_qty');
    expect((await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 1.5 })).reason).toBe('bad_qty');
    const d = src('deep').s;
    const dq = await d.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 100_000 });
    expect(dq.reason).toBe('funds');
    expect((await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'sell', qty: 9999 })).reason).toBe('stock');
  });
  it('submit fills once, conserves money and stock, and a replay does nothing', async () => {
    const { s } = src();
    const w0 = await s.wallet('lakeside');
    const q = await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 600 });
    const r = await s.submit(q.quoteId);
    expect(r.status).toBe('filled');
    const w1 = await s.wallet('lakeside');
    expect(w0.cash - w1.cash).toBe(q.total);
    expect(w1.stock.wood! - w0.stock.wood!).toBe(600);
    expect((await s.submit(q.quoteId)).status).toBe('rejected');
    expect((await s.wallet('lakeside')).cash).toBe(w1.cash);
    expect(validateBook(await s.book('lakeside', 'wood'))).toEqual([]);
  });
  it('a price move or an expiry makes a quote stale and nothing is filled', async () => {
    const { s, clock } = src();
    const q = await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 10 });
    s.tickPrice('lakeside', 'wood');
    const b = await s.book('lakeside', 'wood');
    expect(quoteHealth(q, b, clock.t)).toBe('revision');
    expect(await s.submit(q.quoteId)).toMatchObject({ status: 'stale', reason: 'revision', filled: 0 });
    const q2 = await s.quote({ marketId: 'lakeside', itemId: 'wood', side: 'buy', qty: 10 });
    clock.t += 21_000;
    expect(quoteHealth(q2, await s.book('lakeside', 'wood'), clock.t)).toBe('expired');
    expect(await s.submit(q2.quoteId)).toMatchObject({ status: 'stale', reason: 'expired' });
  });
  it('every scenario and region/item combination yields a valid book', async () => {
    for (const sc of ['normal', 'zero_depth', 'deep', 'one_sided', 'no_fills', 'stale'] as const) {
      const { s } = src(sc);
      for (const r of s.regions()) for (const i of s.items(r.marketId)) expect(validateBook(await s.book(r.marketId, i.itemId)), `${sc} ${r.marketId} ${i.itemId}`).toEqual([]);
    }
  });
});

describe('G08 no mock data in production', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  it('only the lab and the entry switch import the labs or the mock', () => {
    const bad = walk('client/src')
      .filter((f) => /\.(ts|css)$/.test(f) && !f.includes('/labs/'))
      .filter((f) => /labs\/exchange|exchange-mock/.test(readFileSync(f, 'utf8')) && !f.endsWith('entry.ts'));
    expect(bad).toEqual([]);
    for (const f of ['view', 'derive', 'dto']) expect(readFileSync(`client/src/exchange/${f}.ts`, 'utf8')).not.toMatch(/from '[^']*labs|exchange-mock/);
    expect(readFileSync('client/src/entry.ts', 'utf8')).toContain("import('./labs/exchange')");
  });
});
