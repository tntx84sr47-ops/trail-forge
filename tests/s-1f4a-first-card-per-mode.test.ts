// S-1f4a94a: the first-fight controls card is counted per rule set — gentle (Family / Classic) and Hardcore apart.
import { describe, it, expect } from 'vitest';
import { FIRST_HINT_KEY, FIRST_HINT_KEY_HC, FirstHintGate, anyFirstHint, hintKeyFor } from '../client/src/combat/first-hint-key.ts';
import { BoldZonesTip } from '../client/src/combat/bold-zones-tip.ts';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';
import { ONE_TIME_HINT_KEYS } from '../client/src/combat/hint-reset.ts';
import type { GameState } from '../shared/types.ts';

const mem = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
type Mode = 'family' | 'classic' | 'hardcore';
const st = (mode: Mode) => ({ familyMode: mode === 'family', parental: { hardcoreUnlocked: mode === 'hardcore' } }) as unknown as GameState;

describe('S-1f4a94a first-fight card per rule set', () => {
  it('Family and Classic keep the old key; Hardcore has its own', () => {
    expect(hintKeyFor(st('family'))).toBe(FIRST_HINT_KEY);
    expect(hintKeyFor(st('classic'))).toBe(FIRST_HINT_KEY);
    expect(hintKeyFor(st('hardcore'))).toBe(FIRST_HINT_KEY_HC);
  });

  it('a person who saw the calm card still gets the Hardcore card once, then neither again', () => {
    const s = mem({ [FIRST_HINT_KEY]: '1' }); // an old player: the gentle card was shown before this change
    const g = new FirstHintGate(s);
    expect(g.seen(st('family'))).toBe(true);
    expect(g.seen(st('hardcore'))).toBe(false);
    g.mark(st('hardcore'));
    expect(s.m.get(FIRST_HINT_KEY_HC)).toBe('1');
    expect(g.seen(st('hardcore'))).toBe(true);
    expect(g.seen(st('classic'))).toBe(true);
    expect(new FirstHintGate(s).seen(st('hardcore'))).toBe(true); // next launch
  });

  it('a profile swap that puts the key back is respected without a reload', () => {
    const s = mem();
    const g = new FirstHintGate(s);
    expect(g.seen(st('family'))).toBe(false);
    s.m.set(FIRST_HINT_KEY, '1'); // hint-scope restored this person's hints
    expect(g.seen(st('family'))).toBe(true);
  });

  it('a Hardcore-first player still gets the calm card in Family', () => {
    const s = mem();
    const g = new FirstHintGate(s);
    g.mark(st('hardcore'));
    expect(g.seen(st('family'))).toBe(false);
  });

  it('the parent reset brings both back; a blocked store still works once per session', () => {
    const s = mem();
    const g = new FirstHintGate(s);
    g.mark(st('family'));
    s.m.clear();
    g.reset();
    expect(g.seen(st('family'))).toBe(false);
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    const b = new FirstHintGate(bad);
    expect(b.seen(st('hardcore'))).toBe(false);
    b.mark(st('hardcore'));
    expect(b.seen(st('hardcore'))).toBe(true);
  });

  it('the Hardcore key is a per-person hint the parent reset clears', () => {
    expect(HINT_KEYS).toContain(FIRST_HINT_KEY_HC);
    expect(ONE_TIME_HINT_KEYS).toContain(FIRST_HINT_KEY_HC);
  });

  it('the bolder-zones tip waits for either card (a Hardcore-only player is not left without it)', () => {
    expect(anyFirstHint(mem())).toBe(false);
    expect(anyFirstHint(mem({ [FIRST_HINT_KEY_HC]: '1' }))).toBe(true);
    const tip = new BoldZonesTip(mem({ [FIRST_HINT_KEY_HC]: '1' }));
    const said: string[] = [];
    const state = { panel: null, a11y: {} } as unknown as GameState;
    tip.tick(state, 0, false, (k) => k, (x) => said.push(x), false);
    tip.tick(state, 1, false, (k) => k, (x) => said.push(x), false);
    expect(said.length).toBe(1);
  });
});
