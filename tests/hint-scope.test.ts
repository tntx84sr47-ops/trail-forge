import { describe, expect, it } from 'vitest';
import { HINT_KEYS, adoptHints, hintsOf, useHintsOf } from '../client/src/start/hint-scope.ts';
import { exportProfile, importProfile, type ProfileBook } from '../client/src/start/profiles.ts';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), m };
};

describe('LEAD S-e17e9e9 / S-052cb51 one-time hints per person', () => {
  it('Dad saw the first-fight hint; the daughter on the same phone still gets it; back to Dad, it stays seen', () => {
    const s = mem();
    s.setItem('tf.b1.firstFightHint', '1'); // before profiles existed
    s.setItem('tf.lang', 'ru'); // a setting, never touched
    expect(useHintsOf(s, 'dad')).toBe(true); // first profile inherits the keys
    expect(s.getItem('tf.b1.firstFightHint')).toBe('1');
    useHintsOf(s, 'kid');
    expect(s.getItem('tf.b1.firstFightHint')).toBeNull();
    s.setItem('tf.tip.turn.n', '2'); // she sees the take-turns tip twice
    useHintsOf(s, 'dad');
    expect([s.getItem('tf.b1.firstFightHint'), s.getItem('tf.tip.turn.n')]).toEqual(['1', null]);
    useHintsOf(s, 'kid');
    expect([s.getItem('tf.b1.firstFightHint'), s.getItem('tf.tip.turn.n')]).toEqual([null, '2']);
    expect(s.getItem('tf.lang')).toBe('ru');
    expect(useHintsOf(s, 'kid')).toBe(false); // same person again: nothing moves
  });
  it('no profile (tests, old links) leaves the device keys alone; blocked storage does not throw', () => {
    const s = mem();
    s.setItem('tf.b1.amberHint', '1');
    expect(useHintsOf(s, null)).toBe(false);
    expect(s.getItem('tf.b1.amberHint')).toBe('1');
    const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => undefined };
    expect(useHintsOf(bad, 'dad')).toBe(false);
  });
  it('the hints of a profile travel in its export code and only known keys are adopted', () => {
    const s = mem();
    useHintsOf(s, 'dad');
    s.setItem('tf.b1.slingWhere', '1');
    expect(hintsOf(s, 'dad')).toEqual({ 'tf.b1.slingWhere': '1' });
    adoptHints(s, 'new', { 'tf.b1.slingWhere': '1', 'tf.evil': 'x', 'tf.tip.turn.n': 5 });
    useHintsOf(s, 'new');
    expect(s.getItem('tf.b1.slingWhere')).toBe('1');
    expect(s.getItem('tf.evil')).toBeNull();
    expect(HINT_KEYS).toContain('tf.cutscenes.seen');
  });
  it('export → import on another phone carries the hints (TFP1 field h)', () => {
    const g = globalThis as unknown as { localStorage?: ReturnType<typeof mem> }; // WORLD: red-main tsc fix (TS2352)
    const prev = g.localStorage;
    try {
      const a = mem();
      g.localStorage = a;
      useHintsOf(a, 'p1');
      a.setItem('tf.b1.boldZones', '1');
      const book: ProfileBook = { v: 1, list: [], active: null } as unknown as ProfileBook;
      const code = exportProfile({ id: 'p1', name: 'Аня', kind: 'child', app: '', controls: 'kid', lang: 'ru' } as never);
      const b = mem();
      g.localStorage = b;
      const made = importProfile(code, book, () => 0.42)!;
      useHintsOf(b, made.id);
      expect(b.getItem('tf.b1.boldZones')).toBe('1');
    } finally {
      g.localStorage = prev;
    }
  });
});
