// S-a9f217c: the bold danger-zone overlay is on by default during a person's first fight (client/src/combat/first-fight-aid.ts).
import { describe, it, expect } from 'vitest';
import { FIGHT_GAP, FIRST_AID_KEY, FirstFightAid, inFight } from '../client/src/combat/first-fight-aid.ts';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';
import { ONE_TIME_HINT_KEYS, resetCombatHints } from '../client/src/combat/hint-reset.ts';
import type { GameState } from '../shared/types.ts';

const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const st = (mobs: { mode: string; x: number; z: number }[] = [], bosses: { mode: string; x: number; z: number }[] = []) =>
  ({ player: { position: { x: 0, y: 0, z: 0 } }, combat: { mobs, bosses } }) as unknown as GameState;

describe('S-a9f217c bold zones in the first fight', () => {
  it('a fight = a creature fighting near the player (mob 14 m, boss 30 m); calm / far / idle ones do not count', () => {
    expect(inFight(st())).toBe(false);
    expect(inFight(st([{ mode: 'approach', x: 5, z: 5 }]))).toBe(true);
    expect(inFight(st([{ mode: 'approach', x: 30, z: 0 }]))).toBe(false);
    expect(inFight(st([{ mode: 'calmed', x: 1, z: 0 }, { mode: 'idle', x: 2, z: 0 }]))).toBe(false);
    expect(inFight(st([], [{ mode: 'telegraph', x: 25, z: 0 }]))).toBe(true);
    expect(inFight(st([], [{ mode: 'calmed', x: 5, z: 0 }]))).toBe(false);
  });

  it('on until the first fight is over (FIGHT_GAP s quiet after a fight), then off for good on this profile', () => {
    const store = mem();
    const a = new FirstFightAid(store);
    expect(a.tick(st(), 30)).toBe(true); // no fight yet: still on (waiting for the first)
    expect(a.tick(st([{ mode: 'attack', x: 3, z: 0 }]), 1)).toBe(true);
    expect(a.tick(st(), FIGHT_GAP - 1)).toBe(true);
    expect(a.tick(st([{ mode: 'telegraph', x: 3, z: 0 }]), 0.1)).toBe(true); // it came back: the quiet restarts
    expect(a.tick(st(), FIGHT_GAP - 0.5)).toBe(true);
    expect(a.tick(st(), 1)).toBe(false);
    expect(store.getItem(FIRST_AID_KEY)).toBe('1');
    expect(new FirstFightAid(store).on).toBe(false); // next launch
    expect(a.tick(st([{ mode: 'attack', x: 3, z: 0 }]), 1)).toBe(false);
  });

  it('a per-person hint key: in hint-scope HINT_KEYS and cleared by the parent reset (which turns it back on)', () => {
    expect(HINT_KEYS).toContain(FIRST_AID_KEY);
    expect(ONE_TIME_HINT_KEYS).toContain(FIRST_AID_KEY);
    const store = mem({ [FIRST_AID_KEY]: '1' });
    const a = new FirstFightAid(store);
    expect(a.tick(st(), 0.1)).toBe(false);
    resetCombatHints(store);
    expect(a.tick(st(), 0.1)).toBe(true);
  });

  it('a profile swap that puts the key back turns it off', () => {
    const store = mem();
    const a = new FirstFightAid(store);
    expect(a.tick(st(), 0.1)).toBe(true);
    store.setItem(FIRST_AID_KEY, '1');
    expect(a.tick(st(), 0.1)).toBe(false);
  });
});
