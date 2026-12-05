import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { CONTAINER_SLOTS, CONTAINER_STACK_MAX } from '../shared/container.ts';
import { unitWeight } from '../shared/weight.ts';
import { categoryOf, massOf, planTransfer, rowKey, rowMove, unitsOf, visibleRows, type Filter } from '../client/src/storage/derive.ts';
import type { StMove, StPlace, StRow } from '../client/src/storage/dto.ts';
import { createStorageMock } from '../client/src/labs/storage-mock.ts';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const place = (rows: StRow[], over: Partial<StPlace> = {}): StPlace => ({
  id: 'p',
  kind: 'crate',
  name: { ru: 'п', en: 'p' },
  where: { ru: 'г', en: 'w' },
  owner: { ru: 'в', en: 'o' },
  access: 'public',
  canPut: true,
  canTake: true,
  rowsCap: CONTAINER_SLOTS,
  stackMax: CONTAINER_STACK_MAX,
  revision: 1,
  rows,
  ...over,
});
const filt = (over: Partial<Filter> = {}): Filter => ({ q: '', cat: 'all', sort: 'name', ...over });
const totals = (places: StPlace[]): Record<string, number> => {
  const t: Record<string, number> = {};
  for (const p of places) for (const r of p.rows) t[rowKey(r)] = (t[rowKey(r)] ?? 0) + r.qty;
  return t;
};

describe('G05 mass and rows are different things', () => {
  it('1000 wood is one row and 1200 kg; ten unique tools are ten rows and a few kg', () => {
    const wood: StRow[] = [{ itemId: 'wood', qty: 1000 }];
    expect(wood.length).toBe(1);
    expect(massOf(wood)).toBeCloseTo(1000 * unitWeight('wood'));
    expect(unitsOf(wood)).toBe(1000);
    const tools: StRow[] = Array.from({ length: 10 }, (_, i) => ({ itemId: 'axe', qty: 1, g: 1, dur: 1, uid: `u${i}` }));
    expect(tools.length).toBe(10);
    expect(massOf(tools)).toBeCloseTo(10 * unitWeight('axe'));
  });
});

describe('G05 transfer simulation', () => {
  it('moves everything that fits and merges into the existing row', () => {
    const r = planTransfer(place([{ itemId: 'wood', qty: 600 }]), place([{ itemId: 'wood', qty: 100 }]), [{ itemId: 'wood', qty: 600 }]);
    expect(r.moved).toEqual([{ itemId: 'wood', qty: 600 }]);
    expect(r.retained).toEqual([]);
    expect(r.toRows).toEqual([{ itemId: 'wood', qty: 700 }]);
    expect(r.fromRows).toEqual([]);
  });
  it('stack limit: the rest is retained in the source with a reason', () => {
    const r = planTransfer(place([{ itemId: 'wood', qty: 600 }]), place([{ itemId: 'wood', qty: 980 }]), [{ itemId: 'wood', qty: 600 }]);
    expect(r.moved[0]!.qty).toBe(19);
    expect(r.retained).toEqual([{ move: { itemId: 'wood', qty: 600 }, qty: 581, reason: 'stack_max' }]);
    expect(r.fromRows[0]!.qty).toBe(581);
    expect(r.toRows[0]!.qty).toBe(999);
  });
  it('full destination: a new item does not fit and stays; an existing row still takes units', () => {
    const rows = Array.from({ length: CONTAINER_SLOTS }, (_, i) => ({ itemId: i === 0 ? 'wood' : `x${i}`, qty: 5 }));
    const full = place(rows);
    const a = planTransfer(place([{ itemId: 'stone', qty: 30 }]), full, [{ itemId: 'stone', qty: 30 }]);
    expect(a.moved).toEqual([]);
    expect(a.retained[0]).toMatchObject({ qty: 30, reason: 'full_rows' });
    const b = planTransfer(place([{ itemId: 'wood', qty: 30 }]), full, [{ itemId: 'wood', qty: 30 }]);
    expect(b.moved[0]!.qty).toBe(30);
  });
  it('unique items keep uid, grade, durability and maker, take their own row, and never merge', () => {
    const axe: StRow = { itemId: 'axe', qty: 1, g: 4, dur: 0.37, uid: 'zz9', by: 'Anna' };
    const r = planTransfer(place([axe]), place([{ itemId: 'axe', qty: 1, g: 4, dur: 0.37, uid: 'other' }]), [rowMove(axe)]);
    expect(r.toRows).toHaveLength(2);
    expect(r.toRows.find((x) => x.uid === 'zz9')).toEqual(axe);
    const full = place(Array.from({ length: CONTAINER_SLOTS }, (_, i) => ({ itemId: `y${i}`, qty: 1 })));
    const blocked = planTransfer(place([axe]), full, [rowMove(axe)]);
    expect(blocked.retained[0]!.reason).toBe('full_rows');
    expect(blocked.fromRows).toEqual([axe]);
  });
  it('graded stacks do not merge with plain ones', () => {
    const r = planTransfer(place([{ itemId: 'wood', qty: 5, g: 2 }]), place([{ itemId: 'wood', qty: 50 }]), [{ itemId: 'wood', g: 2, qty: 5 }]);
    expect(r.toRows).toEqual([{ itemId: 'wood', qty: 50 }, { itemId: 'wood', qty: 5, g: 2 }]);
  });
  it('rights and missing units are reported, nothing moves', () => {
    const src = place([{ itemId: 'wood', qty: 10 }]);
    expect(planTransfer({ ...src, canTake: false }, place([]), [{ itemId: 'wood', qty: 10 }]).retained[0]!.reason).toBe('denied_take');
    expect(planTransfer(src, place([], { canPut: false }), [{ itemId: 'wood', qty: 10 }]).retained[0]!.reason).toBe('denied_put');
    const m = planTransfer(src, place([]), [{ itemId: 'wood', qty: 25 }]);
    expect(m.moved[0]!.qty).toBe(10);
    expect(m.retained[0]).toMatchObject({ qty: 15, reason: 'missing' });
    expect(planTransfer(src, place([]), [{ itemId: 'stone', qty: 1 }]).retained[0]!.reason).toBe('missing');
  });
  it('conserves every unit over thousands of random transfers across four places', () => {
    let seed = 12345;
    const rnd = (n: number): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % n;
    };
    const ids = ['wood', 'stone', 'plank', 'fiber', 'rope', 'leather', 'charcoal', 'cloth', 'flour', 'brick', 'bone', 'ingot', 'hide', 'scrap', 'meat'];
    const mk = (id: string, cap: number, max: number, rows: StRow[]): StPlace => place(rows, { id, rowsCap: cap, stackMax: max });
    let ps = [
      mk('a', 20, 9999, [{ itemId: 'wood', qty: 7000 }, { itemId: 'stone', qty: 3000 }, { itemId: 'axe', qty: 1, g: 2, dur: 0.5, uid: 'a1' }]),
      mk('b', 12, 999, ids.slice(0, 11).map((itemId) => ({ itemId, qty: 400 }))),
      mk('c', 40, 9999, [{ itemId: 'plank', qty: 4000 }, { itemId: 'wood', qty: 20, g: 3 }]),
      mk('d', 12, 999, []),
    ];
    const before = totals(ps);
    for (let i = 0; i < 4000; i++) {
      const from = ps[rnd(4)]!;
      const to = ps[rnd(4)]!;
      if (from === to || !from.rows.length) continue;
      const row = from.rows[rnd(from.rows.length)]!;
      const move: StMove = { ...rowMove(row), qty: row.uid ? 1 : 1 + rnd(row.qty + 5) };
      const plan = planTransfer(from, to, [move]);
      from.rows = plan.fromRows;
      to.rows = plan.toRows;
      ps = [...ps];
      for (const p of ps) {
        expect(p.rows.length).toBeLessThanOrEqual(p.rowsCap);
        for (const r of p.rows) {
          expect(r.qty).toBeGreaterThan(0);
          expect(r.qty).toBeLessThanOrEqual(p.stackMax);
        }
      }
    }
    expect(totals(ps)).toEqual(before);
  });
});

describe('G05 search, filters and sort', () => {
  const rows: StRow[] = [
    { itemId: 'wood', qty: 40 },
    { itemId: 'stone', qty: 400 },
    { itemId: 'axe', qty: 1, g: 2, dur: 0.8, uid: 'a7f3' },
    { itemId: 'bread', qty: 6 },
    { itemId: 'hide_vest', qty: 1, g: 3, dur: 0.9, uid: 'v4d0' },
  ];
  it('categories', () => {
    expect(categoryOf('axe')).toBe('tools');
    expect(categoryOf('bread')).toBe('food');
    expect(categoryOf('vegetables')).toBe('food'); // I9 crop food
    expect(categoryOf('hide_vest')).toBe('gear');
    expect(categoryOf('wood')).toBe('materials');
    expect(visibleRows(rows, filt({ cat: 'tools' }), 'en').map((r) => r.itemId)).toEqual(['axe']);
  });
  it('search by RU name, EN name, id and uid', () => {
    expect(visibleRows(rows, filt({ q: 'дерев' }), 'ru').map((r) => r.itemId)).toEqual(['wood']);
    expect(visibleRows(rows, filt({ q: 'Stone' }), 'ru').map((r) => r.itemId)).toEqual(['stone']);
    expect(visibleRows(rows, filt({ q: 'a7f3' }), 'en').map((r) => r.itemId)).toEqual(['axe']);
    expect(visibleRows(rows, filt({ q: 'nothing-here' }), 'en')).toEqual([]);
  });
  it('sorts by quantity and by mass', () => {
    expect(visibleRows(rows, filt({ sort: 'qty' }), 'en')[0]!.itemId).toBe('stone');
    expect(visibleRows(rows, filt({ sort: 'mass' }), 'en')[0]!.itemId).toBe('stone');
  });
});

describe('G05 lab authority: reload, retry after a lost reply, thousands', () => {
  beforeEach(() => store.clear());
  const total = async (m: ReturnType<typeof createStorageMock>): Promise<Record<string, number>> => totals(await m.places());

  it('moves thousands from the warehouse to the bag and the units are all still somewhere', async () => {
    const m = createStorageMock();
    const before = await total(m);
    const r = await m.transfer({ fromId: 'wh:home', toId: 'bag', requestId: 'big', moves: [{ itemId: 'wood', qty: 4200 }] });
    expect(r.ok && r.moved[0]!.qty).toBe(4200);
    expect(await total(m)).toEqual(before);
    const bag = (await m.places()).find((p) => p.id === 'bag')!;
    expect(bag.rows.find((x) => x.itemId === 'wood' && !x.g)!.qty).toBe(4240);
  });

  it('a full crate keeps what does not fit, and a reload (new mock instance) sees the same state', async () => {
    const m = createStorageMock();
    const r = await m.transfer({ fromId: 'bag', toId: 'crate:shared', requestId: 'c1', moves: [{ itemId: 'wood', qty: 40 }, { itemId: 'meat', qty: 8 }, { itemId: 'bread', qty: 6 }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.moved.map((x) => `${x.itemId}:${x.qty}`)).toEqual(['wood:19', 'meat:8']);
    expect(r.retained.map((x) => `${x.move.itemId}:${x.qty}:${x.reason}`).sort()).toEqual(['bread:6:full_rows', 'wood:21:stack_max']);
    const again = createStorageMock();
    const bag = (await again.places()).find((p) => p.id === 'bag')!;
    expect(bag.rows.find((x) => x.itemId === 'wood' && !x.g)!.qty).toBe(21);
    expect(bag.rows.find((x) => x.itemId === 'bread')!.qty).toBe(6);
  });

  it('a lost reply then the same requestId: applied once, same answer, no duplicate and no loss', async () => {
    const m = createStorageMock();
    const before = await total(m);
    m.dropNext();
    const req = { fromId: 'wh:home', toId: 'bag', requestId: 'retry', moves: [{ itemId: 'stone', qty: 1000 }] };
    await expect(m.transfer(req)).rejects.toThrow();
    const mid = await total(m);
    expect(mid).toEqual(before);
    const bagMid = (await m.places()).find((p) => p.id === 'bag')!.rows.find((x) => x.itemId === 'stone' && !x.g)!.qty;
    expect(bagMid).toBe(1020);
    const r = await m.transfer(req);
    expect(r.ok && r.moved[0]!.qty).toBe(1000);
    expect((await m.places()).find((p) => p.id === 'bag')!.rows.find((x) => x.itemId === 'stone' && !x.g)!.qty).toBe(1020);
    expect(await total(m)).toEqual(before);
  });

  it('a unique tool keeps uid, grade and durability through bag -> crate -> bag', async () => {
    const m = createStorageMock();
    const axe = (await m.places()).find((p) => p.id === 'bag')!.rows.find((x) => x.uid === 'a7f3')!;
    const crate = (await m.places()).find((p) => p.id === 'crate:shared')!;
    expect(crate.rows.length).toBe(11);
    await m.transfer({ fromId: 'bag', toId: 'crate:shared', requestId: 'u1', moves: [rowMove(axe)] });
    const inCrate = (await m.places()).find((p) => p.id === 'crate:shared')!.rows.find((x) => x.uid === 'a7f3')!;
    expect(inCrate).toEqual(axe);
    await m.transfer({ fromId: 'crate:shared', toId: 'bag', requestId: 'u2', moves: [rowMove(inCrate)] });
    expect((await m.places()).find((p) => p.id === 'bag')!.rows.find((x) => x.uid === 'a7f3')).toEqual(axe);
  });

  it('a drop box takes items but gives nothing back', async () => {
    const m = createStorageMock();
    const put = await m.transfer({ fromId: 'bag', toId: 'drop:forest', requestId: 'd1', moves: [{ itemId: 'fiber', qty: 10 }] });
    expect(put.ok && put.moved[0]!.qty).toBe(10);
    const take = await m.transfer({ fromId: 'drop:forest', toId: 'bag', requestId: 'd2', moves: [{ itemId: 'fiber', qty: 10 }] });
    expect(take.ok && take.retained[0]!.reason).toBe('denied_take');
    expect((await m.places()).find((p) => p.id === 'drop:forest')!.rows[0]!.qty).toBe(10);
  });
});

describe('G05 production boundary', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  it('the mock is imported only by the lab and never by the component', () => {
    const files = walk('client/src').filter((f) => f.endsWith('.ts'));
    for (const f of files) {
      if (f.includes('/labs/')) continue;
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/storage-mock/);
    }
    for (const f of files.filter((x) => x.includes('/storage/'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/labs\//);
  });
});
