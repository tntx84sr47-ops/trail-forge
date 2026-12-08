// LEAD G-1: the career ladder names the I8 profession ranks (shared/guild-titles.ts, pure, read-only).
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { PROF_RANK_XP } from '../shared/professions.ts';
import { RANK_TITLES, headlineTitle, rankTitle } from '../shared/guild-titles.ts';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';

const setXp = (g: ReturnType<typeof createGame>, xp: Record<string, number>) => ((g.state.skills[g.state.player.id] as { xp?: object }).xp = { ...xp });

describe('guild titles (G-1)', () => {
  it('one title per profession rank 0..5, clamped, and a RU + EN name for each', () => {
    expect(RANK_TITLES).toHaveLength(6);
    expect(rankTitle(0)).toBe('novice');
    expect(rankTitle(2)).toBe('journeyman');
    expect(rankTitle(5)).toBe('grandmaster');
    expect(rankTitle(9)).toBe('grandmaster');
    expect(rankTitle(-3)).toBe('novice');
    expect(rankTitle(NaN)).toBe('novice');
    for (const k of RANK_TITLES) {
      expect((en as Record<string, string>)['prof.title.' + k], k).toBeTruthy();
      expect((ru as Record<string, string>)['prof.title.' + k], k).toMatch(/[а-я]/i);
    }
  });

  it('the headline is the highest profession rank; nothing learned = no headline; reading never changes the state', () => {
    const g = createGame({ seed: 5 });
    expect(headlineTitle(g.state)).toBeNull();
    setXp(g, { smith: PROF_RANK_XP[2]!, miner: PROF_RANK_XP[4]!, forager: PROF_RANK_XP[1]! });
    const before = JSON.stringify(g.state.skills);
    expect(headlineTitle(g.state)).toEqual({ prof: 'miner', rank: 4, title: 'master' });
    expect(JSON.stringify(g.state.skills)).toBe(before);
    setXp(g, { smith: PROF_RANK_XP[3]!, tailor: PROF_RANK_XP[3]! });
    expect(headlineTitle(g.state)?.prof).toBe('smith'); // tie: first profession in the list
  });
});
