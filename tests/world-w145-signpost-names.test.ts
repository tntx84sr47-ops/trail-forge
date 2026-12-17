/**
 * WORLD W145 SIGNPOST-NAMES — the fast-travel signposts' boards (client/src/render/signpost-boards.ts, pure): up to three
 * per post, nearest first, each pointing at its destination post (the same yaws as the W19 wood), with its name and the
 * distance rounded like a carved sign, in RU and EN.
 */
import { describe, expect, it } from 'vitest';
import { createGame, signposts } from '../shared/index.ts';
import { SIGNPOST_BOARDS, boardText, signpostBoards } from '../client/src/render/signpost-boards.ts';

describe('W145 signpost names', () => {
  it('boards: nearest three, pointing at their destinations', () => {
    for (const worldV of [1, 2]) {
      const st = createGame({ seed: 42, worldV } as never).state;
      const posts = signposts(st), arms = signpostBoards(st);
      expect(arms.map((a) => a.id)).toEqual(posts.map((p) => p.id));
      for (const a of arms) {
        expect(a.boards.length).toBe(Math.min(SIGNPOST_BOARDS, posts.length - 1));
        for (let i = 1; i < a.boards.length; i++) expect(a.boards[i]!.m).toBeGreaterThanOrEqual(a.boards[i - 1]!.m);
        for (const b of a.boards) {
          const to = posts.find((p) => p.id === b.to)!;
          expect(b.to).not.toBe(a.id);
          expect(b.name).toEqual(to.name);
          expect(b.m).toBeCloseTo(Math.hypot(to.x - a.x, to.z - a.z), 9);
          expect(b.yaw).toBeCloseTo(Math.atan2(to.x - a.x, to.z - a.z), 9);
        }
      }
    }
  });

  it('words: tens of metres, kilometres past 1000 m, RU and EN', () => {
    const name = { ru: 'Озёрная', en: 'Lakeside' };
    expect(boardText({ name, m: 143 }, false)).toBe('Lakeside 140 m');
    expect(boardText({ name, m: 143 }, true)).toBe('Озёрная 140 м');
    expect(boardText({ name, m: 3 }, false)).toBe('Lakeside 10 m');
    expect(boardText({ name, m: 994 }, false)).toBe('Lakeside 990 m');
    expect(boardText({ name, m: 1234 }, false)).toBe('Lakeside 1.2 km');
    expect(boardText({ name, m: 1234 }, true)).toBe('Озёрная 1,2 км');
    expect(boardText({ name, m: 2960 }, false)).toBe('Lakeside 3.0 km');
  });
});
