// S-a94c516: a small star over the boss per hit landed while it is dizzy (DizzyHits.spell → dizzy-stars.ts outer ring).
import { describe, it, expect } from 'vitest';
import { DizzyHits, encounterStats } from '../client/src/combat/boss-encounter.ts';

describe('S-a94c516 a star per dizzy hit', () => {
  it('counts hits in the current dizzy spell only; a new spell starts from 0; the total for the banner keeps going', () => {
    const d = new DizzyHits();
    const s0 = encounterStats.hitStars;
    d.hit('a');
    expect(d.spell('a')).toBe(0); // not dizzy
    d.setDizzy('a', true);
    d.setDizzy('a', true); // every frame: the spell is not restarted
    d.hit('a');
    d.hit('a');
    expect(d.spell('a')).toBe(2);
    expect(d.spell('b')).toBe(0);
    d.setDizzy('a', false);
    expect(d.spell('a')).toBe(0); // the ring and its stars go
    d.hit('a');
    d.setDizzy('a', true);
    expect(d.spell('a')).toBe(0); // a new spell
    d.hit('a');
    expect(d.spell('a')).toBe(1);
    expect(d.count('a')).toBe(3); // S-13a1ddc total
    expect(encounterStats.hitStars - s0).toBe(3);
    d.keep(new Set());
    expect(d.spell('a')).toBe(0);
  });
});
