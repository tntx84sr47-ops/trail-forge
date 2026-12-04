import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { levelPower, requiredXp, xpAtLevel } from '../shared/progression.ts';
import { SKILL_BRANCHES, emptyRanks, skillEffects, skillPointsFree, type SkillBranch } from '../shared/skills.ts';
import type { GameState } from '../shared/types.ts';
import { aggregateLog, curveRows, effectsOf, fmtStat, nodeInfo, pointsInfo, summaryOf, xpView } from '../client/src/progression/derive.ts';
import type { PrLogEntry, PrState } from '../client/src/progression/dto.ts';
import { createProgressionMock } from '../client/src/labs/progression-mock.ts';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const state = (level: number, hero: Partial<Record<SkillBranch, number>> = {}, jac: Partial<Record<SkillBranch, number>> = {}): PrState => ({
  revision: 1,
  viewerId: 'hero',
  partnerId: 'jacqueline',
  names: { hero: { ru: 'Вы', en: 'You' }, jacqueline: { ru: 'Жаклин', en: 'Jacqueline' } },
  level,
  xp: 0,
  ranks: { hero: { ...emptyRanks(), ...hero }, jacqueline: { ...emptyRanks(), ...jac } },
  log: [],
});
const real = (s: PrState): GameState => ({ player: { id: s.viewerId }, vitals: { level: s.level }, skills: s.ranks }) as unknown as GameState;

describe('G06 xp and level display = the real model', () => {
  it.each([5, 30, 150, 1000])('level %i: need, remaining, lifetime and next deltas come from shared/progression', (L) => {
    const x = xpView(L, 7);
    expect(x.need).toBe(requiredXp(L));
    expect(x.remaining).toBe(requiredXp(L) - 7);
    expect(x.lifetime).toBe(xpAtLevel(L) + 7);
    expect(x.next.maxHp).toBeCloseTo(levelPower(L + 1).maxHp - levelPower(L).maxHp, 12);
    expect(x.pct).toBeGreaterThan(0);
    expect(x.pct).toBeLessThan(1);
  });
  it('known anchors: level 150 costs 13,762 to the next level; +0.46 hp at 150, +0.014 at 1000, never a flat +10', () => {
    expect(requiredXp(150)).toBe(13762);
    expect(xpView(150, 0).next.maxHp).toBeCloseTo(0.464, 2);
    expect(xpView(1000, 0).next.maxHp).toBeCloseTo(0.0136, 3);
    expect(fmtStat(xpView(150, 0).next.maxHp, 'en')).toBe('0.46');
    expect(fmtStat(xpView(1000, 0).next.maxHp, 'en')).toBe('0.014');
    expect(fmtStat(xpView(1000, 0).next.maxHp, 'ru')).toBe('0,014');
    expect(fmtStat(10, 'en')).toBe('10');
    expect(xpView(2, 0).next.maxHp).toBeGreaterThan(10);
  });
  it('level curve rows follow levelPower and keep growing without a ceiling', () => {
    const rows = curveRows([5, 30, 150, 1000]);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.maxHp).toBeGreaterThan(rows[i - 1]!.maxHp);
    expect(rows[1]!.maxHp).toBeCloseTo(390, 6);
    expect(rows[3]!.maxHp).toBeLessThan(650);
  });
});

describe('G06 points are never unspendable', () => {
  it('level 1: no point, the next one at level 2; level 5: four free points', () => {
    expect(pointsInfo(state(1))).toMatchObject({ free: 0, nextAtLevel: 2, allLearned: false });
    expect(pointsInfo(state(5)).free).toBe(4);
  });
  it('after spending, the next point is at level spent+2; when all 20 ranks are learned the panel says so and no point is offered', () => {
    expect(pointsInfo(state(5, { builder: 4 }))).toMatchObject({ free: 0, nextAtLevel: 6 });
    const all = { builder: 5, tracker: 5, trader: 5, farmer: 5 };
    const p = pointsInfo(state(1000, all));
    expect(p).toMatchObject({ free: 0, open: 0, allLearned: true, nextAtLevel: null });
    expect(SKILL_BRANCHES.every((b) => !nodeInfo(state(1000, all), b, 5).canLearn)).toBe(true);
  });
  it('agrees with shared skillPointsFree on 2000 random states and never exceeds what is learnable', () => {
    let seed = 7;
    const rnd = (n: number): number => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
    for (let i = 0; i < 2000; i++) {
      const lvl = 1 + rnd(1200);
      const r = { builder: rnd(6), tracker: rnd(6), trader: rnd(6), farmer: rnd(6) };
      const spent = r.builder + r.tracker + r.trader + r.farmer;
      if (spent > lvl - 1) continue;
      const s = state(lvl, r);
      const p = pointsInfo(s);
      expect(p.free).toBe(skillPointsFree(real(s), 'hero'));
      expect(p.free).toBeLessThanOrEqual(p.open);
    }
  });
});

describe('G06 nodes show the real effects', () => {
  it('builder rank 2 for the viewer: gather +16%, from skillEffects, and the learned node shows the current value', () => {
    const s = state(30, { builder: 2 });
    const n = nodeInfo(s, 'builder', 2);
    expect(n.status).toBe('learned');
    expect(n.rows.find((r) => r.scope === 'own')!.now).toBeCloseTo(skillEffects(real(s)).gather, 12);
    expect(n.rows.find((r) => r.scope === 'own')!.now).toBeCloseTo(0.16, 12);
  });
  it('next / locked / planned statuses and learnability', () => {
    const s = state(10, { builder: 1 });
    expect(nodeInfo(s, 'builder', 1).status).toBe('learned');
    expect(nodeInfo(s, 'builder', 2)).toMatchObject({ status: 'next', canLearn: true, rankMet: true, pointMet: true });
    expect(nodeInfo(s, 'builder', 3)).toMatchObject({ status: 'locked', canLearn: false });
    for (const id of ['artisan', 'guardian'] as const) {
      for (let i = 1; i <= 5; i++) expect(nodeInfo(s, id, i)).toMatchObject({ status: 'planned', canLearn: false, rows: [] });
    }
    expect(nodeInfo(state(1), 'tracker', 1)).toMatchObject({ status: 'next', canLearn: false, pointMet: false });
  });
  it('a next rank shows now -> after equal to the real skillEffects with that rank', () => {
    for (const b of SKILL_BRANCHES) {
      for (let k = 0; k < 5; k++) {
        const s = state(100, { [b]: k });
        const after = skillEffects(real(state(100, { [b]: k + 1 })));
        const now = skillEffects(real(s));
        const n = nodeInfo(s, b, k + 1);
        const rowKeys = { builder: ['gather', 'project'], tracker: ['staminaCut'], trader: ['price'], farmer: ['farmCut'] }[b] as (keyof typeof now)[];
        expect(n.rows.map((r) => r.now)).toEqual(rowKeys.map((x) => now[x]));
        expect(n.rows.map((r) => r.at)).toEqual(rowKeys.map((x) => after[x]));
      }
    }
  });
  it('a family-best effect already covered by Jacqueline is reported as no change, not as a gain', () => {
    const s = state(30, {}, { trader: 2 });
    const n1 = nodeInfo(s, 'trader', 1);
    expect(n1.rows[0]).toMatchObject({ now: 0.1, at: 0.1, coveredBy: 'jacqueline' });
    const n3 = nodeInfo(s, 'trader', 3);
    expect(n3.rows[0]!.coveredBy).toBeNull();
    expect(n3.rows[0]!.at).toBeCloseTo(0.15, 12);
  });
  it('bag slots bonus needs two trained members and effectsOf matches skillEffects', () => {
    expect(effectsOf(state(30, { builder: 1 }, { trader: 1 })).bagSlots).toBe(4);
    expect(effectsOf(state(30, { builder: 1 })).bagSlots).toBe(0);
  });
});

describe('G06 history and summary', () => {
  const e = (id: string, t: number, xp: number, k: string): PrLogEntry => ({ id, t, xp, srcKey: k, src: { ru: k, en: k } });
  it('a gather spree collapses to one line and different sources stay apart', () => {
    const lines = aggregateLog([e('1', 1000, 1, 'wood'), e('2', 5000, 1, 'wood'), e('3', 9000, 1, 'wood'), e('4', 200_000, 12, 'bridge'), e('5', 201_000, 1, 'wood')]);
    expect(lines.map((l) => [l.key, l.xp, l.n])).toEqual([['wood', 1, 1], ['bridge', 12, 1], ['wood', 3, 3]]);
  });
  it('summary is plain language in both languages', () => {
    expect(summaryOf(state(1), 'en')).toContain('level 2');
    expect(summaryOf(state(5), 'ru')).toContain('Свободных очков: 4');
    expect(summaryOf(state(30, { builder: 2 }), 'en')).toMatch(/Builder 2.*gathering 16% faster/);
  });
});

describe('G06 lab authority', () => {
  beforeEach(() => store.clear());
  const req = (s: PrState, branch: SkillBranch, toRank: number, id: string) => ({ branch, toRank, revision: s.revision, requestId: id });
  it('learn applies once, bumps revision, and refuses stale, out of order, no points, maxed', async () => {
    const m = createProgressionMock({ level: 10 });
    let s = await m.read();
    expect(s.ranks.hero!.builder).toBe(1);
    const r1 = await m.learn(req(s, 'tracker', 1, 'a'));
    expect(r1.ok).toBe(true);
    const stale = await m.learn(req(s, 'tracker', 2, 'b'));
    expect(stale).toMatchObject({ ok: false, reason: 'stale' });
    s = await m.read();
    expect(await m.learn(req(s, 'tracker', 3, 'c'))).toMatchObject({ ok: false, reason: 'bad_rank' });
    m.setLevel(2);
    s = await m.read();
    expect(s.ranks.hero).toEqual(emptyRanks());
    expect(await m.learn(req(s, 'tracker', 1, 'd'))).toMatchObject({ ok: true });
    s = await m.read();
    expect(await m.learn(req(s, 'farmer', 1, 'e'))).toMatchObject({ ok: false, reason: 'no_points' });
    m.setLevel(100);
    m.setRanks('hero', { builder: 5 });
    s = await m.read();
    expect(await m.learn(req(s, 'builder', 6, 'f'))).toMatchObject({ ok: false, reason: 'maxed' });
  });
  it('a lost reply then a retry with the same requestId gives the same answer and spends one point', async () => {
    const m = createProgressionMock({ level: 10 });
    const s = await m.read();
    const before = pointsInfo(s).free;
    m.dropNext();
    await expect(m.learn(req(s, 'farmer', 1, 'same'))).rejects.toThrow();
    const again = await m.learn(req(s, 'farmer', 1, 'same'));
    expect(again).toMatchObject({ ok: true, replay: true });
    const after = await m.read();
    expect(after.ranks.hero!.farmer).toBe(1);
    expect(pointsInfo(after).free).toBe(before - 1);
    expect(after.revision).toBe(s.revision + 1);
  });
  it('xp advances through the real curve and logs the source', async () => {
    const m = createProgressionMock({ level: 5 });
    m.addXp(100000, 'boss', { ru: 'босс', en: 'boss' });
    const s = await m.read();
    expect(s.level).toBeGreaterThan(5);
    expect(s.log[0]!.srcKey).toBe('boss');
  });
});

describe('G06 production boundary', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  it('the mock is imported only by the lab, never by the component', () => {
    const files = walk('client/src').filter((f) => f.endsWith('.ts'));
    for (const f of files) {
      if (f.includes('/labs/')) continue;
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/progression-mock/);
    }
    for (const f of files.filter((x) => x.includes('/progression/'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/labs\//);
  });
});
