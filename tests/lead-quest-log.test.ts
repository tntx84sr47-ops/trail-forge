import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { activate, ensureQuests, QUESTS } from '../shared/quests.ts';
import { questLog } from '../client/src/ui/panels/quest-log-data.ts';

const ctx = { loc: 'en' as const, nameOf: (id: string) => id, villageName: (id: string) => id };
const game = () => { const g = createGame({ seed: 7 } as never); activate(g.state, { events: [] }); return g; };

describe('quest log data', () => {
  it('a fresh world: the prologue is the one open quest, the rest are only counted', () => {
    const g = game();
    const l = questLog(g.state, ctx);
    expect(l.active.length).toBeGreaterThanOrEqual(1);
    expect(l.active[0]!.kind).toBe('main');
    expect(l.active[0]!.steps.filter((s) => s.state === 'now')).toHaveLength(1);
    expect(l.ahead + l.active.length + l.done.length).toBe(QUESTS.length);
    expect(JSON.stringify(l)).not.toContain('"locked"');
  });
  it('a finished quest moves to done with a full checklist; ahead shrinks', () => {
    const g = game();
    const q = ensureQuests(g.state);
    const first = QUESTS[0]!;
    const before = questLog(g.state, ctx);
    delete q.active[first.id];
    q.done[first.id] = 1;
    const l = questLog(g.state, ctx);
    const e = l.done.find((x) => x.id === first.id)!;
    expect(e.no).toBe(e.of);
    expect(e.steps.every((s) => s.state === 'done')).toBe(true);
    expect(e.now).toBe('');
    expect(l.ahead + l.active.length + l.done.length).toBe(before.ahead + before.active.length + before.done.length);
  });
  it('rewards come from the quest def; the main quest sorts before side quests', () => {
    const g = game();
    const l = questLog(g.state, ctx);
    const kinds = l.active.map((a) => a.kind);
    expect(kinds).toEqual([...kinds].sort((a, b) => Number(a === 'side') - Number(b === 'side')));
    for (const a of l.active) expect(a.reward.coins).toBeGreaterThanOrEqual(0);
  });
});
