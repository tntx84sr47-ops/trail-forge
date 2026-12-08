// S-13a1ddc: the finish banner counts hits landed while the boss was dizzy (client/src/combat/boss-encounter.ts DizzyHits).
import { describe, it, expect } from 'vitest';
import { DizzyHits } from '../client/src/combat/boss-encounter.ts';

describe('S-13a1ddc hits while dizzy', () => {
  it('counts only hits during dizzy, per boss; RU / EN suffix; nothing when none', () => {
    const d = new DizzyHits();
    d.hit('a'); // not dizzy
    expect(d.line('a', false)).toBe('');
    d.setDizzy('a', true);
    d.hit('a');
    d.hit('a');
    d.hit('b'); // another boss, not dizzy
    d.setDizzy('a', false);
    d.hit('a');
    expect(d.count('a')).toBe(2);
    expect(d.count('b')).toBe(0);
    expect(d.line('a', false)).toBe(' · hits while dizzy: 2');
    expect(d.line('a', true)).toBe(' · попаданий, пока кружилась голова: 2');
    d.keep(new Set(['b']));
    expect(d.count('a')).toBe(0);
  });
});
