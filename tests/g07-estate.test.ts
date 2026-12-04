import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { denyReason, filterProps, isVisible, permsOf, routeInfo, summaryOf, visibleProps, type Filter } from '../client/src/estate/derive.ts';
import type { EsProperty, EsState } from '../client/src/estate/dto.ts';
import { VIEWERS, createEstateMock } from '../client/src/labs/estate-mock.ts';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const F = (o: Partial<Filter> = {}): Filter => ({ q: '', kind: 'all', scope: 'all', sort: 'near', ...o });
const stateFor = async (viewer: string): Promise<EsState> => createEstateMock({ viewer }).read();
const ids = (l: EsProperty[]): string[] => l.map((p) => p.id);

beforeEach(() => store.clear());

describe('G07 30 mixed properties and who may see them', () => {
  it('the fixture has 30 properties of five kinds', () => {
    const raw = createEstateMock().raw();
    expect(raw).toHaveLength(30);
    expect(summaryOf(raw).byKind).toEqual({ land: 6, building: 8, workshop: 6, storage: 6, transport: 4 });
  });
  it('the source sends only what the viewer may know; personal things of others are absent, not greyed out', async () => {
    const a = await stateFor('A');
    const b = await stateFor('B');
    const c = await stateFor('C');
    const g = await stateFor('G');
    expect(a.props).toHaveLength(26);
    expect(ids(a.props)).not.toContain('crate-boris');
    expect(ids(a.props)).toContain('boat-old');
    expect(b.props).toHaveLength(28);
    expect(ids(b.props)).not.toContain('plot-forest');
    expect(c.props).toHaveLength(24);
    expect(ids(g.props).sort()).toEqual(['bakery', 'crate-field', 'hall', 'tower-lake']);
  });
  it('the panel drops a leaked personal property again (belt and braces)', async () => {
    const a = await stateFor('A');
    const leaked = createEstateMock().raw().find((p) => p.id === 'crate-boris')!;
    expect(isVisible(leaked, a.viewer)).toBe(false);
    expect(visibleProps([...a.props, leaked], a.viewer)).toHaveLength(26);
    expect(filterProps({ ...a, props: [...a.props, leaked] }, F({ q: 'private' }), 'en')).toEqual([]);
  });
});

describe('G07 search, filters, sort', () => {
  it('search matches name, place, owner and type in RU and EN, all words must match', async () => {
    const a = await stateFor('A');
    expect(ids(filterProps(a, F({ q: 'forge' }), 'en'))).toEqual(['forge']);
    expect(ids(filterProps(a, F({ q: 'кузн' }), 'ru'))).toEqual(['forge']);
    expect(ids(filterProps(a, F({ q: 'boris' }), 'en')).sort()).toEqual(['boat-1', 'carpenter', 'house-boris', 'plot-pier', 'wh-pier']);
    expect(ids(filterProps(a, F({ q: 'pier crate' }), 'en'))).toEqual([]);
    expect(ids(filterProps(a, F({ q: 'pier warehouse' }), 'en'))).toEqual(['wh-pier']);
    expect(ids(filterProps(a, F({ q: 'ПРИЧАЛ лодка' }), 'ru'))).toEqual(['boat-1']);
    expect(filterProps(a, F({ q: 'zzz' }), 'en')).toEqual([]);
  });
  it('kind and whose filters', async () => {
    const a = await stateFor('A');
    expect(filterProps(a, F({ kind: 'storage' }), 'en')).toHaveLength(5);
    expect(ids(filterProps(a, F({ scope: 'attention' }), 'en')).sort()).toEqual(['boat-old', 'carpenter', 'forge', 'house-boris', 'loom', 'mill']);
    expect(filterProps(a, F({ scope: 'mine' }), 'en').every((p) => p.owner === 'A')).toBe(true);
    expect(ids(filterProps(a, F({ scope: 'public' }), 'en'))).toEqual(['hall']);
    const b = await stateFor('B');
    expect(ids(filterProps(b, F({ scope: 'public' }), 'en')).sort()).toEqual(['bakery', 'crate-field', 'hall', 'tower-lake']);
    expect(filterProps(a, F({ scope: 'family' }), 'en').every((p) => p.owner !== 'A' && p.access === 'family')).toBe(true);
  });
  it('sort: nearest is monotone in distance, name is alphabetical, status puts blocked first', async () => {
    const a = await stateFor('A');
    const d = filterProps(a, F({ sort: 'near' }), 'en').map((p) => Math.hypot(p.x - a.viewer.x, p.z - a.viewer.z));
    expect(d).toEqual([...d].sort((x, y) => x - y));
    const n = filterProps(a, F({ sort: 'name' }), 'en').map((p) => p.name.en);
    expect(n).toEqual([...n].sort((x, y) => x.localeCompare(y, 'en')));
    expect(filterProps(a, F({ sort: 'status' }), 'en')[0]!.status).toBe('blocked');
  });
  it('5000 properties filter in well under a frame budget for a debounced search', async () => {
    const m = createEstateMock();
    m.setCount(5000);
    const s = await m.read();
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) filterProps(s, F({ q: 'pier warehouse', sort: 'near' }), 'en');
    expect((performance.now() - t0) / 5).toBeLessThan(120);
    expect(s.props.length).toBeGreaterThan(4000);
  });
});

describe('G07 rights come from the real matrix', () => {
  const find = async (viewer: string, id: string) => {
    const s = await stateFor(viewer);
    return { p: s.props.find((x) => x.id === id)!, v: s.viewer };
  };
  it('host on a family crate of another member: use, take, repair, and change access', async () => {
    const { p, v } = await find('A', 'wh-pier');
    expect(permsOf(p, v)).toEqual({ use: true, storeTake: true, repair: true, setAccess: true });
  });
  it('child on a family crate: use and repair, no take, no access change', async () => {
    const { p, v } = await find('C', 'crate-home');
    expect(permsOf(p, v)).toEqual({ use: true, storeTake: false, repair: true, setAccess: false });
    expect(denyReason(p, v, 'setAccess')).toBe('owner_only');
  });
  it('guest on a public crate may put but not take; an adult may take', async () => {
    const g = await find('G', 'crate-field');
    expect(permsOf(g.p, g.v)).toMatchObject({ use: true, storeTake: false, setAccess: false });
    const b = await find('B', 'crate-field');
    expect(permsOf(b.p, b.v)).toMatchObject({ use: true, storeTake: true, setAccess: false });
  });
  it('a landmark can be used and repaired but never re-labelled, even by the host', async () => {
    const { p, v } = await find('A', 'hall');
    expect(permsOf(p, v)).toEqual({ use: true, storeTake: false, repair: true, setAccess: false });
    expect(denyReason(p, v, 'setAccess')).toBe('landmark');
  });
  it('the owner of a personal property can do everything', async () => {
    const { p, v } = await find('A', 'plot-forest');
    expect(permsOf(p, v)).toEqual({ use: true, storeTake: true, repair: true, setAccess: true });
  });
});

describe('G07 route hint', () => {
  const v = { id: 'A', name: 'A', host: true, profile: 'adult' as const, x: 0, z: 0 };
  const at = (x: number, z: number) => ({ x, z }) as EsProperty;
  it('compass in the map convention: +x east, +z south', () => {
    expect(routeInfo(v, at(0, -100), 'en')).toMatchObject({ dir: 'N', arrow: '↑', dist: 100 });
    expect(routeInfo(v, at(100, 0), 'en').dir).toBe('E');
    expect(routeInfo(v, at(0, 100), 'ru').dir).toBe('Ю');
    expect(routeInfo(v, at(-100, 0), 'ru').dir).toBe('З');
    expect(routeInfo(v, at(100, -100), 'en').dir).toBe('NE');
    expect(routeInfo(v, at(-100, 100), 'en').dir).toBe('SW');
  });
});

describe('G07 lab authority', () => {
  const acc = (id: string, access: 'personal' | 'family' | 'public', revision: number, requestId: string) => ({ id, access, revision, requestId });
  it('owner changes access: applied, revision bumped, and a second client sees it', async () => {
    const m = createEstateMock({ viewer: 'A' });
    const p = (await m.read()).props.find((x) => x.id === 'crate-home')!;
    const r = await m.setAccess(acc('crate-home', 'public', p.revision, 'r1'));
    expect(r.ok).toBe(true);
    const again = createEstateMock({ viewer: 'B' });
    expect((await again.read()).props.find((x) => x.id === 'crate-home')).toMatchObject({ access: 'public', revision: p.revision + 1 });
  });
  it('refuses a child, a stale revision, and an unknown or hidden id (hidden looks like unknown, never "denied")', async () => {
    const c = createEstateMock({ viewer: 'C' });
    const p = (await c.read()).props.find((x) => x.id === 'crate-home')!;
    expect(await c.setAccess(acc('crate-home', 'public', p.revision, 'x1'))).toMatchObject({ ok: false, reason: 'denied' });
    expect(await c.setAccess(acc('crate-boris', 'public', 1, 'x2'))).toMatchObject({ ok: false, reason: 'unknown' });
    expect(await c.setAccess(acc('nope', 'public', 1, 'x3'))).toMatchObject({ ok: false, reason: 'unknown' });
    const a = createEstateMock({ viewer: 'A' });
    expect(await a.setAccess(acc('crate-home', 'personal', p.revision + 5, 'x4'))).toMatchObject({ ok: false, reason: 'stale' });
    expect((await a.read()).props.find((x) => x.id === 'crate-home')!.access).toBe('family');
    const hall = (await a.read()).props.find((x) => x.id === 'hall')!;
    expect(await a.setAccess(acc('hall', 'personal', hall.revision, 'x5'))).toMatchObject({ ok: false, reason: 'denied' });
  });
  it('a lost reply then the same request id is a replay and changes the property once', async () => {
    const m = createEstateMock({ viewer: 'A' });
    const p = (await m.read()).props.find((x) => x.id === 'wh-home')!;
    m.dropNext();
    await expect(m.setAccess(acc('wh-home', 'public', p.revision, 'same'))).rejects.toThrow();
    const r = await m.setAccess(acc('wh-home', 'public', p.revision, 'same'));
    expect(r).toMatchObject({ ok: true, replay: true });
    expect((await m.read()).props.find((x) => x.id === 'wh-home')!.revision).toBe(p.revision + 1);
  });
  it('viewers table has the four roles', () => {
    expect(Object.keys(VIEWERS)).toEqual(['A', 'B', 'C', 'G']);
  });
});

describe('G07 production boundary', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  it('the mock is imported only by the lab, never by the component', () => {
    const files = walk('client/src').filter((f) => f.endsWith('.ts'));
    for (const f of files) {
      if (f.includes('/labs/')) continue;
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/estate-mock/);
    }
    for (const f of files.filter((x) => x.includes('/estate/'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/labs\//);
  });
});
