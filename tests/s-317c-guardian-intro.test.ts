// S-317cbf1: the Murk Guardian's name card is followed by its rule — two lights (client/src/combat/boss-encounter.ts).
import { describe, it, expect } from 'vitest';
import { INTRO_HINTS, introHint } from '../client/src/combat/boss-encounter.ts';
import { GUARDIAN_NEED } from '../shared/combat/boss-murk-guardian.ts';
import { BOSS_DEFS } from '../shared/combat/bosses.ts';

describe('S-317cbf1 Murk Guardian intro hint', () => {
  it('says the real rule (two lights; a brazier lights in 2 s), RU / EN', () => {
    expect(GUARDIAN_NEED).toBe(2);
    expect(introHint('boss_murk_guardian', true)).toMatch(/два огня.*фонарь.*жаровня.*2 с/);
    expect(introHint('boss_murk_guardian', false)).toMatch(/two lights.*lantern.*brazier.*2 s/);
  });

  it('only for real bosses; others have none', () => {
    for (const id of Object.keys(INTRO_HINTS)) expect(BOSS_DEFS[id], id).toBeTruthy();
    expect(introHint('boss_tinnik', false)).toBeNull();
  });
});
