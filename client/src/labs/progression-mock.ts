/**
 * G06 lab authority: a fixture standing in for the server. Lives in localStorage so two tabs are two clients of one character.
 * Level, XP and rank rules are the real shared/ model; only the persistence, the log and the request handling are mock.
 * Imported by the lab only (a vitest test forbids any other import).
 */
import { advanceExperience } from '../../../shared/progression.ts';
import { SKILL_BRANCHES, SKILL_MAX_RANK, emptyRanks, skillPointsFree, spentPoints } from '../../../shared/skills.ts';
import type { GameState } from '../../../shared/types.ts';
import type { PrLearnReq, PrLearnResult, PrLogEntry, PrState, ProgressionSource, SkillRanks } from '../progression/dto.ts';

const KEY = 'tf-g06-lab-v1';
const DONE = 'tf-g06-lab-v1-done';

const seedLog = (): PrLogEntry[] => {
  const now = Date.now();
  const e = (i: number, ago: number, xp: number, srcKey: string, ru: string, en: string): PrLogEntry => ({ id: `seed${i}`, t: now - ago, xp, srcKey, src: { ru, en } });
  return [
    e(1, 5_000, 1, 'wood', 'собрано дерево', 'gathered wood'),
    e(2, 12_000, 1, 'wood', 'собрано дерево', 'gathered wood'),
    e(3, 20_000, 1, 'wood', 'собрано дерево', 'gathered wood'),
    e(4, 300_000, 12, 'bridge', 'починен мост', 'repaired a bridge'),
    e(5, 900_000, 90, 'discover', 'открыт новый берег', 'discovered a new shore'),
    e(6, 1_800_000, 40, 'delivery', 'доставка груза', 'delivered a pack'),
  ];
};
const fresh = (level = 30): PrState => ({
  revision: 1,
  viewerId: 'hero',
  partnerId: 'jacqueline',
  names: { hero: { ru: 'Вы', en: 'You' }, jacqueline: { ru: 'Жаклин', en: 'Jacqueline' } },
  level,
  xp: 0,
  ranks: { hero: { ...emptyRanks(), builder: 1 }, jacqueline: { ...emptyRanks(), trader: 2 } },
  log: seedLog(),
});

export interface ProgressionMock extends ProgressionSource {
  reset(level?: number): void;
  setLevel(level: number, xp?: number): void;
  addXp(amount: number, srcKey: string, src: { ru: string; en: string }): void;
  setRanks(id: string, ranks: Partial<SkillRanks>): void;
  dropNext(): void;
  raw(): PrState;
}

export function createProgressionMock(opts: { level?: number } = {}): ProgressionMock {
  let dropNext = false;
  const load = (): PrState => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) return JSON.parse(s) as PrState;
    } catch { /* fall through to a fresh fixture */ }
    const f = fresh(opts.level ?? 30);
    localStorage.setItem(KEY, JSON.stringify(f));
    return f;
  };
  const save = (s: PrState): void => localStorage.setItem(KEY, JSON.stringify(s));
  const seen = (): Record<string, PrLearnResult> => {
    try { return JSON.parse(localStorage.getItem(DONE) ?? '{}') as Record<string, PrLearnResult>; } catch { return {}; }
  };
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  const fake = (s: PrState): GameState => ({ player: { id: s.viewerId }, vitals: { level: s.level }, skills: s.ranks }) as unknown as GameState;

  if (opts.level && !localStorage.getItem(KEY)) save(fresh(opts.level));

  const mock: ProgressionMock = {
    async read() {
      return clone(load());
    },
    async learn(req: PrLearnReq): Promise<PrLearnResult> {
      const done = seen();
      let res: PrLearnResult;
      if (done[req.requestId]) {
        const r = done[req.requestId]!;
        res = r.ok ? { ...r, replay: true } : r;
      } else {
        const s = load();
        const mine = s.ranks[s.viewerId] ?? emptyRanks();
        const fail = (reason: 'stale' | 'no_points' | 'bad_rank' | 'maxed' | 'unknown_branch'): PrLearnResult => ({ ok: false, reason, state: clone(s) });
        if (!SKILL_BRANCHES.includes(req.branch)) res = fail('unknown_branch');
        else if (req.revision !== s.revision) res = fail('stale');
        else if (mine[req.branch] >= SKILL_MAX_RANK) res = fail('maxed');
        else if (req.toRank !== mine[req.branch] + 1) res = fail('bad_rank');
        else if (skillPointsFree(fake(s), s.viewerId) < 1) res = fail('no_points');
        else {
          s.ranks[s.viewerId] = { ...mine, [req.branch]: req.toRank };
          s.revision += 1;
          save(s);
          res = { ok: true, state: clone(s) };
        }
        done[req.requestId] = res;
        const keys = Object.keys(done);
        for (const k of keys.slice(0, Math.max(0, keys.length - 20))) delete done[k];
        localStorage.setItem(DONE, JSON.stringify(done));
      }
      if (dropNext) {
        dropNext = false;
        throw new Error('lost reply');
      }
      return res;
    },
    reset(level = 30) {
      save(fresh(level));
      localStorage.removeItem(DONE);
    },
    setLevel(level, xp = 0) {
      const s = load();
      s.level = Math.max(1, Math.floor(level));
      s.xp = Math.max(0, Math.floor(xp));
      const r = s.ranks[s.viewerId] ?? emptyRanks();
      if (spentPoints(r) > s.level - 1) s.ranks[s.viewerId] = emptyRanks();
      s.revision += 1;
      save(s);
    },
    addXp(amount, srcKey, src) {
      const s = load();
      const r = advanceExperience(s.level, s.xp, amount);
      s.level = r.level;
      s.xp = r.xp;
      const e: PrLogEntry = { id: `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, t: Date.now(), xp: amount, srcKey, src };
      s.log = [e, ...s.log].slice(0, 60);
      s.revision += 1;
      save(s);
    },
    setRanks(id, ranks) {
      const s = load();
      const next = { ...(s.ranks[id] ?? emptyRanks()) };
      for (const b of SKILL_BRANCHES) if (ranks[b] !== undefined) next[b] = Math.max(0, Math.min(SKILL_MAX_RANK, Math.floor(ranks[b]!)));
      s.ranks[id] = next;
      s.revision += 1;
      save(s);
    },
    dropNext() {
      dropNext = true;
    },
    raw() {
      return clone(load());
    },
  };
  return mock;
}
