// S-f4b6f34: the first-fight bold zones are counted per rule set — gentle (Family / Classic) and Hardcore apart.
import { describe, it, expect } from 'vitest';
import { FIGHT_GAP, FIRST_AID_KEY, FIRST_AID_KEY_HC, FirstFightAid, aidKey } from '../client/src/combat/first-fight-aid.ts';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';
import { ONE_TIME_HINT_KEYS } from '../client/src/combat/hint-reset.ts';
import type { GameState } from '../shared/types.ts';

const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
type Mode = 'family' | 'classic' | 'hardcore';
const st = (mode: Mode, fight: boolean) =>
  ({
    familyMode: mode === 'family',
    parental: { hardcoreUnlocked: mode === 'hardcore' },
    player: { position: { x: 0, y: 0, z: 0 } },
    combat: { mobs: fight ? [{ mode: 'attack', x: 3, z: 0 }] : [], bosses: [] },
  }) as unknown as GameState;

/** One whole first fight in `mode`. */
const fightOnce = (a: FirstFightAid, mode: Mode) => {
  a.tick(st(mode, true), 1);
  a.tick(st(mode, false), FIGHT_GAP + 0.1);
};

describe('S-f4b6f34 first fight per rule set', () => {
  it('Family and Classic share the old key; Hardcore (unlocked, Family off) has its own', () => {
    expect(aidKey(st('family', false))).toBe(FIRST_AID_KEY);
    expect(aidKey(st('classic', false))).toBe(FIRST_AID_KEY);
    expect(aidKey(st('hardcore', false))).toBe(FIRST_AID_KEY_HC);
    expect(aidKey({ familyMode: true, parental: { hardcoreUnlocked: true } })).toBe(FIRST_AID_KEY); // Family always gentle
  });

  it('after a gentle first fight the first Hardcore fight is bold again, then off; gentle stays off', () => {
    const store = mem();
    const a = new FirstFightAid(store);
    fightOnce(a, 'family');
    expect(a.tick(st('classic', false), 0)).toBe(false); // Classic = same gentle rules: already done
    expect(store.m.get(FIRST_AID_KEY)).toBe('1');
    expect(a.tick(st('hardcore', false), 0)).toBe(true); // first Hardcore fight: bold
    fightOnce(a, 'hardcore');
    expect(a.tick(st('hardcore', false), 0)).toBe(false);
    expect(store.m.get(FIRST_AID_KEY_HC)).toBe('1');
    expect(a.tick(st('family', false), 0)).toBe(false);
  });

  it('an existing player (old key set) keeps gentle off but still gets the bold first Hardcore fight', () => {
    const a = new FirstFightAid(mem({ [FIRST_AID_KEY]: '1' }));
    expect(a.tick(st('family', false), 0)).toBe(false);
    expect(a.tick(st('hardcore', false), 0)).toBe(true);
  });

  it('a fight half-done in one rule set does not finish the other', () => {
    const store = mem();
    const a = new FirstFightAid(store);
    a.tick(st('hardcore', true), 1);
    a.tick(st('family', false), FIGHT_GAP + 1); // switched to Family: its own first fight has not happened
    expect(store.m.has(FIRST_AID_KEY_HC)).toBe(false);
    expect(store.m.has(FIRST_AID_KEY)).toBe(false);
    expect(a.on).toBe(true);
  });

  it('the Hardcore key is per person and reset by the parent hint reset', () => {
    expect(HINT_KEYS).toContain(FIRST_AID_KEY_HC);
    expect(ONE_TIME_HINT_KEYS).toContain(FIRST_AID_KEY_HC);
  });
});
