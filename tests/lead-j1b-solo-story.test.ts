import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { storyTargets, tickStoryWorld } from '../shared/story.ts';
import { activate, ensureQuests } from '../shared/quests.ts';

// LEAD J1 stage 2 (audit docs/audit/J1-jacqueline-optional.md #11, #13): a solo world has no cast quest and no AI helper.
const env = () => ({ events: [] as unknown[], toasts: [] as unknown[] }) as never;

describe('LEAD J1b: story without Jacqueline', () => {
  it('the cast quest and its talk targets exist only while she is in the world', () => {
    const g = createGame();
    const q = ensureQuests(g.state);
    q.done.prologue = 1;
    g.state.story.chapter = 2;
    g.state.companions.jacqueline.present = false;
    activate(g.state, env());
    expect(q.active.cast_signatures).toBeUndefined();
    expect(storyTargets(g.state).some((t) => t.id.startsWith('cast_'))).toBe(false);
    g.state.companions.jacqueline.present = true;
    activate(g.state, env());
    expect(q.active.cast_signatures).toBeTruthy();
    expect(storyTargets(g.state).some((t) => t.id === 'cast_marta')).toBe(true);
  });
  it('old saves (flag missing) keep the cast quest', () => {
    const g = createGame();
    const q = ensureQuests(g.state);
    q.done.prologue = 1;
    activate(g.state, env());
    expect(q.active.cast_signatures).toBeTruthy();
  });
  it('a station whose owner left gets her help only when she is present', () => {
    for (const present of [true, false]) {
      const g = createGame();
      const S = g.state.story.il.boat;
      g.state.companions.jacqueline.present = present;
      g.state.players.p1!.online = true;
      g.state.players.gone = { id: 'gone', profile: 'adult', char: 'hero', online: false, host: false } as never;
      S.owner = 'gone';
      S.progress = 0.3;
      tickStoryWorld(g.state, 0.05, env());
      expect(S.owner).toBeNull();
      expect(S.helper).toBe(present);
      expect(S.progress).toBeGreaterThan(0);
    }
  });
});
