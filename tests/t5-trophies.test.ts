import { describe, expect, it } from 'vitest';
import { BOSS_QUEST, LANTERN_FLAG, trophyCount, trophySlots } from '../client/src/ui/panels/trophies-data.ts';
import { explorerDone } from '../client/src/ui/panels/explorer-model.ts';
import { BOSS_IDS, LANTERN_IDS } from '../client/src/g6/museum.ts';
import quests from '../data/quests.json';

const st = (done: string[], flags: string[], il = false) =>
  ({ quests: { done: Object.fromEntries(done.map((d) => [d, 1])), flags: Object.fromEntries(flags.map((f) => [f, true])) }, story: { il: { calmed: il } } }) as never;

describe('T-5 trophies', () => {
  it('starts empty and lists every shelf slot', () => {
    const s = trophySlots(st([], []));
    expect(s).toHaveLength(BOSS_IDS.length + LANTERN_IDS.length);
    expect(trophyCount(s).got).toBe(0);
  });
  it('fills bosses from finished quests, Il from the story, lanterns from flags', () => {
    const s = trophySlots(st(['ch3_shrine', 'prologue'], ['unlock:lake_lantern', 'unlock:epilogue'], true));
    const on = s.filter((x) => x.filled).map((x) => x.id).sort();
    expect(on).toEqual(['boss_il', 'boss_tinnik', 'crossroads', 'heart', 'lake']);
  });
  it('every mapped quest and flag exists in data/quests.json', () => {
    const ids = new Set(((quests as unknown as { quests?: { id: string }[] }).quests ?? (quests as unknown as { id: string }[])).map((q) => q.id));
    for (const q of Object.values(BOSS_QUEST)) expect(ids.has(q), q).toBe(true);
    const text = JSON.stringify(quests);
    for (const f of Object.values(LANTERN_FLAG)) expect(text.includes(`"${f}"`), f).toBe(true);
    for (const id of Object.keys(BOSS_QUEST)) expect(BOSS_IDS as readonly string[]).toContain(id);
  });
});

describe('T-5 explorer completion', () => {
  it('fireflies need 3 different, garden one flower, pet three joys', () => {
    const f = (v: number) => ({ gameId: 'fireflies' as const, kind: 'firefly' as const, variant: v });
    expect(explorerDone('fireflies', [f(0), f(0), f(1)])).toBe(false);
    expect(explorerDone('fireflies', [f(0), f(1), f(2)])).toBe(true);
    expect(explorerDone('garden', [{ gameId: 'garden', kind: 'flower', variant: 1 }])).toBe(true);
    const p = { gameId: 'pet' as const, kind: 'pet_joy' as const, variant: 0 };
    expect(explorerDone('pet', [p, p])).toBe(false);
    expect(explorerDone('pet', [p, p, p])).toBe(true);
  });
});
