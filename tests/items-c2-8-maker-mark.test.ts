/** ITEMS C2-8 — maker's mark: name, current rank title and craft of the maker; never mutates; unknown makers stay as stored. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { makerMark } from '../shared/maker-mark.ts';
import { RECIPES } from '../shared/data.ts';

describe('C2-8 maker mark', () => {
  const g = createGame({ seed: 3 });
  const st = g.state;
  const tool = RECIPES.find((r) => r.meta?.cat === 'tools')!.output;
  const cloth = RECIPES.find((r) => r.meta?.cat === 'clothes')!.output;
  const me = st.activeId;
  it('no maker → no mark', () => {
    expect(makerMark(st, { id: tool })).toBeNull();
  });
  it('rank follows the maker and the craft of the item', () => {
    (st.skills as Record<string, unknown>)[me] = { ...((st.skills as Record<string, object>)[me] ?? {}), xp: { smith: 100, tailor: 12 } };
    expect(makerMark(st, { id: tool, by: me })).toMatchObject({ member: true, prof: 'smith', rank: 3, title: 'expert' });
    expect(makerMark(st, { id: cloth, by: me })).toMatchObject({ member: true, prof: 'tailor', rank: 1, title: 'apprentice' });
  });
  it('an unknown maker stays as stored, a rank 0 maker has no title', () => {
    expect(makerMark(st, { id: tool, by: 'ghost' })).toEqual({ by: 'ghost', member: false, prof: 'smith', rank: 0 });
    (st.skills as Record<string, unknown>)[me] = { xp: {} };
    expect(makerMark(st, { id: tool, by: me })?.title).toBeUndefined();
  });
});
