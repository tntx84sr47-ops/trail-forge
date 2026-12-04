import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { BLUEPRINT_IDS, blueprintCost } from '../shared/blueprints.ts';
import { cancelPlan, itemName, lineMissing, planDeposit, siteProgress, stageStates, stagesFromBlueprint } from '../client/src/construction/derive.ts';
import type { CnSite, CnSource } from '../client/src/construction/dto.ts';
import { createConstructionMock } from '../client/src/labs/construction-mock.ts';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const site = (over: Partial<CnSite> = {}): CnSite => ({
  siteId: 's',
  blueprintId: 'house',
  name: { ru: 'д', en: 'h' },
  mat: 'wood',
  status: 'building',
  role: 'owner',
  revision: 1,
  asOf: 0,
  stages: stagesFromBlueprint('house', 'wood'),
  reserves: [],
  log: [],
  ...over,
});
const src = (id: string, distM: number, stock: Record<string, number>, authorized = true): CnSource => ({
  id,
  kind: 'crate',
  name: { ru: id, en: id },
  distM,
  authorized,
  ...(authorized ? {} : { why: 'locked' as const }),
  stock,
});
const sumStock = async (m: ReturnType<typeof createConstructionMock>, itemId: string): Promise<number> => {
  const a = await m.sources('s-house');
  const b = await createConstructionMock(m.actor === 'A' ? 'B' : 'A').sources('s-house');
  const seen = new Map<string, number>();
  for (const s of [...a, ...b]) seen.set(s.id, s.stock[itemId] ?? 0);
  return [...seen.values()].reduce((x, y) => x + y, 0);
};

describe('G04 stages from the real blueprints', () => {
  it('stage lines add up to blueprintCost for every blueprint and material', () => {
    for (const id of BLUEPRINT_IDS)
      for (const mat of ['wood', 'stone'] as const) {
        const sum: Record<string, number> = {};
        for (const st of stagesFromBlueprint(id, mat)) for (const l of st.lines) sum[l.itemId] = (sum[l.itemId] ?? 0) + l.need;
        expect(sum, `${id}/${mat}`).toEqual(blueprintCost(id, mat));
      }
  });
  it('house is foundation then walls and only the first is active', () => {
    const s = site();
    expect(s.stages.map((x) => x.id)).toEqual(['foundation', 'walls']);
    expect(stageStates(s).map((x) => x.state)).toEqual(['active', 'pending']);
    expect(stagesFromBlueprint('warehouse', 'stone').map((x) => x.id)).toContain('fittings');
  });
  it('progress and missing follow need, delivered and reserved', () => {
    const s = site();
    const l = s.stages[0]!.lines[0]!;
    l.delivered = 3;
    l.reserved = 4;
    expect(lineMissing(l)).toBe(l.need - 7);
    const p = siteProgress(s);
    expect(p.done).toBe(3);
    expect(p.reserved).toBe(4);
  });
  it('names exist in RU and EN', () => {
    expect(itemName('wood', 'ru')).toBe('Дерево');
    expect(itemName('wood', 'en')).toBe('Wood');
  });
});

describe('G04 deposit preview', () => {
  const need = (): number => site().stages[0]!.lines.find((l) => l.itemId === 'wood')!.need;
  it('takes the nearest source first and never more than the line misses', () => {
    const plan = planDeposit(site(), [src('far', 10, { wood: 999 }), src('near', 2, { wood: 5 })], new Set(['far', 'near']), 12);
    expect(plan.picks[0]).toEqual({ sourceId: 'near', itemId: 'wood', qty: 5 });
    expect(plan.picks[1]).toEqual({ sourceId: 'far', itemId: 'wood', qty: need() - 5 });
    expect(plan.short.wood).toBeUndefined();
  });
  it('skips unauthorized, too far and unchosen sources and reports a shortage', () => {
    const plan = planDeposit(site(), [src('lock', 1, { wood: 99 }, false), src('away', 40, { wood: 99 }), src('off', 1, { wood: 99 }), src('ok', 3, { wood: 2 })], new Set(['lock', 'away', 'ok']), 12);
    expect(plan.picks).toEqual([{ sourceId: 'ok', itemId: 'wood', qty: 2 }]);
    expect(plan.skipped.map((s) => s.sourceId).sort()).toEqual(['away', 'lock']);
    expect(plan.short.wood).toBe(need() - 2);
  });
  it('plans nothing for a visitor, a cancelled site or an empty source', () => {
    const s = [src('a', 1, { wood: 50 })];
    expect(planDeposit(site({ role: 'visitor' }), s, new Set(['a']), 12).picks).toEqual([]);
    expect(planDeposit(site({ status: 'cancelled' }), s, new Set(['a']), 12).picks).toEqual([]);
    expect(planDeposit(site(), [src('a', 1, {})], new Set(['a']), 12).picks).toEqual([]);
  });
});

describe('G04 cancel refund rule', () => {
  it('refunds only to allowed sources and keeps the rest held', () => {
    const plan = cancelPlan(
      [
        { itemId: 'wood', qty: 5, sourceId: 'bag:A', by: 'Anna' },
        { itemId: 'wood', qty: 3, sourceId: 'bag:B', by: 'Ben' },
        { itemId: 'wood', qty: 2, sourceId: 'bag:A', by: 'Anna' },
      ],
      new Set(['bag:A']),
    );
    expect(plan.refunds).toEqual([{ sourceId: 'bag:A', itemId: 'wood', qty: 7 }]);
    expect(plan.held).toEqual([{ sourceId: 'bag:B', itemId: 'wood', qty: 3 }]);
  });
});

describe('G04 mock authority (two clients, one store)', () => {
  beforeEach(() => store.clear());
  const first = async (m: ReturnType<typeof createConstructionMock>) => (await m.sites()).find((s) => s.siteId === 's-house')!;

  it('A and B both deposit into one active stage and it commits when covered', async () => {
    const a = createConstructionMock('A');
    const b = createConstructionMock('B');
    let s = await first(a);
    const wood0 = s.stages[0]!.lines.find((l) => l.itemId === 'wood')!.need;
    const r1 = await a.deposit({ siteId: s.siteId, revision: s.revision, requestId: 'x1', picks: [{ sourceId: 'bag:A', itemId: 'wood', qty: 10 }] });
    expect(r1.ok).toBe(true);
    s = await first(b);
    expect(s.stages[0]!.lines.find((l) => l.itemId === 'wood')!.reserved).toBe(10);
    const r2 = await b.deposit({ siteId: s.siteId, revision: s.revision, requestId: 'y1', picks: [{ sourceId: 'bag:B', itemId: 'wood', qty: wood0 - 10 > 14 ? 14 : wood0 - 10 }, { sourceId: 'crate:shared', itemId: 'wood', qty: Math.max(0, wood0 - 10 - 14) }] });
    expect(r2.ok).toBe(true);
    const done = await first(a);
    const l = done.stages[0]!.lines.find((x) => x.itemId === 'wood')!;
    expect(l.delivered).toBe(wood0);
    expect(l.reserved).toBe(0);
    expect(stageStates(done)[0]!.state).toBe('done');
    expect(done.log.some((e) => e.kind === 'commit')).toBe(true);
  });

  it('is idempotent by requestId, rejects stale revisions, over-deposits, far, foreign and stock', async () => {
    const a = createConstructionMock('A');
    const s = await first(a);
    const req = { siteId: s.siteId, revision: s.revision, requestId: 'same', picks: [{ sourceId: 'bag:A', itemId: 'wood', qty: 4 }] };
    expect((await a.deposit(req)).ok).toBe(true);
    const again = await a.deposit(req);
    expect(again.ok).toBe(true);
    expect((await first(a)).stages[0]!.lines.find((l) => l.itemId === 'wood')!.reserved).toBe(4);
    expect(await a.deposit({ ...req, requestId: 'n2' })).toMatchObject({ ok: false, reason: 'stale' });
    const cur = await first(a);
    const go = (picks: { sourceId: string; itemId: string; qty: number }[], id: string) => a.deposit({ siteId: cur.siteId, revision: cur.revision, requestId: id, picks });
    expect(await go([{ sourceId: 'bag:A', itemId: 'wood', qty: 9999 }], 'o')).toMatchObject({ ok: false, reason: 'stock' });
    expect(await go([{ sourceId: 'crate:shared', itemId: 'wood', qty: 999 }], 'o2')).toMatchObject({ ok: false, reason: 'stock' });
    a.setStock('crate:shared', 'wood', 5000);
    expect(await go([{ sourceId: 'crate:shared', itemId: 'wood', qty: 999 }], 'o3')).toMatchObject({ ok: false, reason: 'over' });
    expect(await go([{ sourceId: 'wh:far', itemId: 'wood', qty: 1 }], 'f')).toMatchObject({ ok: false, reason: 'far' });
    expect(await go([{ sourceId: 'bag:B', itemId: 'wood', qty: 1 }], 'b')).toMatchObject({ ok: false, reason: 'denied' });
    expect(await go([], 'e')).toMatchObject({ ok: false, reason: 'nothing' });
  });

  it('a visitor cannot deposit and cannot cancel; B cannot use the owner warehouse', async () => {
    const b = createConstructionMock('B');
    const foreign = (await b.sites()).find((s) => s.siteId === 's-foreign')!;
    expect(foreign.role).toBe('owner');
    const a = createConstructionMock('A');
    const fa = (await a.sites()).find((s) => s.siteId === 's-foreign')!;
    expect(fa.role).toBe('visitor');
    expect(await a.deposit({ siteId: 's-foreign', revision: fa.revision, requestId: 'v', picks: [{ sourceId: 'bag:A', itemId: 'wood', qty: 1 }] })).toMatchObject({ ok: false, reason: 'denied' });
    expect(await a.cancel('s-foreign', fa.revision, 'vc')).toMatchObject({ ok: false, reason: 'denied' });
    const s = await first(b);
    const src2 = await b.sources(s.siteId);
    expect(src2.find((x) => x.id === 'wh:home')!.authorized).toBe(false);
    expect(await b.deposit({ siteId: s.siteId, revision: s.revision, requestId: 'w', picks: [{ sourceId: 'wh:home', itemId: 'wood', qty: 1 }] })).toMatchObject({ ok: false, reason: 'denied' });
  });

  it('cancel refunds only allowed reserves, holds the rest, never returns committed material, conserves units', async () => {
    const a = createConstructionMock('A');
    const b = createConstructionMock('B');
    const total0 = await sumStock(a, 'wood');
    let s = await first(a);
    await a.deposit({ siteId: s.siteId, revision: s.revision, requestId: 'a1', picks: [{ sourceId: 'bag:A', itemId: 'wood', qty: 6 }] });
    s = await first(b);
    await b.deposit({ siteId: s.siteId, revision: s.revision, requestId: 'b1', picks: [{ sourceId: 'bag:B', itemId: 'wood', qty: 5 }] });
    s = await first(a);
    const res = await a.cancel(s.siteId, s.revision, 'c1');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.refunds).toEqual([{ sourceId: 'bag:A', itemId: 'wood', qty: 6 }]);
    expect(res.held).toEqual([{ sourceId: 'bag:B', itemId: 'wood', qty: 5 }]);
    expect(res.site.status).toBe('cancelled');
    expect(res.site.stages[0]!.lines.find((l) => l.itemId === 'wood')!.reserved).toBe(5);
    const bs = await first(b);
    const back = await b.cancel(bs.siteId, bs.revision, 'c2');
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.refunds).toEqual([{ sourceId: 'bag:B', itemId: 'wood', qty: 5 }]);
    expect(back.site.reserves).toEqual([]);
    expect(await sumStock(a, 'wood')).toBe(total0);
    expect(await a.deposit({ siteId: s.siteId, revision: back.site.revision, requestId: 'late', picks: [{ sourceId: 'bag:A', itemId: 'wood', qty: 1 }] })).toMatchObject({ ok: false, reason: 'closed' });
  });

  it('material in a finished stage is not refunded on cancel', async () => {
    const a = createConstructionMock('A');
    a.setStock('bag:A', 'wood', 500);
    a.setStock('bag:A', 'plank', 0);
    let s = await first(a);
    const stage = s.stages[0]!;
    const picks = stage.lines.map((l) => ({ sourceId: 'bag:A', itemId: l.itemId, qty: l.need }));
    for (const p of picks) a.setStock('bag:A', p.itemId, p.qty + 7);
    const r = await a.deposit({ siteId: s.siteId, revision: s.revision, requestId: 'full', picks });
    expect(r.ok && r.committed).toEqual(['foundation']);
    s = await first(a);
    const c = await a.cancel(s.siteId, s.revision, 'cx');
    expect(c.ok && c.refunds).toEqual([]);
    const bag = (await a.sources(s.siteId)).find((x) => x.id === 'bag:A')!;
    expect(bag.stock.wood).toBe(picks.find((p) => p.itemId === 'wood')!.qty + 7 - picks.find((p) => p.itemId === 'wood')!.qty);
  });
});

describe('G04 production boundary', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  it('the mock is imported only by the lab and never by the component', () => {
    const files = walk('client/src').filter((f) => f.endsWith('.ts'));
    for (const f of files) {
      if (f.includes('/labs/')) continue;
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/construction-mock/);
    }
    for (const f of files.filter((x) => x.includes('/construction/'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/labs\//);
  });
});
